import { z } from "zod";
import { ReportQuerySchema } from "@/contracts/enhancements";
import {
  ErrorEnvelopeSchema,
  foundationEndpoints as endpoints,
} from "@/contracts";

export class ApiRequestError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly fieldErrors: Record<string, string[]> = {},
    public readonly status = 0,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

export function describeError(error: unknown): string {
  return error instanceof ApiRequestError
    ? error.message
    : "The request could not be completed. Please try again.";
}

type Endpoint<T extends z.ZodType> = {
  method: string;
  path: string;
  output: T;
  input?: z.ZodType;
  query?: z.ZodType;
};

// A transport failure can happen after the server commits. Preserve the key for
// an identical retry until a definitive response arrives. Auth bodies stay out.
const pendingMutations = new Map<string, { key: string; createdAt: number }>();
let sessionRevision = 0;

export function resetBrowserSession() {
  sessionRevision++;
  pendingMutations.clear();
}

// Requests from a previous login must not clear a newer authenticated session.
export function sessionExpiryGuard() {
  const revision = sessionRevision;
  return () => {
    if (revision !== sessionRevision) return;
    pendingMutations.clear();
    if (typeof window !== "undefined")
      window.dispatchEvent(new Event("orpon:unauthenticated"));
  };
}

async function request<T extends z.ZodType>(
  endpoint: Endpoint<T>,
  options: { body?: unknown; query?: unknown; id?: string } = {},
): Promise<z.output<T>> {
  if (
    endpoint.method !== "GET" &&
    typeof navigator !== "undefined" &&
    navigator.onLine === false
  ) {
    throw new ApiRequestError(
      "You are offline. Reconnect and refresh the current status before making changes.",
      "OFFLINE",
    );
  }
  const expireSession = sessionExpiryGuard();
  const path = endpoint.path.replace(
    "{id}",
    encodeURIComponent(options.id ?? ""),
  );
  const parsedQuery = endpoint.query?.safeParse(options.query ?? {});
  if (parsedQuery && !parsedQuery.success) {
    throw new ApiRequestError(
      "Check the search filters and try again.",
      "VALIDATION_ERROR",
      z.flattenError(parsedQuery.error).fieldErrors as Record<string, string[]>,
      400,
    );
  }
  const query = parsedQuery?.success
    ? (parsedQuery.data as Record<string, unknown>)
    : undefined;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined) params.set(key, String(value));
  }
  const body = endpoint.input?.safeParse(options.body ?? {});
  if (body && !body.success) {
    const fields = z.flattenError(body.error).fieldErrors as Record<
      string,
      string[]
    >;
    throw new ApiRequestError(
      "Check the highlighted fields and try again.",
      "VALIDATION_ERROR",
      fields,
      400,
    );
  }
  const headers: Record<string, string> = { Accept: "application/json" };
  const serializedBody = body?.success ? JSON.stringify(body.data) : undefined;
  const mutation =
    endpoint.method !== "GET" && !path.includes("/auth/")
      ? `${sessionRevision}:${endpoint.method}:${path}:${serializedBody}`
      : undefined;
  if (endpoint.method !== "GET") {
    headers["Content-Type"] = "application/json";
    const now = Date.now();
    for (const [key, entry] of pendingMutations) {
      if (now - entry.createdAt > 30 * 60 * 1000) pendingMutations.delete(key);
    }
    const key = mutation
      ? (pendingMutations.get(mutation)?.key ?? crypto.randomUUID())
      : crypto.randomUUID();
    headers["Idempotency-Key"] = key;
    if (mutation) pendingMutations.set(mutation, { key, createdAt: now });
  }
  let response: Response;
  try {
    response = await fetch(`${path}${params.size ? `?${params}` : ""}`, {
      method: endpoint.method,
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
      headers,
      body: serializedBody,
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new ApiRequestError(
      "Connection unavailable. Check your connection, then refresh before trying again.",
      "NETWORK_ERROR",
    );
  }
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ApiRequestError(
      "The service returned an unreadable response. Please try again later.",
      "INVALID_RESPONSE",
      {},
      response.status,
    );
  }
  if (!response.ok) {
    const result = ErrorEnvelopeSchema.safeParse(payload);
    if (response.status < 500 && mutation) pendingMutations.delete(mutation);
    if (response.status === 401) expireSession();
    if (result.success) {
      throw new ApiRequestError(
        result.data.error.message,
        result.data.error.code,
        result.data.error.fieldErrors,
        response.status,
      );
    }
    throw new ApiRequestError(
      "The service is unavailable. Please try again later.",
      "BACKEND_UNAVAILABLE",
      {},
      response.status,
    );
  }
  const parsed = endpoint.output.safeParse(payload);
  if (!parsed.success)
    throw new ApiRequestError(
      "The service response needs an update. Please refresh or try again later.",
      "INVALID_RESPONSE",
      {},
      response.status,
    );
  if (mutation) pendingMutations.delete(mutation);
  if (path.includes("/auth/")) resetBrowserSession();
  return parsed.data;
}

export { request as requestEndpoint };

// CSV is a separate representation: validate the response before creating any
// download so a permission error cannot masquerade as a successfully exported file.
export async function fetchImpactCsv(
  query: { organizationId?: string; from?: string; to?: string } = {},
): Promise<Blob> {
  const filters = ReportQuerySchema.safeParse(query);
  if (!filters.success)
    throw new ApiRequestError(
      "Check the report scope and dates.",
      "VALIDATION_ERROR",
      {},
      400,
    );
  if (
    filters.data.from &&
    filters.data.to &&
    Date.parse(filters.data.from) > Date.parse(filters.data.to)
  )
    throw new ApiRequestError(
      "The report end must follow its start.",
      "VALIDATION_ERROR",
      {},
      400,
    );
  if (typeof navigator !== "undefined" && navigator.onLine === false)
    throw new ApiRequestError(
      "Reconnect before requesting the current report.",
      "OFFLINE",
    );
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters.data))
    if (value) params.set(key, value);
  const expireSession = sessionExpiryGuard();
  let response: Response;
  try {
    response = await fetch(`/api/v1/reports/impact-export?${params}`, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
      headers: { Accept: "text/csv" },
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new ApiRequestError(
      "The report could not be reached. Check your connection and try again.",
      "NETWORK_ERROR",
    );
  }
  if (!response.ok) {
    if (response.status === 401) expireSession();
    const error = ErrorEnvelopeSchema.safeParse(
      await response.json().catch(() => null),
    );
    if (error.success)
      throw new ApiRequestError(
        error.data.error.message,
        error.data.error.code,
        error.data.error.fieldErrors,
        response.status,
      );
    throw new ApiRequestError(
      "The report is unavailable. No file was downloaded.",
      "BACKEND_UNAVAILABLE",
      {},
      response.status,
    );
  }
  if (
    response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "text/csv"
  )
    throw new ApiRequestError(
      "The report service did not return a CSV file. No file was downloaded.",
      "INVALID_RESPONSE",
      {},
      response.status,
    );
  return response.blob();
}

export const api = {
  me: () => request(endpoints.me),
  login: (body: z.input<typeof endpoints.login.input>) =>
    request(endpoints.login, { body }),
  register: (body: z.input<typeof endpoints.register.input>) =>
    request(endpoints.register, { body }),
  logout: () => request(endpoints.logout, { body: {} }),
  updateProfile: (body: z.input<typeof endpoints.updateProfile.input>) =>
    request(endpoints.updateProfile, { body }),
  listOrganizations: (
    query: z.input<typeof endpoints.listOrganizations.query> = {},
  ) => request(endpoints.listOrganizations, { query }),
  getOrganization: (id: string) => request(endpoints.getOrganization, { id }),
  createOrganization: (
    body: z.input<typeof endpoints.createOrganization.input>,
  ) => request(endpoints.createOrganization, { body }),
  updateOrganization: (
    id: string,
    body: z.input<typeof endpoints.updateOrganization.input>,
  ) => request(endpoints.updateOrganization, { id, body }),
  listVerifications: (
    query: z.input<typeof endpoints.listVerifications.query> = {},
  ) => request(endpoints.listVerifications, { query }),
  createVerification: (
    body: z.input<typeof endpoints.createVerification.input>,
  ) => request(endpoints.createVerification, { body }),
  reviewQueue: (query: z.input<typeof endpoints.reviewQueue.query> = {}) =>
    request(endpoints.reviewQueue, { query }),
  decideVerification: (
    id: string,
    body: z.input<typeof endpoints.decideVerification.input>,
  ) => request(endpoints.decideVerification, { id, body }),
  listUsers: (query: z.input<typeof endpoints.listUsers.query> = {}) =>
    request(endpoints.listUsers, { query }),
  actOnUser: (id: string, body: z.input<typeof endpoints.actOnUser.input>) =>
    request(endpoints.actOnUser, { id, body }),
};

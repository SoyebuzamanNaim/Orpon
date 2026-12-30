import "server-only";
import { z } from "zod";
import { ERROR_HTTP_STATUS, type ApiError } from "@/contracts";

export type ErrorCode = ApiError["error"]["code"];
export class ApiFailure extends Error {
  constructor(public code: ErrorCode, message: string, public fieldErrors?: Record<string, string[]>) {
    super(message);
  }
}

const messages: Record<ErrorCode, string> = {
  VALIDATION_ERROR: "Check the supplied fields.", UNAUTHENTICATED: "Sign in to continue.",
  FORBIDDEN: "This action is not permitted.", NOT_FOUND: "This resource was not found.",
  CONFLICT: "The state changed or this request already exists. Refresh and try again.",
  EXPIRED: "This request has expired.", INELIGIBLE: "The eligibility requirements are not met.",
  RATE_LIMITED: "Too many requests. Please try again later.",
  BACKEND_UNAVAILABLE: "The service is unavailable. Please try again later.",
};

export function providerFailure(error: { code?: string; message?: string; status?: number }): ApiFailure {
  const named = error.message as ErrorCode;
  if (error.code === "P0001" && Object.hasOwn(ERROR_HTTP_STATUS, named)) return new ApiFailure(named, messages[named]);
  if (error.code === "23505") return new ApiFailure("CONFLICT", messages.CONFLICT);
  if (["23502", "23514", "22P02", "22003", "22023"].includes(error.code ?? "")) return new ApiFailure("VALIDATION_ERROR", messages.VALIDATION_ERROR);
  if (error.code === "42501") return new ApiFailure("FORBIDDEN", messages.FORBIDDEN);
  if (error.status === 429 || error.code?.includes("rate_limit")) return new ApiFailure("RATE_LIMITED", messages.RATE_LIMITED);
  return new ApiFailure("BACKEND_UNAVAILABLE", messages.BACKEND_UNAVAILABLE);
}

export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    const fields: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) (fields[issue.path.join(".") || "body"] ??= []).push(issue.message);
    throw new ApiFailure("VALIDATION_ERROR", messages.VALIDATION_ERROR, fields);
  }
  return parsed.data;
}

export function checkOrigin(request: Request, appUrl: string) {
  if (request.headers.get("origin") !== new URL(appUrl).origin || request.headers.get("sec-fetch-site") === "cross-site") {
    throw new ApiFailure("FORBIDDEN", "Send this request from Orpon.");
  }
}

export async function readJson(request: Request): Promise<unknown> {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    throw new ApiFailure("VALIDATION_ERROR", "Use an application/json request body.");
  }
  const reader = request.body?.getReader();
  if (!reader) throw new ApiFailure("VALIDATION_ERROR", "Provide a JSON object.");
  const decoder = new TextDecoder();
  let bytes = 0, text = "";
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > 16_384) {
        await reader.cancel();
        throw new ApiFailure("VALIDATION_ERROR", "The request body is too large.");
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    text += decoder.decode();
  } finally { reader.releaseLock(); }
  try { return JSON.parse(text); }
  catch { throw new ApiFailure("VALIDATION_ERROR", "Provide valid JSON."); }
}

export function errorEnvelope(error: unknown, requestId: string) {
  const failure = error instanceof ApiFailure ? error : new ApiFailure("BACKEND_UNAVAILABLE", messages.BACKEND_UNAVAILABLE);
  return {
    status: ERROR_HTTP_STATUS[failure.code],
    body: { error: { code: failure.code, message: failure.message, ...(failure.fieldErrors && { fieldErrors: failure.fieldErrors }), requestId } },
  };
}

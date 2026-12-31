import "server-only";
import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { foundationEndpoints, IdSchema, type LoginInput, type RegisterInput } from "@/contracts";
import { createRequestClient } from "@/server/auth/client";
import { checkAuthRate } from "@/server/auth/rate-limit";
import { policy } from "@/server/config/env";
import { ApiFailure, checkOrigin, errorEnvelope, parse, providerFailure, readJson } from "@/server/http";

type Operation = keyof typeof foundationEndpoints;
const listOperations = new Set<Operation>(["listOrganizations", "listVerifications", "reviewQueue", "listUsers"]);
const idempotentOperations = new Set<string>(["updateProfile", "createOrganization", "updateOrganization", "createVerification", "decideVerification", "actOnUser"]);

export function createFoundationHandler(operation: Operation) {
  return async function handle(request: NextRequest): Promise<NextResponse> {
    const requestId = crypto.randomUUID();
    let context: ReturnType<typeof createRequestClient> | undefined;
    let clearCookies = false;
    try {
      const endpoint = foundationEndpoints[operation];
      if (request.method !== endpoint.method) throw new ApiFailure("NOT_FOUND", "This operation was not found.");
      let input: Record<string, unknown> = {};
      if (request.method !== "GET") {
        checkOrigin(request, policy.appUrl);
        if ("input" in endpoint) input = parse<unknown>(endpoint.input, await readJson(request)) as Record<string, unknown>;
      }
      if ("query" in endpoint) {
        const query: Record<string, string> = {};
        for (const [key, value] of request.nextUrl.searchParams) {
          if (Object.hasOwn(query, key)) throw new ApiFailure("VALIDATION_ERROR", "Supply each filter only once.");
          query[key] = value;
        }
        input = parse<unknown>(endpoint.query, query) as Record<string, unknown>;
        if (input.cursor) parse(IdSchema, input.cursor);
      }
      if (endpoint.path.includes("{id}")) {
        const match = request.nextUrl.pathname.match(new RegExp(`^${endpoint.path.replace("{id}", "([^/]+)")}$`));
        input.id = parse(IdSchema, match?.[1]);
      }
      const key = request.headers.get("idempotency-key");
      if (key && !/^[A-Za-z0-9_-]{8,128}$/.test(key)) {
        throw new ApiFailure("VALIDATION_ERROR", "Use an Idempotency-Key of 8–128 letters, numbers, underscores or hyphens.");
      }
      if (operation === "login" || operation === "register") {
        // Only the hosting provider's overwritten forwarding header is trusted in production.
        const address = process.env.VERCEL ? request.headers.get("x-vercel-forwarded-for") ?? "unknown" : "local";
        checkAuthRate(`${operation}:${address}`);
        const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
        if (email) {
          const emailKey = createHash("sha256").update(email).digest("hex").slice(0, 24);
          checkAuthRate(`account:${operation}:${emailKey}`);
        }
      }
      context = createRequestClient(request);
      let { client } = context;
      const rpc = async (command: string, payload: Record<string, unknown> = input) => {
        const { data, error } = await client.rpc("orpon_foundation", { p_command: command, p_payload: payload, p_idempotency_key: idempotentOperations.has(command) ? key : null });
        if (error) throw providerFailure(error);
        return data;
      };
      const session = async () => ({ ...await rpc("me", {}), demoMode: policy.demoMode });
      let result: unknown;
      if (operation === "register") {
        const registration = input as RegisterInput;
        if (policy.demoMode && !/@[^@]+\.test$/i.test(registration.email)) {
          throw new ApiFailure("INELIGIBLE", "Use a .test email address for registration.");
        }
        const { data, error } = await client.auth.signUp({
          email: registration.email,
          password: registration.password,
          options: {
            data: { displayName: registration.displayName },
            emailRedirectTo: `${new URL(policy.appUrl).origin}/auth/callback`,
          },
        });
        if (error) {
          if (error.status && error.status < 500 && error.status !== 429) throw new ApiFailure("VALIDATION_ERROR", "Registration could not be completed. Check your details.");
          throw providerFailure(error);
        }
        result = data.session ? { state: "AUTHENTICATED", session: await session() } : { state: "VERIFICATION_REQUIRED" };
      } else if (operation === "login") {
        const { data, error } = await client.auth.signInWithPassword(input as LoginInput);
        if (error || !data.user) {
          if (error?.status === 429 || error?.status && error.status >= 500) throw providerFailure(error);
          throw new ApiFailure("UNAUTHENTICATED", "Sign-in failed. Check your credentials and email verification.");
        }
        try { result = await session(); }
        catch (error) { await client.auth.signOut({ scope: "local" }); clearCookies = true; throw error; }
      } else if (operation === "logout") {
        const { error } = await client.auth.signOut({ scope: "local" });
        if (error && error.name !== "AuthSessionMissingError" && error.status !== 401 && error.status !== 403) throw providerFailure(error);
        clearCookies = true;
        result = { sessionCleared: true };
      } else {
        if (!["listOrganizations", "getOrganization"].includes(operation)) {
          const { data, error } = await client.auth.getUser();
          if (error || !data.user) {
            if (error?.status && error.status >= 500) throw providerFailure(error);
            throw new ApiFailure("UNAUTHENTICATED", "Sign in to continue.");
          }
        } else if (request.cookies.getAll().some(({ name }) => name.startsWith("orpon-auth"))) {
          const { data, error } = await client.auth.getUser();
          if (error?.status && error.status >= 500) throw providerFailure(error);
          if (error || !data.user) {
            context = createRequestClient(request, { anonymous: true });
            client = context.client;
          }
        }
        result = operation === "me" ? await session() : await rpc(operation);
      }
      const envelope = listOperations.has(operation)
        ? { ...(result as object), meta: { ...(result as { meta: object }).meta, requestId } }
        : { data: result, meta: { requestId } };
      const response = NextResponse.json(endpoint.output.parse(envelope), { status: operation === "register" || operation === "createOrganization" || operation === "createVerification" ? 201 : 200 });
      return context.finish(response, clearCookies);
    } catch (error) {
      const failure = errorEnvelope(error, requestId);
      const response = NextResponse.json(failure.body, { status: failure.status });
      response.headers.set("cache-control", "private, no-store");
      response.headers.set("x-content-type-options", "nosniff");
      if (failure.status === 429) response.headers.set("retry-after", "60");
      return context ? context.finish(response, clearCookies) : response;
    }
  };
}

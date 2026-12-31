import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { IdSchema } from "@/contracts/common";
import type { z } from "zod";
import { createRequestClient } from "@/server/auth/client";
import { policy } from "@/server/config/env";
import { ApiFailure, checkOrigin, errorEnvelope, parse, providerFailure, readJson } from "@/server/http";

type Endpoint = { method: string; path: string; input?: z.ZodType; query?: z.ZodType; output: z.ZodType };

export function createDomainHandlers<const E extends Record<string, Endpoint>>(rpc: string, endpoints: E, options: { publicOperations: readonly string[]; listOperations: readonly string[]; noRetry?: readonly string[] }) {
  const publicOperations = new Set(options.publicOperations);
  const lists = new Set(options.listOperations);
  const noRetry = new Set(options.noRetry);
  return function createHandler(operation: keyof E & string) {
    return async function handle(request: NextRequest): Promise<NextResponse> {
    const requestId = crypto.randomUUID();
    let context: ReturnType<typeof createRequestClient> | undefined;
    try {
      const endpoint: Endpoint = endpoints[operation];
      let input: Record<string, unknown> = {};
      if (request.method !== endpoint.method) throw new ApiFailure("NOT_FOUND", "This operation was not found.");
      if (request.method !== "GET") {
        checkOrigin(request, policy.appUrl);
        if (endpoint.input) input = parse<unknown>(endpoint.input, await readJson(request)) as Record<string, unknown>;
      }
      if (endpoint.query) {
        const query: Record<string, string> = {};
        for (const [key, value] of request.nextUrl.searchParams) {
          if (Object.hasOwn(query, key)) throw new ApiFailure("VALIDATION_ERROR", "Supply each filter only once.");
          query[key] = value;
        }
        input = parse<unknown>(endpoint.query, query) as Record<string, unknown>;
        if (input.cursor) parse(IdSchema, input.cursor);
      }
      if (endpoint.path.includes("{id}")) {
        const match = request.nextUrl.pathname.match(new RegExp(`^${endpoint.path.replace("{id}", "([^/]+)").replace("{memberId}", "([^/]+)")}$`));
        input.id = parse(IdSchema, match?.[1]);
        if (endpoint.path.includes("{memberId}")) input.memberId = parse(IdSchema, match?.[2]);
      }
      const key = request.headers.get("idempotency-key");
      if (key && !/^[A-Za-z0-9_-]{8,128}$/.test(key)) throw new ApiFailure("VALIDATION_ERROR", "Use a valid Idempotency-Key.");
      context = createRequestClient(request);
      if (!publicOperations.has(operation) || request.cookies.getAll().some(({ name }) => name.startsWith("orpon-auth"))) {
        const { data, error } = await context.client.auth.getUser();
        if (error?.status && error.status >= 500) throw providerFailure(error);
        if (error || !data.user) {
          if (!publicOperations.has(operation)) throw new ApiFailure("UNAUTHENTICATED", "Sign in to continue.");
          context = createRequestClient(request, { anonymous: true });
        }
      }
      const tokenOperation = noRetry.has(operation);
      const { data, error } = await context.client.rpc(rpc, {
        p_command: operation, p_payload: input, p_idempotency_key: request.method === "GET" || tokenOperation ? null : key,
      });
      if (error) throw providerFailure(error);
      if (data?._error) throw providerFailure({ code: "P0001", message: data._error });
      const envelope = lists.has(operation)
        ? { ...data, meta: { ...data.meta, requestId } }
        : { data, meta: { requestId } };
      return context.finish(NextResponse.json(endpoint.output.parse(envelope), { status: operation.startsWith("create") ? 201 : 200 }));
    } catch (error) {
      const failure = errorEnvelope(error, requestId);
      const response = NextResponse.json(failure.body, { status: failure.status });
      response.headers.set("cache-control", "private, no-store");
      response.headers.set("x-content-type-options", "nosniff");
      if (failure.status === 429) response.headers.set("retry-after", "60");
      return context ? context.finish(response) : response;
    }
  };
}
}

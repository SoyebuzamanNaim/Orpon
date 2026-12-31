import "server-only";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { NextRequest, NextResponse } from "next/server";
import { getSupabaseConfig, policy } from "@/server/config/env";

export const AUTH_COOKIE_NAME = "orpon-auth";

export function createRequestClient(request: NextRequest, { anonymous = false }: { anonymous?: boolean } = {}) {
  const config = getSupabaseConfig();
  const pending = new Map<string, { value: string; options: CookieOptions }>();
  const headers = new Headers();
  const client = createServerClient(config.url, config.publishableKey, {
    cookieOptions: { name: AUTH_COOKIE_NAME, httpOnly: true, sameSite: "lax", path: "/", secure: new URL(policy.appUrl).protocol === "https:" },
    cookies: {
      getAll: () => anonymous ? [] : request.cookies.getAll(),
      setAll: (cookies, responseHeaders) => {
        for (const { name, value, options } of cookies) pending.set(name, { value, options });
        for (const [name, value] of Object.entries(responseHeaders)) headers.set(name, value);
      },
    },
    global: { fetch: (url, options) => fetch(url, { ...options, cache: "no-store", signal: AbortSignal.timeout(15_000) }) },
  });
  return {
    client,
    finish(response: NextResponse, clear = false) {
      for (const [name, value] of headers) response.headers.set(name, value);
      // A delayed expired request must not delete cookies from a newer login.
      // Only an explicit sign-out/failed-login cleanup clears browser cookies.
      if (clear || response.status !== 401)
        for (const [name, { value, options }] of pending) response.cookies.set(name, value, options);
      if (clear) {
        const names = new Set([...request.cookies.getAll().map(({ name }) => name), ...pending.keys()]);
        for (const name of names) {
          if (name === AUTH_COOKIE_NAME || name.startsWith(`${AUTH_COOKIE_NAME}.`) || name.startsWith(`${AUTH_COOKIE_NAME}-`)) {
            response.cookies.set(name, "", { path: "/", maxAge: 0, httpOnly: true, sameSite: "lax", secure: new URL(policy.appUrl).protocol === "https:" });
          }
        }
      }
      response.headers.set("cache-control", "private, no-store");
      response.headers.set("vary", "Cookie");
      response.headers.set("x-content-type-options", "nosniff");
      return response;
    },
  };
}

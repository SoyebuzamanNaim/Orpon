import { describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import type { CookieOptions } from "@supabase/ssr";

vi.mock("server-only", () => ({}));
vi.mock("@/server/config/env", () => ({
  getSupabaseConfig: () => ({ url: "http://127.0.0.1:54321", publishableKey: "synthetic-test-key" }),
  policy: { appUrl: "http://127.0.0.1:3000" },
}));
vi.mock("@supabase/ssr", () => ({
  createServerClient: (_url: string, _key: string, options: { cookies: { getAll: () => { name: string; value: string }[]; setAll: (cookies: { name: string; value: string; options: CookieOptions }[], headers: Record<string, string>) => void } }) => {
    options.cookies.setAll([{ name: "orpon-auth.0", value: "", options: { maxAge: 0, path: "/" } }], {});
    return { receivedCookies: options.cookies.getAll() };
  },
}));
import { createRequestClient } from "@/server/auth/client";

const request = () => new NextRequest("http://127.0.0.1:3000/api/v1/me", { headers: { cookie: "orpon-auth.0=synthetic-old-session" } });

describe("authentication response cookie lifecycle", () => {
  it("does not apply expired-request cookie deletion to an automatic 401", () => {
    const response = createRequestClient(request()).finish(NextResponse.json({}, { status: 401 }));
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(response.headers.get("cache-control")).toContain("no-store");
  });
  it("still clears cookies on explicit logout", () => {
    const response = createRequestClient(request()).finish(NextResponse.json({ sessionCleared: true }), true);
    expect(response.cookies.get("orpon-auth.0")?.value).toBe("");
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
  });
  it("does not forward stale cookies into an anonymous public fallback", () => {
    // The SDK receives no actor cookie; it must use only the publishable key.
    expect(createRequestClient(request(), { anonymous: true }).client).toMatchObject({ receivedCookies: [] });
  });
  it("preserves normal provider cookie updates on successful requests", () => {
    const response = createRequestClient(request()).finish(NextResponse.json({}));
    expect(response.headers.getSetCookie()).toHaveLength(1);
  });
});

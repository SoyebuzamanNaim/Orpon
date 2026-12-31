import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));
vi.mock("@/server/config/env", () => ({
  getSupabaseConfig: () => ({ url: "http://127.0.0.1:54321", publishableKey: "synthetic-test-key" }),
  policy: {
    appUrl: "http://localhost:3000",
    demoMode: false,
    fixtureMode: false,
    realPreparedFoodEnabled: false,
  },
}));

const signUpMock = vi.fn();
const exchangeCodeForSessionMock = vi.fn();
const verifyOtpMock = vi.fn();

vi.mock("@/server/auth/client", () => ({
  createRequestClient: () => ({
    client: {
      auth: {
        signUp: signUpMock,
        exchangeCodeForSession: exchangeCodeForSessionMock,
        verifyOtp: verifyOtpMock,
      },
    },
    finish: <T>(response: T) => response,
  }),
}));

import { createFoundationHandler } from "@/server/foundation";
import { GET as callbackGet } from "@/app/auth/callback/route";

describe("email registration and verification callback", () => {
  beforeEach(() => {
    signUpMock.mockReset();
    exchangeCodeForSessionMock.mockReset();
    verifyOtpMock.mockReset();
  });

  it("permits ordinary email registration when demo mode is disabled", async () => {
    signUpMock.mockResolvedValue({ data: { session: null, user: { id: "u1" } }, error: null });
    const request = new NextRequest("http://localhost:3000/api/v1/auth/register", {
      method: "POST",
      headers: { origin: "http://localhost:3000", "content-type": "application/json" },
      body: JSON.stringify({
        displayName: "Neighbor",
        email: "neighbor@gmail.com",
        password: "StrongPassword123!",
      }),
    });

    const response = await createFoundationHandler("register")(request);
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      data: { state: "VERIFICATION_REQUIRED" },
    });
    expect(signUpMock).toHaveBeenCalledWith({
      email: "neighbor@gmail.com",
      password: "StrongPassword123!",
      options: {
        data: { displayName: "Neighbor" },
        emailRedirectTo: "http://localhost:3000/auth/callback",
      },
    });
  });

  it("exchanges verification codes and redirects to the portal", async () => {
    exchangeCodeForSessionMock.mockResolvedValue({ error: null });
    const response = await callbackGet(
      new NextRequest("http://localhost:3000/auth/callback?code=auth-code"),
    );
    expect(exchangeCodeForSessionMock).toHaveBeenCalledWith("auth-code");
    expect(response.headers.get("location")).toBe("http://localhost:3000/portal");
  });

  it("does not accept token hashes that bypass the PKCE flow", async () => {
    const response = await callbackGet(
      new NextRequest("http://localhost:3000/auth/callback?token_hash=foreign-token&type=magiclink"),
    );
    expect(verifyOtpMock).not.toHaveBeenCalled();
    expect(response.headers.get("location")).toBe("http://localhost:3000/login?verified=0");
  });

  it("redirects invalid verification callbacks back to login", async () => {
    exchangeCodeForSessionMock.mockResolvedValue({ error: new Error("invalid") });
    const response = await callbackGet(
      new NextRequest("http://localhost:3000/auth/callback?code=bad-code"),
    );
    expect(response.headers.get("location")).toBe("http://localhost:3000/login?verified=0");
  });
});

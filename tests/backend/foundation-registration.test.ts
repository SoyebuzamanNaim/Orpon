import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { signUp, rpc, policy } = vi.hoisted(() => ({ signUp: vi.fn(), rpc: vi.fn(), policy: { appUrl: "http://localhost:3000", demoMode: true } }));
vi.mock("server-only", () => ({}));
vi.mock("@/server/config/env", () => ({ policy }));
vi.mock("@/server/auth/rate-limit", () => ({ checkAuthRate: () => {} }));
vi.mock("@/server/auth/client", () => ({ createRequestClient: () => ({
  client: { auth: { signUp }, rpc }, finish: (response: Response) => response,
}) }));
import { createFoundationHandler } from "@/server/foundation";

function register(email: string) {
  return createFoundationHandler("register")(new NextRequest("http://localhost:3000/api/v1/auth/register", {
    method: "POST", headers: { origin: "http://localhost:3000", "content-type": "application/json" },
    body: JSON.stringify({ displayName: "Example User", email, password: "example-password-123" }),
  }));
}

describe("registration mode", () => {
  beforeEach(() => { signUp.mockReset(); rpc.mockReset(); policy.demoMode = true; });
  it("preserves the demo-only email boundary", async () => {
    expect((await register("person@example.com")).status).toBe(422);
    expect(signUp).not.toHaveBeenCalled();
  });
  it("accepts an ordinary address in a real-user environment", async () => {
    policy.demoMode = false;
    signUp.mockResolvedValue({ data: { session: null }, error: null });
    const response = await register("person@example.com");
    expect(response.status).toBe(201);
    expect((await response.json()).data.state).toBe("VERIFICATION_REQUIRED");
  });
  it("returns the server-issued ordinary session when email confirmation is disabled", async () => {
    policy.demoMode = false;
    signUp.mockResolvedValue({ data: { session: { access_token: "test-token" } }, error: null });
    rpc.mockResolvedValue({ data: { userId: "40000000-0000-4000-8000-000000000001", displayName: "Example User", roles: ["INDIVIDUAL"], memberships: [], capabilities: ["PROFILE_UPDATE", "ORGANIZATION_CREATE", "VERIFICATION_APPLY"] }, error: null });
    const response = await register("person@example.com");
    const body = await response.json();
    expect(response.status).toBe(201);
    expect(body.data.state).toBe("AUTHENTICATED");
    expect(body.data.session.roles).toEqual(["INDIVIDUAL"]);
    expect(body.data.session.demoMode).toBe(false);
    expect(signUp.mock.calls[0][0].options.data).toEqual({ displayName: "Example User" });
  });
});

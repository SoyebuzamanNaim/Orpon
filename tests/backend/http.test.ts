import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { NextRequest } from "next/server";
import { checkOrigin, errorEnvelope, providerFailure, readJson } from "@/server/http";
import { checkAuthRate } from "@/server/auth/rate-limit";
import { createFoundationHandler } from "@/server/foundation";

describe("HTTP trust boundaries", () => {
  it("requires the configured same-origin on mutations", () => {
    for (const origin of [undefined, "null", "https://attacker.example", "http://localhost:3000.evil.example"]) {
      expect(() => checkOrigin(new Request("http://localhost:3000", { headers: origin ? { origin } : {} }), "http://localhost:3000")).toThrow("from Orpon");
    }
    expect(() => checkOrigin(new Request("http://localhost:3000", { headers: { origin: "http://localhost:3000" } }), "http://localhost:3000")).not.toThrow();
  });
  it("bounds actual streamed bytes even with no Content-Length", async () => {
    const request = new Request("http://localhost", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ value: "😀".repeat(5000) }) });
    await expect(readJson(request)).rejects.toThrow("too large");
  });
  it("rejects malformed JSON and form submissions", async () => {
    await expect(readJson(new Request("http://localhost", { method: "POST", headers: { "content-type": "application/json" }, body: "{" }))).rejects.toThrow("valid JSON");
    await expect(readJson(new Request("http://localhost", { method: "POST", body: "role=ADMIN" }))).rejects.toThrow("application/json");
  });
  it("never exposes raw provider messages or SQL diagnostics", () => {
    const secret = "private-service-key-and-query";
    const response = errorEnvelope(providerFailure({ code: "42P01", message: secret }), "request-id");
    expect(response.status).toBe(503);
    expect(JSON.stringify(response)).not.toContain(secret);
    expect(providerFailure({ code: "P0001", message: "FORBIDDEN" }).code).toBe("FORBIDDEN");
    expect(providerFailure({ code: "23505", message: secret }).code).toBe("CONFLICT");
  });
  it("limits auth attempts and restores access when the window expires", () => {
    for (let n=0;n<10;n++) checkAuthRate("register:unit-test", 1000);
    expect(() => checkAuthRate("register:unit-test", 1001)).toThrow("Too many");
    expect(() => checkAuthRate("register:unit-test", 61000)).not.toThrow();
  });
  it("enforces the stricter account budget independently of the address budget", () => {
    for (let n=0;n<10;n++) checkAuthRate("account:login:deployment-unit-account", 1000);
    expect(() => checkAuthRate("account:login:deployment-unit-account", 1001)).toThrow("Too many");
    expect(() => checkAuthRate("account:login:deployment-other-account", 1001)).not.toThrow();
    for (let n=0;n<30;n++) checkAuthRate("login:deployment-unit-address", 1000);
    expect(() => checkAuthRate("login:deployment-unit-address", 1001)).toThrow("Too many");
    expect(() => checkAuthRate("account:login:deployment-unit-account", 61000)).not.toThrow();
  });
  it("rejects privilege injection before any provider request", async () => {
    const request = new NextRequest("http://localhost:3000/api/v1/auth/register", {
      method: "POST", headers: { origin: "http://localhost:3000", "content-type": "application/json" },
      body: JSON.stringify({ displayName: "Synthetic User", email: "member@example.test", password: "SyntheticPassword123", roles: ["ADMIN"] }),
    });
    const response = await createFoundationHandler("register")(request);
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("VALIDATION_ERROR");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
  it("rejects duplicate query filters and invalid IDs before provider access", async () => {
    const response = await createFoundationHandler("listOrganizations")(new NextRequest("http://localhost:3000/api/v1/organizations?limit=1&limit=100"));
    expect(response.status).toBe(400);
    const invalid = await createFoundationHandler("getOrganization")(new NextRequest("http://localhost:3000/api/v1/organizations/not-a-uuid"));
    expect(invalid.status).toBe(400);
  });
});

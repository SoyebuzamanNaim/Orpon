import { describe, expect, it } from "vitest";
import { readPolicyEnv } from "@/server/config/policy";

describe("deployment policy", () => {
  it("defaults to a synthetic environment with real prepared food disabled", () => {
    expect(readPolicyEnv({})).toEqual({
      appUrl: "http://localhost:3000", demoMode: true, fixtureMode: false, realPreparedFoodEnabled: false,
    });
  });
  it("refuses fixtures in production but permits explicit development fixtures", () => {
    const env = { NEXT_PUBLIC_ORPON_FIXTURE_MODE: "true" };
    expect(() => readPolicyEnv(env, "production")).toThrow("Production refuses");
    expect(readPolicyEnv(env, "development").fixtureMode).toBe(true);
  });
  it.each(["production", "development", "test"])("refuses real prepared food in %s", (mode) => {
    expect(() => readPolicyEnv({ ORPON_REAL_PREPARED_FOOD_ENABLED: "true" }, mode)).toThrow("approved SOP");
  });
  it.each(["TRUE", "1", "yes", ""])("rejects ambiguous boolean %j", (value) => {
    expect(() => readPolicyEnv({ ORPON_DEMO_MODE: value })).toThrow("Invalid application policy");
  });
  it("does not include secret environment values in errors or output", () => {
    const env = { SUPABASE_SERVICE_ROLE_KEY: "secret-marker", APP_URL: "secret-marker" };
    expect(() => readPolicyEnv(env)).toThrow("check .env.example");
    expect(JSON.stringify(readPolicyEnv({ SUPABASE_SERVICE_ROLE_KEY: "secret-marker" }))).not.toContain("secret-marker");
  });
});

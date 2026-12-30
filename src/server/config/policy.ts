import { z } from "zod";

const FlagSchema = z.enum(["true", "false"]);
const PolicyEnvSchema = z.object({
  APP_URL: z.url().default("http://localhost:3000"),
  ORPON_DEMO_MODE: FlagSchema.default("true"),
  ORPON_REAL_PREPARED_FOOD_ENABLED: FlagSchema.default("false"),
  NEXT_PUBLIC_ORPON_FIXTURE_MODE: FlagSchema.default("false"),
});

export function readPolicyEnv(env: Record<string, string | undefined>, mode = env.NODE_ENV) {
  const parsed = PolicyEnvSchema.safeParse(env);
  if (!parsed.success) throw new Error("Invalid application policy configuration; check .env.example.");
  const policy = parsed.data;
  if (policy.ORPON_REAL_PREPARED_FOOD_ENABLED === "true") {
    throw new Error("Real prepared-food operations require an approved SOP and are unavailable in this build.");
  }
  if (mode === "production" && policy.NEXT_PUBLIC_ORPON_FIXTURE_MODE === "true") {
    throw new Error("Production refuses UI fixture mode; configure the real persisted API.");
  }
  return {
    appUrl: policy.APP_URL,
    demoMode: policy.ORPON_DEMO_MODE === "true",
    fixtureMode: policy.NEXT_PUBLIC_ORPON_FIXTURE_MODE === "true",
    realPreparedFoodEnabled: false as const,
  };
}

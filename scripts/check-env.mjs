import nextEnv from "@next/env";
import { readPolicyEnv } from "../src/server/config/policy.ts";

nextEnv.loadEnvConfig(process.cwd(), false);
readPolicyEnv(process.env, "production");
console.log("Production policy configuration passed.");

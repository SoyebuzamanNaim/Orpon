import "server-only";
import { z } from "zod";
import { readPolicyEnv } from "./policy";

export const policy = readPolicyEnv(process.env);

export function getSupabaseConfig() {
  const parsed = z.object({
    NEXT_PUBLIC_SUPABASE_URL: z.url(),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  }).safeParse(process.env);
  if (!parsed.success) throw new Error("Supabase is not configured; follow the local setup in README.md.");
  return {
    url: parsed.data.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: parsed.data.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };
}

import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { readPolicyEnv } from "../src/server/config/policy.ts";

nextEnv.loadEnvConfig(process.cwd());
const policy = readPolicyEnv(process.env);
if (!policy.demoMode || process.env.ORPON_ALLOW_DEMO_SEED !== "true") {
  throw new Error("Synthetic seed requires ORPON_DEMO_MODE=true and explicit ORPON_ALLOW_DEMO_SEED=true.");
}
const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!projectUrl || !serviceKey) throw new Error("Configure the Supabase URL and server-only maintenance key privately before seeding.");
const namespace = process.env.ORPON_DEMO_SEED_NAMESPACE ?? "p1";
if (!/^[a-z0-9-]{1,24}$/.test(namespace)) throw new Error("Use a short lowercase synthetic seed namespace.");
const projectId = createHash("sha256").update(`${projectUrl}:${namespace}`).digest("hex").slice(0,12);
const file = `supabase/.temp/demo-accounts-${projectId}.json`;
const supabase = createClient(projectUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { fetch: (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(20_000) }) },
});
const personas = [
  ["businessA","FOOD_BUSINESS"], ["businessB","FOOD_BUSINESS"], ["ngo","NGO"],
  ["donor","INDIVIDUAL"], ["receiver","INDIVIDUAL"], ["volunteer","VOLUNTEER"], ["admin","ADMIN"], ["sponsor","SPONSOR"], ["community","COMMUNITY"], ["handler","VOLUNTEER"],
];
let manifest;
try { manifest = JSON.parse(await readFile(file,"utf8")); }
catch (error) { if (error.code !== "ENOENT") throw new Error("The private seed manifest is invalid; inspect it locally."); }
manifest ??= { projectUrl, synthetic: true, accounts: [] };
if (manifest.projectUrl !== projectUrl || manifest.synthetic !== true) throw new Error("Seed manifest does not match this synthetic project.");
await mkdir("supabase/.temp", { recursive: true });
for (const [key, role] of personas) {
  if (manifest.accounts.some((account) => account.key === key)) continue;
  const email = `${namespace}-${key.toLowerCase()}@demo.orpon.test`;
  const password = randomBytes(24).toString("base64url");
  const { data, error } = await supabase.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { displayName: `Synthetic ${key}` },
  });
  if (error || !data.user) throw new Error(`Synthetic persona ${key} could not be created. No existing account or password was overwritten.`);
  manifest.accounts.push({ key, role, userId: data.user.id, email, password });
  await writeFile(file, `${JSON.stringify(manifest,null,2)}\n`, { mode: 0o600 });
}
const { error } = await supabase.rpc("orpon_seed_demo", { p_accounts: Object.fromEntries(manifest.accounts.map((account) => [account.key,account.userId])) });
if (error) throw new Error("Synthetic grants could not be applied. Verify the migration revision and maintenance authorization; no credentials were printed.");
console.log(`Synthetic demo seed complete. Private throwaway accounts: ${file}`);

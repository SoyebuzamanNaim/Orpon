import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { open, readFile } from "node:fs/promises";
import { once } from "node:events";

const localEnv = { ...process.env };
delete localEnv.SUPABASE_STACK;
delete localEnv.SUPABASE_EXPERIMENTAL_STACK_ENABLED;
const status = spawnSync("node_modules/.bin/supabase", ["status", "-o", "env"], { encoding: "utf8", env: localEnv });
if (status.status !== 0) throw new Error("API integration tests require this project's running disposable local Supabase stack.");
const config = {};
for (const line of status.stdout.split("\n")) {
  const match = line.match(/^([A-Z_0-9]+)=(.*)$/);
  if (match) config[match[1]] = match[2].replace(/^"|"$/g, "");
}
const projectUrl = config.API_URL ?? config.SUPABASE_URL ?? config.NEXT_PUBLIC_SUPABASE_URL;
const publicKey = config.PUBLISHABLE_KEY ?? config.SUPABASE_PUBLISHABLE_KEY ?? config.ANON_KEY;
const serviceKey = config.SERVICE_ROLE_KEY ?? config.SUPABASE_SERVICE_ROLE_KEY ?? config.SECRET_KEY;
if (!projectUrl || !publicKey || !serviceKey) {
  console.error("Local status variable names:", Object.keys(config));
  throw new Error("Local Supabase did not provide the expected API URL and test-only keys. No keys were printed.");
}
if (!["127.0.0.1", "localhost"].includes(new URL(projectUrl).hostname)) throw new Error("API integration tests refuse a hosted database.");
const appUrl = "http://127.0.0.1:3100";
const env = {
  ...localEnv, APP_URL: appUrl, NEXT_PUBLIC_SUPABASE_URL: projectUrl,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publicKey, SUPABASE_SERVICE_ROLE_KEY: serviceKey,
  ORPON_DEMO_MODE: "true", ORPON_REAL_PREPARED_FOOD_ENABLED: "false", NEXT_PUBLIC_ORPON_FIXTURE_MODE: "false",
  ORPON_ALLOW_DEMO_SEED: "true", ORPON_DEMO_SEED_NAMESPACE: "p1",
  GROQ_API_KEY: "", GROQ_MODEL: "",
};
const seed = spawnSync(process.execPath, ["scripts/seed-demo.mjs"], { env, stdio: "inherit" });
if (seed.status !== 0) throw new Error("The disposable local synthetic seed failed.");
const rerun = spawnSync(process.execPath, ["scripts/seed-demo.mjs"], { env, stdio: "inherit" });
if (rerun.status !== 0) throw new Error("The disposable local synthetic seed was not idempotent.");
const projectId = createHash("sha256").update(`${projectUrl}:p1`).digest("hex").slice(0,12);
const manifestFile = `supabase/.temp/demo-accounts-${projectId}.json`;
await readFile(manifestFile,"utf8");
const log = await open("supabase/.temp/api-test-server.log", "w", 0o600);
function launchServer() { return spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "3100"], {
  env, stdio: ["ignore", log.fd, log.fd],
}); }
let server = launchServer();
let exited = false;
server.once("exit", () => { exited = true; });
async function awaitReady() {
  let ready = false;
  for (let n=0;n<100;n++) {
    if (exited) throw new Error("API test server exited; inspect the ignored local server log.");
    try { if ((await fetch(`${appUrl}/api/v1/organizations?limit=1`, { signal: AbortSignal.timeout(1000) })).ok) { ready = true; break; } }
    catch { /* The server is still starting. */ }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  if (!ready) throw new Error("API server or its database RPC did not become ready; inspect the ignored server log.");
}
async function restartServer() {
  if (!exited) {
    const stopped = once(server, "exit");
    server.kill("SIGTERM");
    await stopped;
  }
  exited = false;
  server = launchServer();
  server.once("exit", () => { exited = true; });
  await awaitReady();
}

try {
  await awaitReady();
  let code = 0;
  for (const file of ["foundation", "rescue", "partnership", "coordination", "enhancement", "photos", "food"]) {
    // Isolate each suite's sign-in setup from unrelated suites' per-worker auth budget.
    // Persistent database state and all production checks remain enabled.
    if (file !== "foundation") await restartServer();
    const tests = spawn(process.execPath, ["--test", `tests/backend/${file}-api.integration.mjs`], {
      env: { ...env, ORPON_LOCAL_API_TESTS: "true", ORPON_TEST_BASE_URL: appUrl, ORPON_TEST_ACCOUNT_FILE: manifestFile }, stdio: "inherit",
    });
    const [testCode] = await once(tests, "exit");
    if (testCode !== 0) { code = testCode ?? 1; break; }
  }
  if (code !== 0) process.exitCode = 1;
  if (code === 0 && process.env.ORPON_RUN_BROWSER_TESTS === "true") {
    // The extra all-persona check gets its own auth window, like HTTP suites.
    // The normal production limiter stays enabled for every request.
    for (const selection of [
      ["--grep-invert", "configured synthetic accounts independently sign in and sign out", "--workers=2"],
      ["tests/e2e/configured-personas.spec.ts", "--workers=1"],
    ]) {
      await restartServer();
      const browser = spawn(process.execPath, ["node_modules/@playwright/test/cli.js", "test", ...selection], {
        env: { ...env, PLAYWRIGHT_BASE_URL: appUrl, ORPON_TEST_ACCOUNT_FILE: manifestFile, ORPON_LOCAL_API_TESTS: "true", ORPON_PWA_TEST: "true" }, stdio: "inherit",
      });
      const [browserCode] = await once(browser, "exit");
      if (browserCode !== 0) { process.exitCode = 1; break; }
    }
  }
} finally {
  if (!exited) { server.kill("SIGTERM"); await once(server,"exit"); }
  await log.close();
}

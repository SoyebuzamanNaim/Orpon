import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { startupDiagnostics } from "./db-diagnostics.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const commands = {
  start: ["start"],
  stop: ["stop"],
  reset: ["db", "reset"],
  test: ["test", "db", "tests/db"],
};
const command = process.argv[2];
if (process.argv.length !== 3 || !Object.hasOwn(commands, command)) {
  console.error("Use exactly one local action: start, stop, reset, or test. Remote targets and extra flags are refused.");
  process.exit(1);
}

const env = { ...process.env };
delete env.SUPABASE_STACK;
delete env.SUPABASE_EXPERIMENTAL_STACK_ENABLED;
const result = spawnSync(join(root, "node_modules/.bin/supabase"), [...commands[command], "--workdir", root], {
  cwd: root, env, encoding: "utf8", maxBuffer: 16 * 1024 * 1024,
  stdio: command === "start" ? "pipe" : "inherit",
});
if (command === "start") {
  const logPath = join(root, "supabase/.temp/orpon-start.log");
  mkdirSync(join(root, "supabase/.temp"), { recursive: true });
  writeFileSync(logPath, `${result.stdout ?? ""}\n${result.stderr ?? ""}`, { mode: 0o600 });
  console.log(result.status === 0
    ? "Local Supabase started. Retrieve local keys privately with npx supabase status; keys are not printed here."
    : "Local Supabase failed to start. Inspect ignored supabase/.temp/orpon-start.log locally; it may contain credentials.");
  if (result.status !== 0) console.error(startupDiagnostics(`${result.stdout ?? ""}\n${result.stderr ?? ""}`));
}
if (result.error) console.error(`Local Supabase ${command} could not execute: ${result.error.code ?? "unknown error"}`);
process.exit(result.status ?? 1);

import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { startupDiagnostics } from "../../scripts/db-diagnostics.mjs";

describe("local database command boundary", () => {
  it("reports SQL startup errors without exposing credentials", () => {
    const output = startupDiagnostics([
      "ERROR: syntax error near LOOP (SQLSTATE 42601)",
      "API_KEY=private-marker failed",
      "ERROR: postgres://postgres:private-marker@localhost:54322/postgres",
      "ERROR: eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ0ZXN0In0.signature",
    ].join("\n"));
    expect(output).toContain("SQLSTATE 42601");
    expect(output).not.toContain("private-marker");
    expect(output).not.toContain("eyJ");
  });
  it.each([["reset", "--remote"], ["test", "--remote=example"], ["unknown"], []])("refuses nonlocal or unknown invocation %j", (...args) => {
    const result = spawnSync(process.execPath, ["scripts/local-db.mjs", ...args], { encoding: "utf8" });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Remote targets and extra flags are refused");
  });
});

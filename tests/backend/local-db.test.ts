import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("local database command boundary", () => {
  it.each([["reset", "--remote"], ["test", "--remote=example"], ["unknown"], []])("refuses nonlocal or unknown invocation %j", (...args) => {
    const result = spawnSync(process.execPath, ["scripts/local-db.mjs", ...args], { encoding: "utf8" });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Remote targets and extra flags are refused");
  });
});

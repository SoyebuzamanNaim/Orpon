// Startup logs can contain local credentials; expose only bounded, redacted error lines.
export function startupDiagnostics(output) {
  return output.split("\n")
    .filter((line) => /error|failed|SQLSTATE/i.test(line) && !/key|token|secret|password|authorization/i.test(line))
    .slice(-10)
    .map((line) => line
      .replace(/postgres(?:ql)?:\/\/[^\s"']+/gi, "[database URL redacted]")
      .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[JWT redacted]")
      .replace(/sb_(?:publishable|secret)_[A-Za-z0-9_-]+/g, "[API credential redacted]")
      .slice(0, 1000))
    .join("\n");
}

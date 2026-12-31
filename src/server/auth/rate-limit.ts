import "server-only";
import { ApiFailure } from "@/server/http";

const windows = new Map<string, { count: number; expires: number }>();
// shortcut: these limits reset per worker; Supabase Auth also enforces provider limits.
// Add a shared app limiter before running multiple production instances.
export function checkAuthRate(scope: string, now = Date.now()) {
  for (const [key, value] of windows) if (value.expires <= now) windows.delete(key);
  const current = windows.get(scope) ?? { count: 0, expires: now + 60_000 };
  const limit = scope.startsWith("register:") ? 10 : scope.startsWith("account:") ? 10 : 30;
  if ((windows.size >= 1024 && !windows.has(scope)) || current.count >= limit) {
    throw new ApiFailure("RATE_LIMITED", "Too many sign-in requests. Please try again later.");
  }
  current.count += 1;
  windows.set(scope, current);
}

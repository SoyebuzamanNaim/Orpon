# P1 — Jihad: original UI shell, auth and role dashboards
Prerequisite BOOTSTRAP_READY and P1 contract READY. Branch jihad/p1-foundation from exact base. Own client/presentation only, M01/M02/M15 UI.

Build:
- Orpon original visual language: warm human-centered, forest green/cream and clear semantic states; mobile-first header/nav, public landing page, footer, responsive accessible layouts, reusable input/button/card/status/dialog/loading/error/empty components. Avoid filler and unverifiable claims.
- Pages login/register, profile, role application, organization creation/profile/directory, admin verification queue (authorized UI), role-aware portal shell and active org selection; permissions/actions from SessionDTO.
- Shared typed API adapter imports frozen Zod/DTOs; handle safe errors, validation, authenticated session, 401/403, stale state, loading/empty. Local/test-only fixture adapter explicit flag and visual label, no production fallback.
- Public /docs renderer consumes Naim's public-safe content interface; do not write root README or Naim-owned content. Provide basic guest/mobile navigation, role switching only from actual granted capabilities.
- Tests: responsive layout, keyboard/focus, login/register errors, session-based nav, role application, verification decision view, denied actions; run lint/typecheck/test/build. If API pending, test fixture mode and label handoff.
After backend merge, sync origin/main; verify actual synthetic login roles, private profile, admin approval flow, no privilege escalation in UI, execute real browser tests. Push coordination/jihad/p01.md and PR/SHA for merge.

# P1 — Naim: accounts, verification, organization & server foundations
Prerequisite P0 BOOTSTRAP_READY. Freeze P1 typed schemas and revision on main before cutting both branches. Branch naim/p1-foundation. Own M01/M02, shared security base and docs data interface.

Implement:
- Supabase SSR cookie auth with current framework-supported proxy/middleware if needed; validated session, register/login/logout, /me, profile and no self-granted privileged roles. User-scoped API and role/capability resolver, org membership. Provide consistent JSON error envelopes and server-side validation. No trusting user-editable metadata.
- Add SQL migrations for profiles, roles, organizations, memberships, verification, food-donor review, audit; RLS deny by default, public-safe directory projection and restricted admin review. Admin authorize/reject/suspend with reason and audit. Actor-based permissions independent of client flags.
- Build API P1 endpoints from frozen contract; public organization search/pagination/approved visibility; safe synthetic onboarding evidence, no NID/private actual docs.
- Seed isolated fake demo role identities with secure authorized seed script (business A/B, NGO, individual donor/receiver, volunteer, admin; sponsor later); no service key in frontend or repo. Set server-side DEMO_MODE clearly.
- Write API/schema security tests: unauthenticated calls, IDOR, role self-escalation, suspension, organization membership, RLS, invalid payload. DB test from blank migration and auth session. Run lint/typecheck/unit/build; DB prerequisite if unavailable block gate.

Handoff: coordination/naim/p01.md with migration revision and actual results. Merge backend first after review; Jihad syncs and tests real accounts. Full P1 gate needs connected auth/verification vertical flow and both role boundaries; no UI fixture-only pass.

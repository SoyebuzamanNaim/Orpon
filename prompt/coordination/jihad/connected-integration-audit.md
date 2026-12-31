# Connected frontend/backend audit — 31 December 2026

The user reported that many or all features did not work and requested a full frontend/backend check. This audit separates the actual configured environment from isolated UI evidence. Tested application code is `84adecf8d910e7f067cc9f580fbf20e276599283`; subsequent `207c241` only recorded design evidence. New non-mocked preflight tests are committed at `3cb2eedd46b2ab89cd2adef23f758bd5bad1fb15`. `origin/main` was fetched and remains an ancestor; no merge was required.

## Confirmed environment failures

1. The existing `.env` points at a hosted Supabase project. The hosted-backed apps on ports 3000 and 3100 initially returned HTTP 503 for donations, needs, campaigns and impact. The expanded preflight also reproduced 503 for pickup points and allocation policy. Organization discovery returned a valid HTTP 200; unauthenticated private reads correctly returned 401.
2. Public-key-only read calls returned `PGRST202` for `orpon_rescue`, `orpon_partnerships` and `orpon_coordination`: PostgREST could not find the expected function signatures in its schema cache. This establishes a hosted schema/function exposure mismatch, not a working full release. No privileged hosted migration-history query was performed, so the exact hosted pending set remains to be compared before any apply.
3. `APP_URL` is absent from the environment. The server defaults to `http://localhost:3000`, while the preview ran on `http://localhost:3100`. Empty validation-only login requests from the preview received 403 before authentication. The same request from localhost:3000 reached validation (400); 127.0.0.1:3000 also correctly failed the configured-origin comparison. Scheme, host and port must match exactly; origin protection was not relaxed.

The previous 88 browser passes used isolated UI responses for most coverage and skipped six real database journeys. They did not establish the hosted environment's readiness. The new tests intentionally reach the actual configured service and fail on missing backend functions or a wrong application origin.

## Local integration verification

Docker was available with normal escalation. The project's retained `Orpon` local stack contained an older foundation migration set and prior synthetic test records. The first SQL run exposed both the missing migrations and contamination of tests that require an empty directory. Existing forward migrations were applied successfully to that local stack without resetting its data, then it was stopped with retained data.

A separate fresh stack, `OrponFullAudit`, was created at `/tmp/orpon-full-audit` with API port 55421 and database port 55422. Its configuration copies the repository settings with only project identity/ports changed; migrations and source are linked to the tested workspace. No hosted environment file or secrets were copied. All repository migrations through `20261231113000_live_reliability.sql` applied from blank.

- **SQL:** all **264 assertions in 20 files passed** on the fresh database. The retained local stack's forward upgrade also completed; the dirty initial SQL run is recorded as a failure, not suppressed or called a pass.
- **Real HTTP:** the existing isolated local runner completed all **37 tests** across foundation, rescue, partnerships, coordination, enhancements, photos and prepared-food/recall. It seeded twice successfully and used ordinary authenticated sessions for application operations.
- **Browser:** the runner completed **103 passed, zero skipped** in 1.8 minutes. All six previously skipped real journeys ran. This includes ten independently authenticated personas, persisted profile/verification, independent partnership consent, multiple confirmed campaign contributions, real message and Storage flows, sponsor/template/team/report behavior and donor/receiver/volunteer pickup-delivery-receipt.
- **Unit:** backend/unit **94 passed** plus frontend transport/worker **23 passed** (117 total).
- **Lint/typecheck/diff:** passed. The application production build remains the already validated design revision; this audit changes tests/documentation only.

The runner was executed from the separate audit project using the existing `scripts/test-api-local.mjs`; its own loopback checks and normal authorization/rate limits remained enabled. The existing user dev server on port 3000 was not stopped. Only the previous preview process we created on port 3100 was replaced.

## New regression coverage

`tests/e2e/connected-services.spec.ts` adds nine checks, with no response overrides:

- Seven public API paths must return 200, the executable Zod output contract and no-store headers.
- Fourteen private read paths must return 401 without a session.
- An empty login payload from the configured application origin must reach validation (400), while a foreign origin must remain forbidden (403). No account or data write occurs.

The same nine checks against the existing hosted-backed localhost:3000 app produced **3 passed, 6 failed**, all six failures being actual 503 public-service responses. Against the corrected localhost:3100 local preview, **9 passed** in 2.6 seconds. The hosted failure remains open.

## Reviewable working preview

`http://localhost:3100/` now runs the tested production build against the fully migrated local audit database, with `APP_URL=http://localhost:3100`. Runtime settings are supplied by `/tmp/orpon-connected-preview.mjs`; the workspace `.env` remains unchanged. Normal preview operations do not receive a service-role key. Public discovery and campaign progress were also verified manually in the in-app browser with actual persisted synthetic records, including completed campaign confirmations.

The ten local throwaway personas are in the private manifest `/tmp/orpon-full-audit/supabase/.temp/demo-accounts-fa68df89a73a.json`. Do not commit or publish it. This local preview is separate from the still-incomplete hosted environment. To stop the audit database later, use the Supabase CLI with `--workdir /tmp/orpon-full-audit`; do not stop or reset unrelated Docker projects. Private temporary logs and manifests are local only.

## Hosted repair requiring authorization

The hosted project remains unchanged. Before applying anything, an authorized maintainer must compare its actual migration history and function signatures/exposure with the repository's ordered migrations, preserve existing records, and apply only pending forward migrations. The local foundation upgrade needed the 18 repository migrations from `20261230215000_demo_seed_namespaces.sql` through `20261231113000_live_reliability.sql`; this is a candidate comparison range, not a claim about hosted migration history. Then recheck all seven public paths, origin configuration and approved independent demo accounts on the hosted target. Hosted seeding, if needed, also requires authorization; no hosted accounts/passwords were created or changed by this audit.

`prompt/specs/06_TEST_AND_RELEASE.md` section 4 requires authorized hosted migrations/seed and forbids a destructive production reset. The user's developer/path boundaries remain respected: no server, contract, migration, environment, dependency, gate-ledger or other developer's source was edited. `AGENTS.md` generated additions and `skills-lock.local-backup.json` remain untouched. No remote push, public deployment or P6 readiness is claimed.

## User-directed local development follow-up

The user subsequently paused hosted work and requested Docker-only local development because the hosted project belongs to a friend and dashboard access is unavailable. No hosted migration was applied. Persistent local setup and its latest validation are documented in [local-development.md](local-development.md); `.env.local` now isolates normal development from the preserved hosted `.env`.

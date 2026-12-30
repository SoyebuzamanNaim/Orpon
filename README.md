# Orpon

Orpon connects individuals, food businesses, NGOs, volunteers, and in-kind sponsors for safe food rescue and non-food redistribution. The project aligns with Domain C, SDG 17, target 17.17: effective cross-sector partnerships.

**Current scope: P0 bootstrap only.** This repository contains a newly generated Next.js scaffold, typed P1 API contracts, policy checks, and local database/test tooling. Authentication, domain APIs, completed workflows, demo accounts, and public deployment are not implemented. This is a synthetic demonstration project; no real personal data or real food distribution is permitted.

## Local setup

Use Node **22.23.1** (`.nvmrc`) and npm **12.2.2**. All direct dependencies are pinned in `package.json`; use the committed lockfile.

```sh
nvm use
npm ci
cp .env.example .env.local
npm run dev
```

The scaffold opens at http://localhost:3000. It does not require provider credentials. P1 authentication will require the local Supabase URL and publishable key in `.env.local`. Keep all local keys out of Git, public logs, screenshots, and chat. Never use a service-role key for browser code or normal user requests.

If you already have Supabase credentials in the ignored root `.env`, Next.js
loads them directly; preserve that file and avoid conflicting values in
`.env.local`. Naim's existing hosted credentials passed read-only Auth and SDK
connection checks on 31 December 2026. That verifies reachability only, not the
hosted schema, RLS policies, or a complete authenticated workflow. No hosted
migration was applied.

Naim also requested Cloudinary. The optional server-only `CLOUDINARY_URL` entry
is included in `.env.example`; copy the API environment variable from your
Cloudinary product environment into the ignored `.env`. Follow the
[Cloudinary configuration guide](https://cloudinary.com/documentation/node_integration#configure).
Browser access was unavailable for account sign-in during setup, so Cloudinary
credentials, connection and uploads remain unverified. No Cloudinary SDK or
upload endpoint is installed in P0. Private verification evidence must retain
the architecture's restricted storage/access policy.

## Disposable local database

Docker must be running. The pinned Supabase CLI is a project dependency; no hosted project or remote migration is needed for P0.

```sh
npm run db:start
# Privately read local configuration; do not paste its keys into chat or logs:
npx supabase status
npm run db:reset:local
npm run test:db
npm run db:stop
```

`db:reset:local` destroys **this project's local database data** and reapplies committed migrations. Use it only on disposable development data. The wrapper accepts no extra arguments or remote target. Supabase CLI 3 defaults reset/test to local; older `--local` flags do not apply to this pinned version. `db:stop` retains local data and affects only this project's stack.

Startup output is stored in ignored `supabase/.temp/orpon-start.log`, with restricted file permissions, because CLI output may contain local keys. Do not upload that log. Local services use ports 54321 (API), 54322 (Postgres), and 54324 (test mail inbox).

The P0 migration creates a private schema and revokes automatic public mutation/execute privileges. It creates no domain tables or users. P1 must add reviewed forward migrations, RLS on each exposed table, explicit grants, user-scoped auth, and a synthetic-only seed. Do not rewrite applied migrations. No demo login or successful RLS/auth workflow is claimed by P0.

Local email confirmation is disabled for disposable synthetic development only. Hosted provider configuration and any hosted DDL require separate authorization. No seed or remote reset runs automatically.

## Checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run test:db
npm run test:e2e
```

`typecheck` generates Next.js route types before TypeScript checking. Unit tests cover P1 wire schemas, input boundaries, privilege-field rejection, public/private projections, production policy, and refusal of remote DB arguments. Database tests use real local PostgreSQL and pgTAP to test schema/default privileges; they do not replace P1 RLS tests.

`test:e2e` is wired to Playwright and `tests/e2e/`. It intentionally fails when no browser tests exist. Jihad owns those tests and must add real API browser journeys; no fixture-only pass or `passWithNoTests` is configured. Set `PLAYWRIGHT_BASE_URL` to the isolated running application. Browser binaries can be installed with `npx playwright install chromium` when those tests are ready.

CI runs clean install, lint, type checking, unit tests, build, and a separate disposable local database job. It uses no hosted credentials. Record actual execution outcomes in the [gate ledger](prompt/coordination/GATES.md) and [Naim handoff](prompt/coordination/naim/p00.md); a configured check is not a verified pass.

## Contracts and ownership

Start with [AGENTS.md](AGENTS.md) and the authoritative [kit instructions](prompt/AGENTS.md). The original kit remains under `prompt/`; source paths in its ownership map are relative to this repository root.

- Naim owns `src/contracts`, `src/server`, `src/content`, `src/app/api`, Supabase, backend/DB tests, dependencies, root configuration, CI, and integration.
- Jihad owns presentation, client adapters, components, public assets, PWA, UI/browser tests, and `prompt/coordination/jihad/`.
- P0 is the one-time bare page/layout bootstrap exception. After `BOOTSTRAP_READY`, Naim must not edit presentation paths.
- Planned UI directories are documented in [architecture](prompt/specs/02_ARCHITECTURE_AND_DB.md); empty directories do not persist in Git. Their owner creates the first implementation.

The P1 contract draft exports Zod inputs, DTOs, error envelopes, pagination, endpoint descriptors, and TypeScript types from `src/contracts/index.ts`, revision `1.0.0-p1`. It covers all 15 foundation operations in [API specification](prompt/specs/03_API_CONTRACT.md). These descriptors are schemas, not working endpoints. Privileged roles cannot be requested in registration or granted by a role application. Administrative/reviewer permissions must come from approved server-side grants.

`src/content/public-docs.ts` is the validated public `/docs` content adapter. Jihad builds the page. Its demo-account list remains empty until working synthetic accounts are seeded and verified. Public organization output excludes private evidence, contact details, and memberships.

P0 is developed on `naim/p0-bootstrap` at the user's request. Main must receive the reviewed bootstrap and P1 contract before either P1 implementation branch starts. Only Naim updates the authoritative gate ledger, with exact evidence. No automatic merge or deployment is authorized by a feature-branch push.

## Policy and limitations

- Production builds reject `NEXT_PUBLIC_ORPON_FIXTURE_MODE=true`.
- `ORPON_REAL_PREPARED_FOOD_ENABLED=true` is rejected in every environment until an approved operational SOP is implemented.
- `ORPON_DEMO_MODE=true` denotes isolated synthetic data, not a simulated successful backend. No production mock API or fallback exists.
- Public maps, tiles, QR, optional AI, notifications, partnerships, resource allocation, and impact metrics are not active in P0.
- P1 must implement auth/session verification and server authorization; passing schema tests is not proof of authorization.
- No real dispatch, food-safety certification, actual partner relationship, measured impact, or submission readiness is claimed.
- The supplied round cutoff is 31 December 2026, 6:00 PM Bangladesh time. Official portal notices remain authoritative; later notices could not be verified during bootstrap.

## AI and third-party disclosure

Naim directed OpenAI Codex to generate the fresh framework scaffold, contracts, configuration, tests, and documentation. Ponytail and Caveman are development-assistance skills, not app dependencies. Naim and Jihad remain responsible for review, testing, authorship, and competition compliance. No source from another project was copied. The original user-supplied prompt kit is preserved.

| Tool/library | Version source | Contribution | License/terms |
|---|---|---|---|
| OpenAI Codex | Session provider | AI-assisted implementation and validation | Provider terms |
| Ponytail / Caveman skills | Local skills used during development | Scope discipline and concise communication | MIT |
| create-next-app | 16.5.3 | Newly generated standard framework scaffold | MIT |
| Next.js / React / React DOM | Exact `package.json` pins | App routing and rendering | MIT |
| Tailwind CSS / Turbopack loader | Exact pins | Styling toolchain | MIT |
| TypeScript / ESLint / Next ESLint config | Exact pins | Types and static analysis | Apache-2.0 / MIT |
| Supabase SDK / SSR / CLI | Exact pins | Local database/auth tooling; app auth arrives in P1 | MIT |
| Zod / Vitest / server-only / Next env | Exact pins | Validation, tests, server boundary, env loading | MIT |
| Playwright | Exact pin | Browser runner; tests await Jihad | Apache-2.0 |
| Leaflet and type definitions | Exact pins | P2 map dependency; unused in P0 | BSD-2-Clause / MIT |
| PostgreSQL / pgTAP | Pinned Supabase CLI local stack | Disposable database and SQL tests | PostgreSQL License / PostgreSQL License |
| GitHub / GitHub Actions | Hosted service; workflow action refs | Source hosting and CI | Service terms / action licenses |

ESLint 9 is pinned for compatibility with the installed Next.js lint plugins; ESLint 10 currently conflicts with their declared peer ranges. No paid provider, AI listing API, map tile provider, hosting deployment, external dataset, or third-party image asset is in use. Keep this table and the public docs adapter aligned as implementation proceeds.

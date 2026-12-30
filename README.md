# Orpon

Orpon connects individuals, food businesses, NGOs, volunteers, and in-kind sponsors for safe food rescue and non-food redistribution. The project aligns with Domain C, SDG 17, target 17.17: effective cross-sector partnerships.

**Current scope: P1 foundation.** P0 is integrated into main. The backend implements the frozen foundation API for cookie authentication, profiles, organizations, verification, approved roles and account moderation. Jihad's foundation UI, /docs and browser suites are integrated on the review branch. Listings, rescue, partnerships, campaigns and public deployment are not implemented. This is a synthetic demonstration project; no real personal data or real food distribution is permitted. The full P1 gate awaits the combined integration checks.

## Local setup

Use Node **22.23.1** (`.nvmrc`) and npm **12.2.2**. All direct dependencies are pinned in `package.json`; use the committed lockfile.

```sh
nvm use
npm ci
cp .env.example .env.local
npm run dev
```

The scaffold opens at http://localhost:3000. The API requires a migrated Supabase database and its URL/publishable key. Keep all local keys out of Git, public logs, screenshots, and chat. Normal API requests use only the publishable key and the caller's validated session; the service-role key is restricted to authorized seeding.

If you already have Supabase credentials in the ignored root `.env`, Next.js
loads them directly; preserve that file and avoid conflicting values in
`.env.local`. On 31 December 2026, Naim's authorized synthetic backend was set
up in **Singapore (`ap-southeast-1`)**, project `dqddfvyrbsffylwwqboh`. All six
committed migrations were applied, all nine foundation tables have RLS enabled,
and 15 hosted API scenarios passed through the local production server. These
include seven independent role logins, registration, authorization, organization
verification, suspension and logout. This is hosted-backend evidence; no public
website deployment or browser acceptance is claimed.

The CLI is linked to the Singapore project. Publishable, server-only maintenance
and database connection credentials are in the ignored, restricted `.env`.
`DATABASE_URL` uses the provider's Singapore session pooler because this
workstation cannot reach the IPv6-only direct database endpoint. The previous
Tokyo project `yaudgcugsvfkiuvkwajm` is paused to remain within the Free plan's
two-active-project limit. Its data was retained; the seven synthetic personas
and three fictional organizations were recreated in Singapore from the seed.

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

The P0 migrations establish private default permissions. P1 adds profiles, approved role grants, qualified reviewer permissions, organizations, memberships, verification, synthetic food-donor reviews, append-only audit records and private retry records. RLS is enabled, and anonymous/authenticated clients have no direct table grants. `orpon_foundation` is the explicit, user-scoped RPC boundary; it validates the actor, active state, membership and approval permission before accessing private rows. Public directory results include only approved, public-safe fields. Do not rewrite applied migrations; add forward migrations.

Email confirmation is disabled for disposable local development and the explicitly authorized isolated Singapore demo, whose API accepts synthetic `.test` registrations. The demo requires passwords of at least 12 characters, rotates refresh tokens and disables anonymous sign-in. Restore email confirmation and configure real email delivery before any real-user environment. Hosted configuration/DDL outside this authorized demo requires approval. No seed or remote reset runs automatically.

## Checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run test:db
npm run test:api
npm run test:e2e
```

`typecheck` generates Next.js route types before TypeScript checking. Unit tests cover schemas, input and origin boundaries, body-size limits, safe errors, auth throttling and policy. SQL tests exercise default grants, RLS boundaries, metadata privilege injection, membership isolation, account/role suspension, qualified food review and authorized retry behavior.

`test:api` requires a production build and this project's running disposable local Supabase stack. It obtains local test credentials privately from the CLI, creates seven fictional accounts, starts an isolated production server and tests the real HTTP API across separate cookie sessions. It refuses hosted databases. Test server logs and account passwords stay under ignored `supabase/.temp/`; neither is uploaded by CI. Hosted testing is a separate check and is never inferred from local CI success.

`test:e2e` runs Jihad's 17 isolated UI tests and three real API journeys in `tests/e2e/`. The real journeys require the private local seed manifest. CI runs all 20 through `ORPON_RUN_BROWSER_TESTS=true npm run test:api`; a skipped real suite is not integration evidence. Set `PLAYWRIGHT_BASE_URL` to the isolated running application. Browser binaries can be installed with `npx playwright install chromium` when those tests are ready.

CI runs clean install, lint, type checking, unit tests, build, and a separate disposable database/API integration job. It uses no hosted credentials. Record actual outcomes in the [gate ledger](prompt/coordination/GATES.md) and [Naim's handoffs](prompt/coordination/naim/); a configured check is not a verified pass.

## P1 API and synthetic accounts

All 15 operations in `src/contracts/foundation.ts` are implemented under `/api/v1`. Responses are checked against the frozen schemas and have safe error codes and request IDs. Private/auth responses use `Cache-Control: private, no-store`.

- Mutation requests require an exact `Origin` matching `APP_URL`, `Content-Type: application/json`, and a body of at most 16 KiB. Logout accepts `{}`.
- Sessions use HttpOnly, SameSite=Lax cookies. API handlers validate the Supabase user and DB authorization on each protected request; no browser role flag is trusted. HTTPS `APP_URL` enables Secure cookies. Client presentation should use the same-origin API, not read auth cookies in JavaScript.
- Domain mutations accept `Idempotency-Key` (8–128 letters/numbers/underscores/hyphens). Retries are scoped to actor/action, reject a changed payload and recheck access before returning a private result.
- Directory pagination uses a UUID cursor and a bounded limit. A pending organization is visible only to its active owner or admin; approved public output excludes memberships and evidence. Editing an approved organization requires another review.
- Verification supports minimal synthetic text details. P1 does not implement private file upload; nonempty `evidenceIds` receive an eligibility error. Admin authority cannot be requested. A separate explicit qualified-reviewer grant is needed for synthetic food-donor approval; admin status alone is insufficient.
- Synthetic registrations use `.test` email domains. Hosted confirmation settings may return `VERIFICATION_REQUIRED`; seeded personas are explicitly confirmed by the authorized maintenance API. No regulatory food approval or real dispatch is enabled.
- Auth endpoints have bounded per-process throttling plus Supabase Auth's provider limits. Add a shared application limiter before running multiple production instances; current limits do not claim global application throttling.

For an authorized isolated demo database, apply the ordered migrations, configure its server-only maintenance key in ignored `.env`, then run:

```sh
ORPON_ALLOW_DEMO_SEED=true npm run seed:demo
```

This creates business A/B, NGO, individual donor/receiver, volunteer and admin personas. The admin's food-review permission is explicitly synthetic. Random throwaway passwords are stored with restricted permissions in `supabase/.temp/demo-accounts-<project>.json`; the script prints only the file path. Re-running uses that project-specific manifest and does not overwrite an existing password or reset a database. Never publish provider keys alongside demo passwords. All seven Singapore personas passed real hosted login/session/logout checks. Their private manifest is `supabase/.temp/demo-accounts-964b485aa6cd.json`; passwords have not been published. Hosted smoke checks also left one synthetic individual signup and one rejected synthetic organization, with no suspended account remaining.

## Contracts and ownership

Start with [AGENTS.md](AGENTS.md) and the authoritative [kit instructions](prompt/AGENTS.md). The original kit remains under `prompt/`; source paths in its ownership map are relative to this repository root.

- Naim owns `src/contracts`, `src/server`, `src/content`, `src/app/api`, Supabase, backend/DB tests, dependencies, root configuration, CI, and integration.
- Jihad owns presentation, client adapters, components, public assets, PWA, UI/browser tests, and `prompt/coordination/jihad/`.
- P0 is the one-time bare page/layout bootstrap exception. After `BOOTSTRAP_READY`, Naim must not edit presentation paths.
- Planned UI directories are documented in [architecture](prompt/specs/02_ARCHITECTURE_AND_DB.md); empty directories do not persist in Git. Their owner creates the first implementation.

The frozen P1 contract exports Zod inputs, DTOs, error envelopes, pagination, endpoint descriptors, and TypeScript types from `src/contracts/index.ts`, revision `1.0.0-p1`. It covers all 15 foundation operations in [API specification](prompt/specs/03_API_CONTRACT.md). Privileged roles cannot be requested in registration or granted by a role application. Administrative/reviewer permissions come from approved server-side grants.

`src/content/public-docs.ts` is the validated public `/docs` content adapter. Jihad builds the page. Its demo-account list remains empty pending an authorized public demo release; verified hosted credentials remain in the private manifest. No real account or provider key belongs in that adapter.

P0 is merged, and the P1 contract was frozen on main before `naim/p1-foundation` was created. Naim authorized merging the completed, reviewed backend into main; frontend ownership remains with Jihad. Only Naim updates the gate ledger, with exact evidence. A backend merge is distinct from a passed full P1 integration gate. No public deployment is authorized by a feature-branch push.

## Policy and limitations

- Production builds reject `NEXT_PUBLIC_ORPON_FIXTURE_MODE=true`.
- `ORPON_REAL_PREPARED_FOOD_ENABLED=true` is rejected in every environment until an approved operational SOP is implemented.
- `ORPON_DEMO_MODE=true` denotes isolated synthetic data, not a simulated successful backend. No production mock API or fallback exists.
- Public maps, tiles, QR, optional AI, notifications, partnerships, resource allocation, and impact metrics are not active in P0.
- P1 auth/authorization must pass SQL and real HTTP integration tests; passing schema tests alone is insufficient.
- No real dispatch, food-safety certification, actual partner relationship, measured impact, or submission readiness is claimed.
- The supplied round cutoff is 31 December 2026, 6:00 PM Bangladesh time. Official portal notices remain authoritative; later notices could not be verified during bootstrap.

## AI and third-party disclosure

Naim directed OpenAI Codex to generate the fresh framework scaffold, contracts, configuration, tests, and documentation. Ponytail and Caveman are development-assistance skills, not app dependencies. Jihad directed specialist agents with the local frontend-design skill and cached Prettier for original UI and browser tests. Naim and Jihad remain responsible for review, testing, authorship, and competition compliance. No source from another project was copied. The original user-supplied prompt kit is preserved.

P1 backend implementation, review fixes and tests were assisted by Codex using
Ponytail, Ponytail Review and the user-installed Vercel React Best Practices
skill. These are development guidance, not runtime dependencies. Naim's P1
handoff records the review findings, fixes, exact test evidence and remaining
hosted/UI limitations.

| Tool/library | Version source | Contribution | License/terms |
|---|---|---|---|
| OpenAI Codex | Session provider | AI-assisted implementation and validation | Provider terms |
| Ponytail / Caveman skills | Local skills used during development | Scope discipline and concise communication | MIT |
| Ponytail Review / Vercel React Best Practices skills | Local skills used for P1 | Authorization/retry review and Next.js server guidance | MIT |
| create-next-app | 16.5.3 | Newly generated standard framework scaffold | MIT |
| Next.js / React / React DOM | Exact `package.json` pins | App routing and rendering | MIT |
| Tailwind CSS / Turbopack loader | Exact pins | Styling toolchain | MIT |
| TypeScript / ESLint / Next ESLint config | Exact pins | Types and static analysis | Apache-2.0 / MIT |
| Supabase SDK / SSR / CLI | Exact pins | Local database/auth tooling; app auth arrives in P1 | MIT |
| Zod / Vitest / server-only / Next env | Exact pins | Validation, tests, server boundary, env loading | MIT |
| Playwright | Exact pin | Foundation UI and real API browser tests | Apache-2.0 |
| Leaflet and type definitions | Exact pins | P2 map dependency; unused in P0 | BSD-2-Clause / MIT |
| PostgreSQL / pgTAP | Pinned Supabase CLI local stack | Disposable database and SQL tests | PostgreSQL License / PostgreSQL License |
| GitHub / GitHub Actions | Hosted service; workflow action refs | Source hosting and CI | Service terms / action licenses |

ESLint 9 is pinned for compatibility with the installed Next.js lint plugins; ESLint 10 currently conflicts with their declared peer ranges. No paid provider, AI listing API, map tile provider, hosting deployment, external dataset, or third-party image asset is in use. Keep this table and the public docs adapter aligned as implementation proceeds.

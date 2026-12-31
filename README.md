# Orpon

Orpon coordinates safe food rescue, non-food sharing and in-kind support across individuals, businesses, NGOs, community organizations and volunteers. Partnerships and shared campaigns are the core workflow, aligned with SDG 17, target 17.17.

**Data disclosure: the hosted database contains synthetic sample data.** Organization names, profiles, listings, needs, partnerships, campaigns, messages, sponsorships and recorded handovers are fictional examples for evaluation; they do not represent real partners, people, deliveries or impact. At the owner’s request, this disclosure is kept in the repository while website copy uses ordinary labels. No real food distribution, beneficiary data or regulatory qualification is permitted. The implementation includes the selected Must and Should workflows; exact automated evidence and external release status are recorded in the [gate ledger](prompt/coordination/GATES.md) and [completion handoff](prompt/coordination/naim/completion.md). A local test pass does not establish a public deployment or submission.

## Run locally

Use Node **22.23.1** from `.nvmrc` and npm **12.2.2**. Dependencies are pinned; install from the lockfile.

```sh
nvm use
npm ci
cp .env.example .env.local
npm run dev
```

Preserve an existing ignored `.env` rather than creating conflicting credentials. Configure `APP_URL` to the browser's exact origin and use the matching isolated Supabase URL and publishable key. Never commit `.env`, maintenance keys, database credentials or the private seed manifest.

Docker is required for the disposable local Supabase stack:

```sh
npm run db:start
npm run db:reset:local
npm run test:db
```

`db:reset:local` destroys this project's **local disposable data** and reapplies the ordered migrations. The wrapper refuses extra arguments and remote targets. `npm run db:stop` stops only this project's stack and retains its data. Privately inspect `npx supabase status` to configure an interactive local app; do not publish its keys or startup log.

The migrations create private application tables, explicit user-scoped RPC grants, audit records and a private resource-photo Storage bucket. Applied migrations are immutable; subsequent changes use forward migrations. The 31 December user-authorized hosted upgrade applied 18 pending migrations plus the new campaign-area migration; that pass matched all 25 migration versions. The later Cloudinary sample-image migration brings this hosted project to 26 matching versions and the connected service checks pass. Separately authorized seeding added the three missing personas; existing accounts and passwords were preserved. See the [current spec review](prompt/coordination/naim/spec-review.md).

## Implemented workflows

| Area | Behavior |
|---|---|
| Accounts and teams | Cookie login/logout, profiles, approved roles, verification, organization ownership, explicit staff invitation acceptance and revocation. A member reference is available on the private profile. |
| Listings and needs | Food/item drafts, review/publish/cancel, partial needs and receiving capacity, source declarations, current cutoff rules, coarse discovery/map locations, owner edit projections and synthetic photo upload. |
| Matching and allocation | Compatible resource/unit, current stock and capacity, unmet need, urgency and recent fulfillment; globally ranked cursor pagination, configurable claim limits, atomic partial approval and expiry. |
| Logistics and safety | Self-pickup or eligible volunteers, availability/overlap checks, scheduled pickup, separate one-use PIN/QR confirmations, qualified synthetic food handlers, failure custody, whole-batch recall and authorized disposition. |
| Partnerships and campaigns | Mutual consent and history, server search, private draft discovery, invitations, participant roster, multiple contributors, pledged/reserved/confirmed totals and confirmed impact. |
| Coordination | Participant-only conversations, block/report/moderation, private notifications, deduplicated reminders, public-point review with hours/accessibility/category restrictions, scoped activity and administrator audits. |
| Reuse and reporting | Fresh recurring drafts and listing templates, mutually consented recurring partnerships, schedule history, ranked backup requests, reliability aggregates, waste records/trends, authorized CSV export and confirmed receipts. |
| Sponsors and AI | In-kind offers with independent recipient confirmation; optional categorical AI wording with an editable manual path. No money or safety certification. |
| PWA and access | Responsive layouts, keyboard support, public-only offline fallback, map/list fallback and optional camera scanning with manual PIN entry. |

Photos accept at most three still JPEG/PNG/WebP files per draft, up to 4 MiB and 16 megapixels each. This leaves multipart headroom below Vercel's default request-body limit. The server limits decoding, applies orientation, removes metadata, resizes and stores bounded WebP output. Only completed photos are public; donors can remove interrupted uploads. Hosted sample listings use the openly licensed reference images credited below; they do not prove actual condition, packaging or food safety. Ordinary uploads retain private Supabase Storage and the existing access checks. Authorized public sample images are delivered by Cloudinary after the same photo-visibility check; Cloudinary credentials are used only by the private upload operation.

## Sample image sources

The owner requested that the hosted fictional listings use freely reusable images, uploaded to **Cloudinary**. These are reference images, not photographs of actual offered goods. Ten distinct [CC0 1.0 public-domain](https://creativecommons.org/publicdomain/zero/1.0/) assets serve twelve existing photo records: the book image is reused for the completed book collection, and the classroom image is reused for the desk and chair offers. Files were resized to at most 1200 pixels, stripped of metadata and converted to WebP before uploading. Versioned HTTPS Cloudinary URLs are stored against these specific sample records; API keys and secrets are excluded from Git and the deployed application.

| Listing image | Original source and credit | License |
|---|---|---|
| Books / completed reading collection | [Stack of old books — Suzy Hazelwood, PxHere](https://pxhere.com/en/photo/1456175) | CC0 1.0 |
| Jackets | [Clothing rack — PxHere](https://pxhere.com/en/photo/1176303) | CC0 1.0 |
| Desks / chairs | [Classroom furniture — PxHere](https://pxhere.com/en/photo/875185) | CC0 1.0 |
| Kitchen essentials | [Kitchen utensils — PxHere](https://pxhere.com/en/photo/1295412) | CC0 1.0 |
| Desk fan illustration | [Vintage mint green electric desk fan — OpenClipart via FreeSVG](https://freesvg.org/vintage-mint-green-electric-desk-fan) | CC0 1.0 |
| Exercise books | [Notebook and pencil — PxHere](https://pxhere.com/en/photo/697821) | CC0 1.0 |
| Bedding | [Folded household linen — PxHere](https://pxhere.com/en/photo/1253405) | CC0 1.0 |
| Rice | [Dry pantry staples in jars — PxHere](https://pxhere.com/en/photo/1013061) | CC0 1.0 |
| Lentils | [Dried red lentils — PxHere](https://pxhere.com/en/photo/909562) | CC0 1.0 |
| Vegetables | [Vegetable basket — PxHere](https://pxhere.com/en/photo/879579) | CC0 1.0 |

Except for the named book photographer and OpenClipart illustration, the selected PxHere pages identify their uploader as “CC0-Photographers”; no individual authorship is claimed here. The synthetic-data disclosure and image credits are intentionally in this README, as requested by the owner; the site uses ordinary interface labels and omits the former global food-distribution banner. Server-side food eligibility, expiry, review and custody rules remain enabled.

## Synthetic accounts

The owner-authorized hosted sample dataset contains 13 donations (10 item offers and 3 food batches), 7 needs, 3 campaigns, 3 accepted partnerships, 3 in-kind sponsor offers, 12 resource images, 2 conversations with 4 messages, 2 availability slots, 2 listing templates, 2 weekly recurrences and 8 declared waste records. It includes a private draft, a food batch awaiting review, a pending claim, a volunteer collection and a completed campaign. The completed campaign was exercised through separate donor/recipient sessions and independent pickup/receipt confirmations; no aggregate impact counters were inserted or edited. Every record remains fictional, including recorded confirmations and business declarations.

An explicitly authorized isolated database can be seeded using its server-only maintenance key:

```sh
ORPON_ALLOW_DEMO_SEED=true npm run seed:demo
```

The seed creates ten personas: business A/B, NGO, community, individual donor/receiver, volunteer, sponsor, administrator/reviewer and an explicitly synthetic trained handler. Privileged reviewer permission is never obtained by registering or selecting a role. Supporting source/donor approval and each food batch's independent review still apply.

Random throwaway passwords and account references are stored under ignored `supabase/.temp/demo-accounts-<project>.json`, with restrictive permissions. The script prints only its path. Reruns preserve existing passwords and namespace ownership. Normal requests use the publishable key and validated caller session; maintenance credentials are confined to authorized seeding.

The owner requested private delivery of demo credentials. Passwords are excluded from Git, deployment uploads and public `/docs`, including after deployment.

For hands-on QA, follow the [বাংলা manual testing guide](prompt/checklists/MANUAL_TESTING_BN.md). This workspace's private hosted guide is `supabase/.temp/hosted-demo-accounts.md`; it is ignored and must not be published. The user's separate seed approval added the three missing personas while preserving the existing seven accounts/passwords; all ten sign-ins and roles were checked.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run test:db
ORPON_RUN_BROWSER_TESTS=true npm run test:api
```

`npm test` includes backend and UI unit tests. Type checking generates current Next.js route types. The API runner refuses hosted databases, obtains local configuration privately, repeats the synthetic seed, starts an isolated production server and runs real HTTP and browser journeys. It requires a production build and the running disposable stack. Install Chromium with `npx playwright install chromium` when needed.

Independent HTTP suites restart the application so unrelated setup logins do not accumulate against its production per-worker limiter. The database persists throughout, and all normal authorization, quantity, expiry, safety, rate and custody rules remain enabled. Browser journeys use independent real cookie sessions. Missing local opt-in or a matching seed manifest causes explicit skips, which are not integration evidence.

CI runs clean installation, lint, types, unit tests, production build, blank and incremental migrations, SQL assertions, seed reruns, HTTP tests and browser acceptance. It uses disposable infrastructure without hosted credentials. Current counts, source revisions and failures/fixes belong in the [handoff](prompt/coordination/naim/completion.md). The subsequent [combined codebase quality review](prompt/coordination/naim/quality-review.md) records reproduced issues, fixes and the latest complete CI evidence.

## Vercel deployment

The `orpon` project uses Node 22.x and Singapore (`sin1`), pinned in `vercel.json` and the project's default Function region. The install command uses npm 12.2.2 with the committed lockfile. The production origin is `https://orpon-mocha.vercel.app`; `APP_URL` must match that exact origin for form submissions.

Configure these production variables: `APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `ORPON_DEMO_MODE=false`, `ORPON_REAL_PREPARED_FOOD_ENABLED=false`, `NEXT_PUBLIC_ORPON_FIXTURE_MODE=false` and `ORPON_ALLOW_DEMO_SEED=false`. Maintenance database/service keys and demo passwords are unnecessary for ordinary requests and must not be uploaded. To enable optional Groq assistance, also configure the private provider key and model described below; manual forms work without them.

The owner enabled registration with ordinary email addresses and explicitly chose no email confirmation. The hosted Supabase email provider therefore has email autoconfirmation enabled; signup immediately creates an ordinary individual account. An email address is not proof of identity or control of an organization. The existing fictional records remain visible at the owner's request; accepting real accounts does not turn those records, food reviews or impact into real operational evidence.

From the workspace, **Request another role** opens the application form. Existing approved roles are omitted. Administrators review requests in **Administration**, filter accounts by role/status, and approve, reject or suspend verification with a reason. Business/NGO/community/sponsor access also depends on approved organization membership. An applicant cannot review their own request; administrator and qualified food-reviewer authority cannot be requested through signup or the role application. Account suspension and every operation's server/database permission checks remain enforced.

Pull `origin/main` before every push. Deploy a clean checkout of the reviewed, merged revision after full CI passes. `.vercelignore` excludes local environments, private seed files, maintenance scripts, tests and development material. Check public services and sign-in on the canonical origin after deployment. The [deployment handoff](prompt/coordination/naim/vercel-singapore.md) records actual release evidence and limitations.

## Operational limits and release

- Real prepared-food operations are rejected in every environment until an approved local operational policy exists. Synthetic temperature/handling declarations are not regulatory approval.
- Recurring drafts and inbox reminders are triggered by authorized user activity. No background scheduler publishes food or confirms a delivery. Elapsed schedule periods are informational, not a failed-delivery rating.
- Private verification documents are not accepted; verification uses minimal fictional text. No real identity document is required.
- Optional Groq assistance needs server-only `GROQ_API_KEY` and `GROQ_MODEL` in ignored `.env.local` (or private hosting environment settings). Use a model supporting strict JSON-schema outputs; `openai/gpt-oss-20b` is the verified configuration. Restart the local server after changing these values. The donation editor uses its current category, unit and item condition, sends only these categorical facts, and requires review before applying a description. The shared account limit is five requests per minute, with an eight-second provider timeout; quota, invalid output and provider failures preserve manual entry. Local API tests explicitly disable live Groq requests. Ordinary listing forms work without either variable.
- Maps use attributed OpenStreetMap tiles and retain a list/area fallback. No map tiles, API results, authenticated pages or private records are stored in the PWA cache.
- Application sign-in throttling is per worker, alongside provider limits. A real multi-instance service needs shared application throttling and an operational privacy/retention policy.
- Browser viewport and scanner lifecycle tests do not replace physical camera/device checks. Public HTTPS, live manual QA, a matching demo video and submission each require their own evidence; demo credentials remain private at the owner's request.

The original competition cutoff supplied with this repository is 31 December 2026, 6:00 PM Bangladesh time. Official notices remain authoritative. Release artifacts must identify the exact tested commit; do not alter the submitted build after the cutoff.

## Contributions and licenses

Naim and Jihad directed OpenAI Codex during the original implementation. The user subsequently authorized this session to complete both ownership areas. Codex assisted with code, review, tests and documentation. Original UI, icons and QR encoding remain in this repository; no other product's source was copied. Historical handoffs preserve prior contributors and actual results.

| Tool | Contribution | License/terms |
|---|---|---|
| OpenAI Codex and development skills | Implementation, review and testing; Ponytail, Ponytail Audit, Vercel React guidance and source-focused security guidance | Provider terms and installed skill licenses |
| Next.js, React, React DOM, Tailwind CSS | Routing, rendering and styling | MIT |
| TypeScript, Playwright | Types and browser verification | Apache-2.0 |
| Supabase SDK/SSR/CLI, Zod, Vitest, ESLint | Auth/database/Storage, validation and checks | MIT |
| Sharp / libvips | Bounded image re-encoding and metadata removal | Apache-2.0 / LGPL-2.1-or-later; bundled notices apply |
| Leaflet / OpenStreetMap | Optional interactive map and attributed tiles | BSD-2-Clause / OpenStreetMap terms and attribution |
| Groq, when configured | Bounded description-style choice from categorical facts | Provider terms |
| PostgreSQL / pgTAP | Persistent transactions and SQL assertions | PostgreSQL License |
| Cantarell / Noto Serif | Self-hosted body and display fonts, with notices in `public/fonts` | SIL Open Font License 1.1 |
| OpenAI image generation | Homepage community-handover image directed by Jihad; fictional illustrative scene | Provider terms |
| PxHere / OpenClipart via FreeSVG | Hosted resource reference images; individual sources credited above | CC0 1.0 |
| Cloudinary | Public delivery of the owner-authorized sample resource images | Provider terms; image copyrights/licenses remain as credited above |

Versions are pinned in `package.json` and `package-lock.json`. Earlier frontend assistance also used specialist agents, a local frontend-design skill and cached Prettier, as recorded in the historical handoffs. No additional agent was delegated work in this completion session.

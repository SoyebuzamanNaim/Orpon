# Orpon — Technical Architecture & Database Contract

## 1. Stack and topology
- Next.js App Router, TypeScript strict, Tailwind CSS, npm, Node LTS compatible with the pinned Next.js version. Choose current stable version at kickoff and pin the exact resolved dependencies/Node in .nvmrc/package engines; use npm ci afterward. Do not assume a version-specific middleware/proxy name: use installed-version documentation.
- Next.js Route Handlers under src/app/api/v1, same-origin JSON API; no separate Express server or duplicate auth. React Server Components for public/static rendering when useful, client components for interactive map/forms; all domain writes go through authorized server API.
- Supabase Auth with email/password and current @supabase/ssr cookie flow. Supabase Postgres (SQL migrations), user-scoped auth session, RLS plus server validation, private Storage uploads where needed. Use SQL RPC/database transaction for race-sensitive operations.
- Zod for request/response schemas and shared DTOs. Vitest for deterministic unit/server tests; database integration tests using isolated test DB; Playwright browser journeys.
- Leaflet with policy-compliant configurable tile service; use coarse public coordinate data, explicit attribution, list fallback. Do not bulk download tiles, offline cache tiles, or expose private pins. Use straight-line Haversine distance and label it as estimated distance; no claim of real traffic ETA. Food cutoff feasibility must use conservative explicit pickup/transport/distribution time and human verification; no unsafe reliance on straight-line distance.
- Groq optional, server-side only, model name configurable. AI generates editable description/category drafts from user-provided facts; cannot invent ingredients, allergens, safety, cutoff, timestamps, or approve a listing. No paid dependency.
- Installable PWA (manifest, icons, service worker with public shell/offline fallback). No caching private pages, auth/session data, map tiles, messages, stale claims, or mutation calls.
- Deploy via free-tier eligible Vercel personal account (Naim) + Supabase free project; isolated synthetic demo, no real food/beneficiaries. If free plan unavailable, get team approval for a verified free alternative; no silent paid signup. See release spec.

## 2. Folder ownership architecture
```text
src/
  app/
    api/v1/              # Naim
    (public)/            # Jihad
    (auth)/              # Jihad
    (portal)/            # Jihad
    docs/                # Jihad rendering only
    layout.tsx           # Jihad after P0
    globals.css          # Jihad after P0
    manifest.ts          # Jihad
  contracts/             # Naim: Zod schemas, shared DTOs, endpoint names
  server/                # Naim: auth, domain service, DB adapter, rules
  lib/client/            # Jihad: typed API client, hooks, fixtures (test only)
  components/            # Jihad
  features/              # Jihad: frontend module views
  content/               # Naim: public docs content for Jihad renderer
  proxy.ts or middleware.ts # Naim only, framework version dependent
supabase/migrations/     # Naim ONLY
scripts/                 # Naim ONLY
tests/backend/           # Naim
tests/db/                # Naim
tests/e2e/               # Jihad
tests/ui/                # Jihad
public/                  # Jihad after P0
```
No UI imports server-only modules; public DTOs never carry private addresses/verification docs. Auth helpers and API route handlers remain server-only. All shared root files/config/lockfiles owned by Naim.

## 3. Data model (logical; actual migration definitions Naim-owned)
IDs UUID, UTC timestamptz, positive quantity numeric fixed precision or integer by unit; state enums/check constraints. Every domain record has created_at and updated_at when mutable. Derive actor ID from validated session, never trust UI claim.

| Entity/table | Key fields / relationships / constraints |
|---|---|
| profiles | user_id FK auth.users, display_name, coarse area, locale=en, state |
| role_grants | user_id, role, state, reviewer, unique user/role; cannot self-escalate |
| organizations | id, type BUSINESS/NGO/COMMUNITY/SPONSOR, name, description, public area, verification state, capabilities |
| organization_memberships | org_id, user_id, membership role (owner/staff), state; unique pair |
| verification_requests | actor/org, type, state, reason, restricted evidence ref; no public documents |
| locations/pickup_points | public point/partner-managed point, coarse coordinate and approved exact public point if applicable, hours, access, allowed categories, approved status; private addresses restricted |
| food_donor_reviews | user/org, eligibility class, approval status, reviewer, approved policy version; demo-only approval labelled |
| listings | donor user/org, kind FOOD/ITEM, category, title, description, unit, offered quantity, status, coarse location, pickup point, window, deadline, images, type-specific cross-ref |
| food_batches | listing id, source type, ingredients/allergen disclosure, preparation/packaging timestamps, storage history, packaging, cutoff, policy version, review, synthetic flag, quarantine/recall state |
| food_checks | batch, stage REVIEW/PICKUP/HANDOVER, handler actor, time, recorded checks, result, rejection reasons; no guaranteed safety claim |
| item_details | listing_id, category/condition, optional details; validate prohibited types |
| needs | creator user/org, category/kind, unit, target qty, urgency, deadline, coarse area, status, assisted flag (pseudonymous/aggregate only) |
| capacity | org_id, category/unit, receive/transport limits and time window |
| partnerships | requester org, recipient org, purpose, responsibilities, state, agreed time; normalized pair, prevent duplicate active equivalent relation |
| partnership_events | relationship id, actor, event, reason, time (append-only) |
| campaigns | organizer org, title, purpose, deadline, visibility, state |
| campaign_targets | campaign, category/unit, target quantity; multiple compatible goals |
| campaign_participants | campaign, actor/org, invited/joined state, authorized contribution |
| contributions | target, donor, listing/allocation link, pledged quantity, confirmed quantity derived from handover; unique allocation contribution or explicit split with total constraint |
| claims | requester user/org, optional need/campaign, listing, requested quantity, state, decision_by, reason |
| allocations | claim/listing, quantity, status/custody, reserved_until, idempotency keys, version; unique approval for claim and ledger checks |
| delivery_tasks | allocation, self/volunteer method, volunteer, schedule, stage, failure disposition; assignment capacity/overlap guard |
| volunteer_availability | volunteer, from/to, area, capacity, equipment/training flag with reviewed authority |
| handover_tokens | allocation, stage, token hash, expiry, one-use, issuer/authorized redeemer, consumed_at; no private data in QR |
| handover_confirmations | allocation/stage, actor, time, accepted/rejected, safety check ref; distinct parties |
| incidents/recalls | batch or listing, reporter, state, reason, affected allocations, communication log, disposition |
| notifications | recipient, event type, ref, created/read_at, unique event-recipient key |
| conversations/messages | context type/id, participants from context, message body/sender/time; authorization and reports; sanitize text |
| reports | reporter, target ref, category, status, moderator decision |
| audit_events | immutable event, actor, entity, transition/reason, timestamp, safe metadata |
| impact_events | unique confirmed allocation/event, kind, quantity/unit, partner/campaign links, synthetic flag; no pledge counting |
| recurring_templates | owner, kind, schedule, active state, non-sensitive template; fresh draft per occurrence |
| sponsor_offers | sponsor org, type IN_KIND, category/unit/capacity, availability, target/campaign, status; no amount of money |
| waste_records | business org, local date, category, unit, produced, surplus, recovered, discarded; validate unit and basis |

Index filter/ownership fields, expiry and allocation statuses, context IDs, notification recipient, campaign contribution links. Avoid arbitrary generic mass updates: explicit typed commands and authorization.

## 4. Transaction/custody invariants
- Claim approval must check current listing eligibility, cutoff, status, quantity, need/capacity and existing claim under one transaction (lock listing row or atomic update with guard); insert allocation, reduce available, audit/notification atomically. Idempotent retries.
- Reservation expiry uses server time at all reads/writes, regardless of scheduler. Expire/release lazy or protected scheduled maintenance; never release picked-up or recalled stock.
- Listing offered quantity equals mutually exclusive available + reserved + in custody + delivered + quarantined-undelivered + withdrawn/expired/rejected buckets. Store or derive from transaction-safe ledger; never mix units, count a delivered allocation twice, or claim an expired unit.
- Handover token random, short-lived, hashed at rest, scoped to entity+stage+actor. PIN fallback, rate limit attempts; no offline success. Confirm distinct donor/handler/recipient identities and actual authorization; no admin universal fake-completion.
- Recall locks affected batch and allocations, suppresses availability, sends real in-app alerts, records affected recipients/custodians and chain of custody; cannot silently reopen.
- Campaign progress separates pledge, reservation, in-custody and confirmed delivery. A real confirmed contribution has one clear allocation link; campaign close does not fabricate completion.
- Manual matching approval cannot bypass safety, privacy, unit, time, capacity, quantity or authorization hard gates. Fairness configuration transparent and non-discriminatory.

## 5. Auth & data security
RLS enabled on every exposed table; deny by default, least privilege, scoped membership and ownership policies; public-safe views or API projections. User-scoped connection for normal requests. Revoke direct public/anon table mutation privileges for protected transition tables; approved RPC checks auth.uid(), actor roles, membership and state internally, restricted execute grant, fixed search_path if security definer is strictly required. Never trust auth user-editable metadata for roles. Admin approval is a server policy, not service-role shortcut. Service-role key is server-only for authorized seed/maintenance, not everyday browser or normal API writes; no NEXT_PUBLIC_ prefix. Verify session with supported Supabase server method; no unverified JWT decode authorization.

Validate payloads and bounds using Zod; POST JSON same-origin with CSRF/origin defense where applicable; secure cookies; rate-limit sensitive auth/QR/AI/message/report operations. Private Storage bucket, authorized upload path/use, bounded file types/sizes; synthetic fixtures only. No public private docs, exact home addresses, private messages or personal identities, no secret/PII logs. Public projection uses approximate location. Real-world prepared-food features default disabled until approved food policy is validated. A clearly labeled DEMO_MODE allows synthetic walkthrough only, never accepts real personal data.

## 6. Environment and migrations
Naim creates .env.example (placeholder only):
NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SERVICE_ROLE_KEY (seed/authorized maintenance only), APP_URL, ORPON_DEMO_MODE (true for isolated synthetic deployment), ORPON_REAL_PREPARED_FOOD_ENABLED (false), GROQ_API_KEY/GROQ_MODEL optional server-only, NEXT_PUBLIC_MAP_TILE_URL/attribution if needed.

Use supported key names for selected SDK and document exact alternatives. No credentials in commits, shared chat, fixture files, screenshots or public docs. Demo login passwords must be throwaway demo accounts only and isolated from production services. No public secret keys.

Local: each developer uses separate checkout and own disposable local Supabase if Docker works. Alternative: Naim owns one explicit shared integration Supabase project, or separate disposable hosted dev project if free quota and access permit. Jihad may use authorized staging demo identities for integration only; no DDL, shared reset or service-role key. Never run destructive reset against remote. Naim alone applies ordered additive migration files after review and backup appropriate to demo. Do not edit applied migrations; add new forward migration. Test from blank and after prior migrations; record exact migration revision. CI/local tests use isolated DB; if DB unavailable label skipped and do not claim readiness.

## 7. Mock and demo rules
Local UI fixture mode may be explicit development/test-only and must display fixture banner; use same frozen contract and canned error states. Production build refuses fixture mode or does not include fixture mutation bypass. Public competition deployment uses real persisted API and seeded synthetic data, with visible demo labels and no real dispatch. No fake green health, no random metrics, no replacing failed API with mock. Do not use actual beneficiaries or real partner identities without authorization; demo partners should be fictional.

## 8. Official reference links (verify installed versions)
- Next.js: https://nextjs.org/docs/app/getting-started/installation
- Supabase SSR: https://supabase.com/docs/guides/auth/server-side
- Supabase RLS: https://supabase.com/docs/guides/database/postgres/row-level-security
- Pricing/quota: https://supabase.com/pricing
- Vercel Git: https://vercel.com/docs/git
- Vercel plans: https://vercel.com/docs/plans
- OSM tile policy: https://operations.osmfoundation.org/policies/tiles/
- Groq limits: https://console.groq.com/docs/rate-limits

# Jihad — pending shared change requests

Naim owns contracts, lockfile, database migrations and shared config. Requests below await owner review.

## P1 profile read support

- Jihad requests a compatible profile read operation or a future session revision containing the saved profile area. Current contract revision `1.0.0-p1`, candidate SHA `a0ec5384282f09f5b22dbfe47d345a7ede385eab`.
- `GET /me` returns `SessionDTO`, which lacks area. `PATCH /me/profile` returns the profile after an update. The P1 UI therefore prefills the display name, lets the user enter an area update and preserves the existing area when the input is empty. The returned area appears after a successful save.
- A reviewed profile read schema would let a fresh browser load display the saved area without a write. Naim owns the API/schema/test changes and a new freeze if approved. No dependency, migration, safety or cost change is requested.
- Owner approval and new freeze are pending. Jihad implemented against the current frozen contract.

## P1 public documentation refresh

- Jihad requests Naim update `src/content/public-docs.ts` and the root README after reviewing the frontend handoff.
- The current adapter still says the docs renderer and browser tests await Jihad. The renderer deliberately consumes that source as supplied. Update phase status, limitations, actual test evidence and AI disclosure with OpenAI Codex frontend assistance, specialist agents and the local frontend-design skill. Existing cached Prettier formatted Jihad's source/tests. UI styling uses system fonts and original components, with no external assets or added dependencies.
- Hosted demo credentials still require separately verified hosted accounts. Local disposable browser evidence does not establish a public deployment.
- This is a content-only request. Owner approval is pending and the API contract remains revision `1.0.0-p1`.

## P1 seed namespace collision

- Jihad found that `npm run test:api` cannot seed its fixed `p1` namespace after another supported namespace has seeded the same disposable database. The `jihad-p1` browser seed succeeded first. The standard HTTP runner then failed at `orpon_seed_demo` while applying grants.
- `20261230212000_demo_seed.sql` assigns fixed organization UUIDs to the seeded business and NGO personas and rejects a different creator. Namespace-specific Auth accounts therefore collide with the existing organizations. No schema, scripts or seed implementation was changed by Jihad.
- Naim should decide whether to support multiple namespaces with distinct organizations or document a single canonical seed namespace per disposable database and let test runners reuse its manifest. Preserve ownership checks and avoid resetting shared data.
- The browser suite passed using the original Jihad manifest. The existing HTTP tests can consume that same manifest against the already running local app. Owner approval and any backend fix remain pending.

## Resolution update from merged P1 integration

The namespace collision above was subsequently fixed by Naim's forward migration and integrated at `1399d0a`; the P1 gate is READY on main with CI evidence. This preserves the original reproduction while recording that it is no longer an open P1 blocker.

## P2 task action projection and token issuer mismatch

Read against merged `20261230220000_rescue.sql`. `task_dto` advertises receipt-token actions that differ from `handoverToken` authorization. In self-pickup, the requester/assignee may be offered an issue action although the issuer must be a distinct donor. The valid donor's receipt issue action is omitted. After volunteer delivery, the valid issuer is likewise not consistently represented. The DTO also advertises MARK_DELIVERED in self-pickup although that command rejects the method.

Jihad uses actual token redemption instead of direct CONFIRM_PICKUP/CONFIRM_RECEIPT task commands, hides impossible method transitions and retains explicitly server-checked PIN issue/redeem requests so omitted action labels do not make a valid handover unreachable. Naim should align eligibleActions with the exact stage/method/actor predicates and add contract/API assertions. This is not a request to relax distinct-party, expiry, recall or replay rules.

## P2 edit projections, images and review discovery

- `DonationSchema` omits organizationId and pickupPointId even though replacement edits require both. `NeedSchema` omits organization/assisted/authority settings required for safe replacement. The frontend verifies owned records and explicitly reconfirms those fields; an owner-scoped edit projection would avoid unnecessary re-entry.
- No photo upload/create field is frozen. The UI does not invent an upload route or claim photo acceptance. Please provide the scoped upload/read contract if images are to ship.
- No pending-food reviewer queue exists. A trained reviewer can use a known listing reference, but public discovery filters to published resources and myDonations is owner-scoped. Please add a scoped review queue before claiming a complete reviewer inbox.

## P3 scoped projections

P3 frontend now consumes the frozen contract and actual pushed SQL behavior. Public campaign lists omit private drafts, so the workspace includes an explicit authorized draft-reference lookup. Contribution reads are only attempted for signed-in users, and the server still enforces participant/contributor scope. Additive draft listing, participant roster, owned-contribution and eligible-action projections would improve discovery without exposing private fields. No unapproved projection or participant identity was invented by Jihad.

## P5 exact contract and remaining read capabilities

The user authorized remaining frontend work ahead of gates. P3 and P4 proposals were replaced as Naim froze their schemas. P5 frontend-local assumptions, documented paths, fields and fail-closed behavior are in `src/features/community/CONTRACT_ASSUMPTIONS.md`; Naim should publish matching executable schemas or identify the required adapter changes. There is still no contracted reliability-history read, so the UI does not fabricate a reliability score.

## Local browser integration runner opt-in

`scripts/test-api-local.mjs` supplies ORPON_LOCAL_API_TESTS=true to its HTTP test child but does not forward it to the optional browser child. The new real rescue suite requires that explicit local opt-in, a matching local NEXT_PUBLIC_SUPABASE_URL and an existing synthetic manifest; otherwise it skips before mutating anything. Naim should forward the local opt-in only after the runner has confirmed its disposable environment. Current workspace .env is hosted and was preserved; the previous local stack was unavailable, so no real rescue/hosted test pass is claimed.

## Public content and release evidence refresh

After reviewing this frontend branch, refresh the Naim-owned README/publicDocs phase coverage, actual test outcomes, unintegrated features and disclosures. New work includes original numeric QR encoding/icons, native optional camera scanning, public-only offline caching and three specialist agents under lead review. No project dependencies were added. Deployment, hosted migrations, final live QA, actual video and submission remain unclaimed until executed against the integrated exact SHA.

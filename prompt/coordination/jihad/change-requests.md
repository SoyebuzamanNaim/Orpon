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

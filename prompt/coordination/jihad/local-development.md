# Persistent local Docker development

The user chose local Docker development because the configured hosted Supabase belongs to a friend and dashboard access is unavailable. Hosted work is paused. No hosted migration, account update, data deletion or reset was performed. The original `.env` is preserved byte-for-byte.

## Working application

- Normal app: `http://localhost:3000/`.
- Docker Supabase API: `http://127.0.0.1:54321`; database: `127.0.0.1:54322`.
- The persistent Docker project is `Orpon`, using the repository's existing config and migrations through `20261231113000_live_reliability.sql`.
- A private, ignored `.env.local` overrides the friend's `.env`. Every database/auth connection in the local override points at this project's loopback stack. `APP_URL` matches localhost:3000. Normal API operations continue to use the public key and user session.
- Real prepared-food mode and UI fixture mode remain false. Demo mode is true. Automatic seeding stays disabled. Optional remote AI/Cloudinary settings are blank in the local override, so the app does not use the friend's optional provider credentials; manual listing creation remains available.

Restart from the repository root:

```sh
npm run db:start
npx supabase migration up
npm run dev
```

These start the retained local stack and apply only pending local forward migrations; they do not reset records. Use `http://localhost:3000` exactly. `127.0.0.1` is a different origin. If intentionally running a production preview on another port, set the matching origin for that process, for example:

```sh
APP_URL=http://localhost:3100 npm run start -- --port 3100
```

The development database is persistent. Stop it with `npm run db:stop`; this retains its data. Do not use reset commands on this development database. Regenerating or sharing `.env.local` is a separate private local setup task; do not commit its keys.

## Local accounts and a real demonstration

Ten fictional local users were created in namespace `local-dev`: businessA, businessB, NGO, individual donor, individual receiver, volunteer, admin, sponsor, community and qualified handler. All ten were verified with independent real browser login/logout against the normal app.

The private, ignored account guide is [supabase/.temp/local-demo-accounts.md](../../../supabase/.temp/local-demo-accounts.md). Its source manifest is `supabase/.temp/demo-accounts-6a24ed9dda92.json`. These are throwaway local accounts only; do not commit or publish the guide or passwords. An ordinary registration uses a fictional `.test` email and initially creates an individual role. The registration field now explains this rule; other roles still require approval.

A new, non-destructive workflow was also exercised on the actual development database using its ordinary demo accounts:

- Business and NGO independently accepted a partnership and joined a campaign.
- An individual donor published six fictional reusable books.
- The NGO posted a two-book need, requested two books, and the donor separately approved them.
- Separate authorized pickup and receipt PIN confirmations completed the two-book allocation.
- The need and campaign recorded two confirmed units; four books remain available on the public offer. The campaign was closed as completed by its organizer.
- A participant-only partnership conversation was sent and read by the other participant.

These are actual persisted synthetic state transitions, not UI response overrides or real-world deliveries. The private record references are in `supabase/.temp/local-workflow-demo.json`. No existing records were deleted, reset, or relabeled. Pickup windows still expire normally; elapsed synthetic offers must not stay claimable forever.

## Verification isolation

The normal development database and accounts are not the destructive-test target. The final separate fresh Docker project `OrponLocalFinal` at `/tmp/orpon-local-final-check` uses API 55421 and DB 55422. It links the tested migrations/source and has its own private test manifest. SQL tests ran before seeding because several require an empty initial directory. The existing local-only HTTP/browser runner supplies the isolated keys and starts its own production server on port 3100.

The earlier `OrponFullAudit` and `OrponLocalVerify` temporary stacks were stopped with data retained. An initial full verification run was terminated externally with exit 143 after its HTTP suites and the first 72 browser checks; no application assertion had failed. The final run is managed independently of the tool session lifetime and writes a completion result. Unrelated Docker projects were not touched. Local environment and account files remain ignored; `AGENTS.md` generated guidance and the user's skills backup remain unchanged.

## Final verification evidence

Tested source commit: `a48bc049b651f4c72b61d95ef60fc0e9c8ef1e14` (registration guidance); the local-only environment values are private and ignored. The full production build used the local override and generated all 93 static pages successfully.

- Lint, typecheck and diff checks: passed.
- Backend/unit tests: 94 passed; frontend transport/service-worker unit tests: 23 passed (117 total).
- Final fresh Docker SQL run: **264 assertions in 20 files passed**.
- Real HTTP integration: **37 passed**, zero failures/skips, with the seed repeated successfully.
- Full production browser run: **103 passed in 1.4 minutes, zero skips**. All six formerly skipped real database journeys executed, alongside authorization, safety/recall, custody, QR/PIN, Storage, messaging, campaigns, sponsor, team, template, reporting, responsive and offline/privacy checks.
- Normal localhost:3000 development app: nine connected service/origin/auth checks plus the real ten-persona independent login/logout journey passed (10 checks). The additional development demonstration completed through real ordinary-account API calls and was manually reviewed in the browser: four units available, two independently confirmed, completed campaign and participant messaging.
- The successful final runner was detached from the tool session lifetime and recorded exit code 0. Its status and private logs are at `/tmp/orpon-local-final-status.json`, `/tmp/orpon-local-final-sql.log` and `/tmp/orpon-local-final-tests.log`.
- The original `.env` fingerprint was checked after setup and remained unchanged. `.env.local`, local credentials and manifests are ignored and excluded from commits. No hosted operation or destructive development reset occurred.

The final verification Docker stack is stopped after completion with its data retained. The primary `Orpon` Docker stack and normal localhost:3000 app remain available. Physical-device/camera validation and a configured optional AI provider are outside these automated checks; manual listing creation and PIN fallback work without those capabilities. This local setup does not claim that the friend's hosted project or P6 deployment is ready.

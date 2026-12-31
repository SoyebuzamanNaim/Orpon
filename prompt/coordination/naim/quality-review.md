# Unified codebase quality review

The user requested a further codebase-wide quality pass after both developers' implementation was integrated. Base: `d762f945bd4e93cab5ae1d4ac0df21d0f918b32d`. This review covers the combined application, without the retired path split. Expected load remains a persisted synthetic demonstration; real food dispatch and unrestricted multi-instance production operation are not enabled.

## Review scope

Reviewed application boundaries and shared callers: cookie authentication/session refresh and expiry, JSON/CSV/photo transports and retry semantics, role/organization scoping, listing and need editing, discovery/maps, inventory and independent custody transitions, partnerships/campaigns, conversations, notifications, volunteer scheduling, reusable templates, photos, reporting, runtime configuration and service-worker caching. Read the ordered migration definitions and forward overrides for the affected paths, alongside existing SQL, HTTP, UI and real cross-role browser coverage. Existing exact-phase acceptance is mapped in `acceptance.md`.

Used Ponytail/Ponytail Audit guidance for concrete defects and minimal fixes, Vercel React guidance for component state, and focused defensive source review guidance. The user's request to fix issues supersedes the audit skill's report-only default. No sub-agent, dependency or new service was added. No hosted service was probed or modified by this review.

## Confirmed fixes

1. **Editor retained another template's data.** Changing only the query from one template to an inaccessible template left the old form usable; removing the template query kept its old locked fields. The editor's loading state is now scoped to listing/template/recurrence identifiers. Both browser reproductions failed before the fix and pass afterward.
2. **Third-photo retry was disabled.** An interrupted final upload reserved the third slot; refreshing the record then disabled the same file's retry button. Retrying that existing reservation is now allowed while the three-photo limit still prevents new uploads. The browser regression failed before the fix and passes afterward with the identical idempotency key.
3. **Late errors invalidated a newer browser login.** A request sent before a successful login could deliver a delayed 401 and clear the new UI session. A session revision now guards expiry across JSON, CSV and photo requests. Account changes also isolate pending mutation keys, so an old definitive failure cannot retire a new account's uncertain retry. The delayed JSON reproduction failed before the fix; all three transports and retry isolation have unit regressions. Automatic expired reads also suppress cookie deletion, so their delayed Set-Cookie headers cannot erase the new login. Explicit logout still clears the session. Public endpoints with an expired cookie use an anonymous client, so preserving browser cookies does not lock a guest out of public listings and directories. Unit and real HTTP regressions cover both sides; successful concurrent token-refresh races are outside this specific reproduction.
4. **SQL accepted unreadable reusable templates.** Required JSON keys can contain null. The direct authenticated RPC could save a template with null kind/category or unit and later break strict response parsing. Forward validation rejects these values in reusable and recurring templates. Seven SQL assertions cover valid input, rejection and the unchanged saved collection. Previously applied migrations are preserved.

5. **Workspace sample was labeled as recent.** The shared collection endpoints paginate by stable UUID, so the first three records are not guaranteed to be the newest. The overview now accurately labels them as a sample and links to the full section; no misleading recency claim remains.

6. **Reliability history missed elapsed reservations.** Listing/claim availability uses server time, but the public cancellation aggregate counted only stored EXPIRED rows. A reservation could therefore be expired in the UI yet absent from the aggregate until another operation cleaned it. The authorized projection now counts elapsed uncollected reservations directly; SQL regressions also verify that the read does not mutate custody state.

## Verification

- Baseline reproductions: three browser tests and one delayed-session unit test failed on the integrated base for the expected reasons.
- After fixes: the three focused browser regressions and all request-transport unit checks pass locally. Final production build and full-suite evidence are recorded below.
- Final tested implementation: `21308067b281af9563f5965d51eef3f47bca9b33`, fast-forwarded to `origin/main` after [CI 52874998091](https://github.com/SoyebuzamanNaim/Orpon/actions/runs/52874998091) completed successfully.
- Final CI: clean install, lint, typecheck, **94 unit tests**, production build, **264 SQL assertions on each incremental and blank migration path**, repeated synthetic seeds, **37 real HTTP tests** and **73 browser tests**, with no integration skips or failures.
- Production and development dependency advisory audits both reported zero advisories. The configured private credential comparison and credential-pattern scan found zero matches in tracked files. No new dependency was added.
- The gate/checklist documentation commit follows the tested implementation and changes no executable application, migration or test files.

## Limits

This is a source-led quality pass with risk-focused depth and repository-wide automated acceptance, not a proof that every line or operational edge case is defect-free. Local Docker remains inaccessible, so database and persisted browser evidence comes from disposable CI. Hosted migrations/HTTPS, public demo credentials, physical devices/cameras, live optional AI, video and competition submission were not exercised. Public RELEASE_READY remains pending its existing external checklist.

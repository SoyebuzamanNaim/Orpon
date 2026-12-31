# Interactive live QA — 31 December 2026

Environment: https://orpon-mocha.vercel.app, approximately 16:15–16:41 UTC+06. Initial tests used account switching in the Codex in-app browser; the later message-refresh check used separate Codex in-app and Brave browser profiles. Records and messages created for this check are synthetic. No passwords or PINs are recorded here.

Follow-up: the repository contains the photo/delete forward migration `20261231170000_photo_and_delete_access.sql` at `63684c5`. CI 52960775459 quick-checks and both database migration test paths passed, but the browser suite failed on a scheduled-status locator and a photo upload request timeout. Hosted application of that migration has not been established by this check. The individual Batch 1/Batch 2 evidence is not recorded in the available QA notes and is not marked as passed here.

## Findings and fixes

- [x] Pickup point selection: donor `/portal/donations/new` offered a native suggestion whose value is an opaque UUID. Selecting a named location was difficult to discover. Added a named selection control while retaining the reference fallback. Local mocked browser regression passes; not deployed.
- [x] Scheduled status: donor task `b8d303c4-608d-4c17-9ee3-3e0393b75d59` showed Scheduled while its handover screen showed Assigned. Both now display Scheduled locally. Mocked browser regression passes; not deployed.
- [x] Workspace status: at approximately 16:44 UTC+06 the NGO workspace in Brave showed task `2581d7b4-7e87-4ced-9bda-7801a3b0f53e` as Assigned while its task page showed Scheduled. The local workspace now uses the same scheduled label when a schedule exists. Not yet deployed.
- [x] Stale claim confirmation: at approximately 16:43 UTC+06 in Brave, receiver `/donations/2ffe6401-bc06-4e2c-a053-46fbea80bd42` still said “Current state: Requested” after the donor approved claim `4b696f2f-c8eb-4ce5-908e-ab1a5150425f` and availability refreshed to four available, two reserved. The local copy now identifies this as the submission status and directs the receiver to the claim for its current state. Not yet deployed.
- [ ] Volunteer matching area: volunteer task `fb522a97-08c3-411f-888f-11fae623bff0` displayed pickup area Lakeside, but an otherwise matching Lakeside availability slot failed with “The eligibility requirements are not met.” Server matches listing area Dhanmondi. A Dhanmondi slot allowed acceptance. Added the coarse listing service area to task responses with a forward migration and to the task UI; local mocked browser regression passes. Database migration and integrated result remain unverified because local PostgreSQL is unavailable. This is not a verified live fix. Deploy compatible application support before applying the migration because the currently deployed strict response schema rejects additional fields.

## Observed journeys

- [x] Donor created and published six synthetic books (`2c9d4eee-1080-475a-b1ad-bc1e2b948504`), with a future collection window. NGO requested three (`5801832e-8e09-420d-9f67-984fb2668eb3`); its state was Requested, allocated zero. Donor approved two; listing displayed available four, reserved two, confirmed zero.
- [x] Donor scheduled self-pickup for 2 January 2027 10:00–10:20 local. PIN issuance before the collection window was rejected with a timing explanation.
- [ ] Complete pickup, independent receipt, replay and final inventory after the collection window opens.
- [ ] A second synthetic six-book listing (`2ffe6401-bc06-4e2c-a053-46fbea80bd42`) was created with pickup starting 31 December 2026 at 16:50 local; separate donor and NGO browser profiles reproduced three requested, two approved, four available and two reserved. Task `2581d7b4-7e87-4ced-9bda-7801a3b0f53e` is scheduled for 16:50–17:10. Pickup and receipt remain to be tested after opening.
- [x] Donor sent a synthetic claim message; NGO saw it and sent a reply, which the donor later saw. An unrelated volunteer could not open the claim or its conversation. With the donor and NGO in separate browser profiles, a new donor message appeared in the selected NGO conversation automatically within the observed polling window.
- [x] Community account requested volunteer assistance for one book (`25fd572e-ddf2-431d-a4d0-1aad1c85df10`); donor approved and scheduled it; volunteer accepted after matching the donation service area.
- [x] Volunteer conflict: a second synthetic volunteer request (`efc36e42-5a8c-428c-a925-7d4ada83b51f`) was approved and scheduled for the same 2 January 10:00–10:20 window as the already accepted task. On `/portal/tasks/c3c7bfc9-a92d-45b1-abc0-47969577ad2e`, the volunteer's acceptance was rejected with a conflict response and the task remained unassigned.
- [ ] Volunteer pickup, delivery, receipt and post-pickup failure remain untested.
- [x] Business A sent a synthetic partnership request to Business B; outgoing state was Requested. Business B acceptance and history are untested.
- [x] Business A created and published campaign `c45b5f16-8602-4ad0-be36-21dedd939897`, invited its accepted NGO partner, and pledged three books (`e25b813a-08dc-43d7-bf82-eaf6b267f285`). Confirmed remained zero. NGO joined; two organizations displayed Joined.
- [ ] Confirmed campaign delivery and its counter increase remain untested.
- [x] Admin rejected synthetic volunteer role request `9e8ada7f` at approximately 16:48 UTC+06; the applicant's separate session showed the rejected state and the same decision reason.
- [ ] A new role approval, separate food-review permission and synthetic recall remain untested. Earlier approval reasons were visible.
- [x] The volunteer account could not open `/portal/admin`; its `/api/v1/me` response listed no `FOOD_REVIEW` capability. The seeded admin account did list `FOOD_REVIEW`, so its observed permissions do not establish what an admin without a separate grant would receive. Trained-handler eligibility itself was not exercised.

Validation: lint and typecheck passed; two targeted mocked Playwright regressions passed. Local `npm run test:db` could not connect to `127.0.0.1:54322`. No hosted DDL or deployment was performed. Existing unrelated worktree changes were preserved.

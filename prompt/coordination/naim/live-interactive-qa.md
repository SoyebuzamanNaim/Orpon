# Interactive live QA — 31 December 2026

Environment: https://orpon-mocha.vercel.app, approximately 16:15–16:41 UTC+06. Initial tests used account switching in the Codex in-app browser; the later message-refresh check used separate Codex in-app and Brave browser profiles. Records and messages created for this check are synthetic. No passwords or PINs are recorded here.

## Findings and fixes

- [x] Pickup point selection: donor `/portal/donations/new` offered a native suggestion whose value is an opaque UUID. Selecting a named location was difficult to discover. Added a named selection control while retaining the reference fallback. Local mocked browser regression passes; not deployed.
- [x] Scheduled status: donor task `b8d303c4-608d-4c17-9ee3-3e0393b75d59` showed Scheduled while its handover screen showed Assigned. Both now display Scheduled locally. Mocked browser regression passes; not deployed.
- [ ] Volunteer matching area: volunteer task `fb522a97-08c3-411f-888f-11fae623bff0` displayed pickup area Lakeside, but an otherwise matching Lakeside availability slot failed with “The eligibility requirements are not met.” Server matches listing area Dhanmondi. A Dhanmondi slot allowed acceptance. Added the coarse listing service area to task responses with a forward migration and to the task UI; local mocked browser regression passes. Database migration and integrated result remain unverified because local PostgreSQL is unavailable. This is not a verified live fix. Deploy compatible application support before applying the migration because the currently deployed strict response schema rejects additional fields.

## Observed journeys

- [x] Donor created and published six synthetic books (`2c9d4eee-1080-475a-b1ad-bc1e2b948504`), with a future collection window. NGO requested three (`5801832e-8e09-420d-9f67-984fb2668eb3`); its state was Requested, allocated zero. Donor approved two; listing displayed available four, reserved two, confirmed zero.
- [x] Donor scheduled self-pickup for 2 January 2027 10:00–10:20 local. PIN issuance before the collection window was rejected with a timing explanation.
- [ ] Complete pickup, independent receipt, replay and final inventory after the collection window opens.
- [x] Donor sent a synthetic claim message; NGO saw it and sent a reply, which the donor later saw. An unrelated volunteer could not open the claim or its conversation. With the donor and NGO in separate browser profiles, a new donor message appeared in the selected NGO conversation automatically within the observed polling window.
- [x] Community account requested volunteer assistance for one book (`25fd572e-ddf2-431d-a4d0-1aad1c85df10`); donor approved and scheduled it; volunteer accepted after matching the donation service area.
- [ ] Volunteer pickup, delivery, receipt, conflicting acceptance and post-pickup failure remain untested.
- [x] Business A sent a synthetic partnership request to Business B; outgoing state was Requested. Business B acceptance and history are untested.
- [x] Business A created and published campaign `c45b5f16-8602-4ad0-be36-21dedd939897`, invited its accepted NGO partner, and pledged three books (`e25b813a-08dc-43d7-bf82-eaf6b267f285`). Confirmed remained zero. NGO joined; two organizations displayed Joined.
- [ ] Confirmed campaign delivery and its counter increase remain untested.
- [ ] Admin approval/rejection, separate food-review permission and synthetic recall remain untested. Admin queue was empty for pending requests; earlier approval reasons were visible.

Validation: lint and typecheck passed; two targeted mocked Playwright regressions passed. Local `npm run test:db` could not connect to `127.0.0.1:54322`. No hosted DDL or deployment was performed. Existing unrelated worktree changes were preserved.

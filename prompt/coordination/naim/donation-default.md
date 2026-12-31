# Donation ownership default follow-up

The live form was checked with a synthetic business account with an active organization: a new donation defaulted to Active organization. New donations now default to Myself, while existing draft and template ownership remains unchanged and organization selection remains available.

Local validation: lint and typecheck passed; `PLAYWRIGHT_BASE_URL=http://127.0.0.1:3100 npx playwright test tests/e2e/qa-branch.spec.ts` passed all four tests, including the active-membership default and explicit organization selection. The browser regression uses isolated API responses and does not establish a deployed fix. Existing worktree changes were preserved.

Hosted migration history was checked read-only: all 29 versions through `20261231170000_photo_and_delete_access.sql` match the local migration sequence. An authenticated synthetic template and private draft confirmed that both the saved-draft view and destination listing contain photo controls while navigation is pending; the real browser journey now waits for the listing heading before choosing a photo. The synthetic template and draft remain in the hosted demo; neither was published.

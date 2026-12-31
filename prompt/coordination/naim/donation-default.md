# Donation ownership default follow-up

The live form was checked with a synthetic business account with an active organization: a new donation defaulted to Active organization. New donations now default to Myself, while existing draft and template ownership remains unchanged and organization selection remains available.

Local validation: lint and typecheck passed; `PLAYWRIGHT_BASE_URL=http://127.0.0.1:3100 npx playwright test tests/e2e/qa-branch.spec.ts` passed all four tests, including the active-membership default and explicit organization selection. The browser regression uses isolated API responses and does not establish a deployed fix. Existing worktree changes were preserved.

# Review of fix/qa-ux-and-error-handling

What this change does: Branch `9999ccf` adds pickup and sponsor suggestions, clearer form errors, shareable Explore filters and page titles. It also keeps task/PIN errors visible while refreshing server state.

Reviewed against `ab5f981`, including the changed components, shared form/resource hooks, strict API contracts, server policy and existing browser callers. Assumed load: the synthetic multi-role demo, with bounded discovery pages as specified. No production-scale throughput claim is made. The branch changes neither database authority nor food eligibility.

## Must fix — resolved in the integration candidate

1. **Loaded pickup choices can erase an entered reference** (`src/features/rescue/listings/editor.tsx`).
   - **What this is:** The form first renders a text input, then replaces it with a select after its asynchronous request finishes.
   - **Problem:** An entered pickup reference is lost when that control is replaced. A saved/reference-only point beyond the first 100 results also cannot be selected. Sponsor recipient/campaign selects similarly restrict entry to their first 50 suggestions.
   - **Fix:** Keep stable native inputs with named datalist suggestions. Preserve typed/saved references and let the server verify them, including references outside the suggested page. Keep bounded requests and explain their limits. Reuse the shared Inputs component for sponsor suggestions, rather than adding a second form system.
   - **If skipped:** A donor can be pointed at a different collection location or be unable to use the intended reference. Some valid recipients/campaigns cannot be entered.

2. **Searching closes the expanded mobile filters** (`src/features/rescue/listings/discovery.tsx`).
   - **What this is:** URL synchronization changes the search parameters, which are also the keyed discovery component's identity.
   - **Problem:** The component remounts after Search and resets its local expanded-panel state. The existing mobile test reproduced this: the expected Hide filters control disappeared.
   - **Fix:** Keep the panel's UI state in the stable parent while the keyed results/form child follows the URL. The existing test checks that filtering preserves the resource type and the expanded controls can still be closed.
   - **If skipped:** Searching unexpectedly hides the controls the user is editing, and the established mobile journey breaks.

## Should fix — resolved in the integration candidate

3. **Closed campaigns are offered as valid sponsor choices** (`src/features/community/business.tsx`).
   - **What this is:** The new suggestions use the public campaign list, which includes historical campaigns.
   - **Problem:** That list contains CLOSED/COMPLETED/EXPIRED entries while sponsor linking requires ACTIVE participation. Choosing a displayed closed campaign leads to a rejected offer.
   - **Fix:** Suggest only ACTIVE campaigns. Keep a reference-entry path, and retain the server's participant/status checks for every submission.
   - **If skipped:** Users follow a suggested choice and receive an avoidable eligibility error.

4. **Changed form/error behavior needs connected regression coverage** (`tests/e2e/rescue-real.spec.ts`, `enhancements-real.spec.ts`, `rescue-listings.spec.ts`, `rescue-operations.spec.ts`).
   - **What this is:** The branch changes labels, reference control types, permission wording and error reconciliation, but adds no tests.
   - **Problem:** Existing real rescue/enhancement tests still look for the old labels. The asynchronous picker and retained PIN error have no direct regression checks.
   - **Fix:** Update the affected callers and add checks for delayed suggestions, references beyond the suggestion page, closed campaign exclusion, URL persistence/clear, and PIN expiry feedback surviving revalidation. Keep actual authorization and negative assertions.
   - **If skipped:** Existing integration journeys fail before exercising the new UI, and the picker/state regression can return unnoticed.

No further blocking source finding was established in the contextual errors, local page metadata or URL serialization. Source review includes every changed branch file. This does not establish a manual visual review: the interactive browser host was unavailable. Automated browser coverage and final integration results are recorded in [spec-review.md](spec-review.md).

The merge preserves `9999ccf` as a parent via `aeaa2bc`; follow-up fixes are separate commits. The first combined CI run exposed an independent test-harness issue: the extra ten-persona verification accumulated against the same 30-per-minute sign-in window as other journeys. The harness now restarts between those test groups, like its existing HTTP-suite isolation. Production rate limits were not changed.

Verdict: Ship. Final integrated CI 52920529475 passed, and the reviewed branch is merged into `main` with the follow-up fixes.

Not checked: interactive manual/physical-device QA, public HTTPS deployment and real operational food safety.

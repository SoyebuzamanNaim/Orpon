# Requirement acceptance evidence

The original product specification remains the scope authority. These checks exercise persisted synthetic workflows. Public-hosted release acceptance is separate.

| Acceptance | Automated evidence |
|---|---|
| T01 — auth/IDOR | `tests/backend/foundation-api.integration.mjs`, `tests/db/003_retries_and_suspension.test.sql`, `tests/db/016_explicit_authorization.test.sql` |
| T02 — restricted household food | `tests/backend/policy.test.ts`, `tests/backend/food-api.integration.mjs`, `tests/db/006_rescue.test.sql` |
| T03 — invalid food/source/history | `tests/backend/rescue-contracts.test.ts`, `tests/backend/rescue-api.integration.mjs`, `tests/backend/food-api.integration.mjs` |
| T04 — expiry/recall without cleanup | `tests/db/006_rescue.test.sql`, `tests/backend/rescue-api.integration.mjs`, `tests/db/018_expired_availability.test.sql` |
| T05 — simultaneous finite stock | Concurrent HTTP approvals in `tests/backend/rescue-api.integration.mjs`; locked inventory transitions in rescue SQL |
| T06 — partial fulfillment | `tests/e2e/rescue-real.spec.ts`, `tests/e2e/community-real.spec.ts`, `tests/backend/partnership-api.integration.mjs` |
| T07 — unauthorized override | Foundation/rescue SQL and HTTP negative checks; unqualified food handlers and independent reviewer checks |
| T08 — safe timeout/reassignment | `tests/backend/coordination-api.integration.mjs`, `tests/db/009_coordination_safety.test.sql`, matching/pickup assertions |
| T09 — failed custody | `tests/backend/rescue-api.integration.mjs`, `tests/db/009_coordination_safety.test.sql` |
| T10/T11 — replay and independent confirmation | Rescue/food HTTP suites, real rescue browser journey, QR/scanner tests |
| T12 — partnership consent | `tests/e2e/community-real.spec.ts`, `tests/backend/partnership-api.integration.mjs` |
| T13 — pledge versus confirmed | Two independent campaign deliveries in real HTTP/browser suites, confirmed-only scoped reports |
| T14 — fresh recurring drafts | `tests/backend/coordination-api.integration.mjs`, `tests/db/017_recurrence_discovery.test.sql`, `tests/e2e/coordination.spec.ts` |
| T15 — volunteer overlap/capacity | Coordination HTTP/SQL checks, prepared-food qualified handler journey |
| T16 — privacy/map | Strict public DTOs, owner-only edit projections, coarse-map tests, private photo policies and anonymous draft denial |
| T17 — private messaging/moderation | Coordination HTTP negatives, real partnership messaging, reported-message SQL access/audit tests |
| T18 — recall | Rescue/food HTTP suites, SQL invariants, critical notification/PWA checks |
| T19 — fairness | `tests/db/009_coordination_safety.test.sql`, `tests/db/013_matching_and_pickup.test.sql`; transparent ranked reasons |
| T20 — optional AI failure | `tests/backend/ai-listing.test.ts`, enhancement HTTP and editable/manual browser checks |
| T21 — in-kind support | `tests/db/010_enhancements.test.sql`, `tests/e2e/enhancements-real.spec.ts` |
| T22 — offline safety | `tests/ui/service-worker.test.ts`, `tests/e2e/pwa.spec.ts`, transport/scanner tests |
| T23 — report scope/units | Enhancement SQL/HTTP, actual CSV download in the real enhancement browser journey |
| T24 — public release | Pending: current hosted migrations, HTTPS/exact SHA, throwaway credentials, live QA, video and submission receipt |

| Selected enhancement | Implementation/evidence |
|---|---|
| S01 | Ranked eligible pending claims, atomic pre-pickup replacement and separate post-custody disposition; no unsafe stock release |
| S02/S03 | Scoped reusable recurring drafts, due actions, bilateral partnership consent, recent history and elapsed-period information; no automatic food publication |
| S04 | Slots, service area, unit/category capacity, overlap and current qualified-handler checks |
| S05 | Administrator-configurable public limits and urgency/recent-fulfillment ranking; no protected-attribute scoring |
| S06 | Approved public points, review queue, hours/contact alias/accessibility and enforced category allowlists |
| S07 | Original QR/PIN presentation and server-bound single-use handover/replay checks |
| S08/S09 | Dated measured/declared waste trends and scoped confirmed-only CSV reports |
| S10 | Sponsor and recipient dashboards, in-kind capacity and independent fulfillment confirmation |
| S11 | Optional categorical Groq style choice, strict output handling and manual review/fallback |
| S12 | Public organization-level fulfillment history with definitions and fair treatment of new partners |
| S13 | Authorized confirmed receipts with allocation/batch/unit/time and no tax certification |
| S14 | Safe template reads, fresh operational inputs, persistent editable drafts and actual browser/Storage checks |
| S15 | Synthetic staff invitation, invitee consent, owner-only administration and immediate revocation |
| S16 | Pseudonymous/aggregate assisted need with organization authority; actual confirmed campaign fulfillment |

M01–M18 are represented by the above cross-role workflows and the original traceability matrix. M19/T24 remain release-dependent; no public readiness is inferred. Physical food operations, true regulatory qualifications and real beneficiary outcomes are outside this synthetic demonstration.


Latest unified quality verification: `21308067b281af9563f5965d51eef3f47bca9b33`, [CI 52874998091](https://github.com/SoyebuzamanNaim/Orpon/actions/runs/52874998091), 94 unit / 264 SQL assertions on each migration path / 37 HTTP / 73 browser tests. Additional regressions are `tests/backend/auth-client.test.ts`, the stale-cookie checks in foundation/photo HTTP suites, `tests/ui/api.test.ts`, `tests/e2e/quality-regressions.spec.ts`, and `tests/db/019_quality_validation.test.sql` / `020_live_reliability.test.sql`. No integration journeys were skipped. See [quality-review.md](quality-review.md) for reproduced defects and fixes.

# Orpon — Requirement ownership and phase acceptance matrix

The IDs in 01_PRODUCT_SPEC.md are the definitive approved scope. This maps all Must and Should groups to the integration phase where both sides become testable. Backend contract/implementation = Naim; presentation/browser evidence = Jihad unless marked release-only. Earlier foundation work can be reused within the fresh repo. Do not mark complete from this table alone.

| ID | Requirement | Phase | Naim output | Jihad output | Acceptance signal |
|---|---|---|---|---|---|
| M01 | Account/RBAC | P1 | Auth & role API/RLS | Auth/profile/role UI | Actual independent login, denied escalation |
| M02 | Verification | P1 | Review/approval state and audit | Verification forms/admin queue | Authorized approval/rejection |
| M03 | Food donation | P2 | Source rules, review, batch/expiry | Food form/donation pages | Invalid source blocked, synthetic restricted household flow |
| M04 | Item donations | P2 | Item listing and claims | Item forms/discovery | Actual item handover |
| M05 | Need Board | P2 | Needs/capacity/partial fulfill | Need posting/matches | Need qty updates only on confirmed allocation |
| M06 | Partnership Hub | P3 | Request/accept/history | Directory & partner workflow | Two organizations agree |
| M07 | Collaborative campaigns | P3 | Campaign targets/contributions | Campaign creation/progress | Multiple real persisted synthetic contributions, confirmed vs pledged |
| M08 | Matching engine | P2/P3 | Eligible rank/constraints | Match explanations | Hard gates enforced despite override |
| M09 | Claim/reservation | P2 | Transactions/idempotency | Claim and approval UX | Concurrent oversell test |
| M10 | Logistics | P2/P4 | Task, custody, confirmation | Self/volunteer handover | Separate authorized confirmation |
| M11 | Search/map | P2 | Public-safe filtered DTOs | Map/list/filter | Coarse pins, list works on map failure |
| M12 | Notifications | P4 | Dedup and inbox | Inbox/reminders | Scoped events and recall alert |
| M13 | Messaging | P4 | Context-bound participant API | Conversation UI | Non-participant denial |
| M14 | Trust/safety | P2/P4 | Reports/audit/incident | Report/rejection UI | Rejection and restricted report |
| M15 | Dashboards | P1/P3/P5 | Scoped metrics | Role pages | Actual role-relevant data |
| M16 | Impact | P3 | Confirmed events/aggregates | Impact charts/progress | No pledge/double count |
| M17 | Recall | P2/P4 | Quarantine/recall transitions | Recall/incident UX | Blocks claims/pickups, affected notifications |
| M18 | PWA | P4 | Server no-store/private policies | SW, manifest/offline fallback | No offline state mutation |
| M19 | Submission | P6 | Tests/build/deploy/docs | Browser QA/video | Public exact SHA, all demos and disclosure |
| S01 | Backup/reassignment | P4 | Safe alternate matching/custody | Reassign UX | Eligible pre-pickup release only |
| S02 | Recurring donation | P4 | Draft recurrence | Schedule UI | Fresh food review each occurrence |
| S03 | Recurring partnership | P4 | Mutual agreement recurrence | Schedule/status | Both parties consent |
| S04 | Volunteer availability | P4 | Slots/capacity overlap | Availability calendar | Conflicting assignment denied |
| S05 | Fair allocation | P4 | Transparent limits/ranking | Explanation | Repeated claims capped; no sensitive scoring |
| S06 | Public pickup points | P4 | Approved point policy | Point UI/map | No private residence exposure |
| S07 | QR handover | P4 | One-use token replay guard | QR & PIN UI | Replay blocked, no offline redemption |
| S08 | Restaurant waste analytics | P5 | Measured/declared records | Trends/form | Basis/unit clear |
| S09 | Export report | P5 | Scoped CSV/export | Report download | Private access + correct confirmed aggregates |
| S10 | Sponsor dashboard | P5 | Non-monetary support offers | Sponsor dashboard | No payment routes |
| S11 | AI-assisted listing | P5 | Optional Groq fact-only draft | Editable suggestion/manual entry | Provider failure safe |
| S12 | Reliability history | P4/P5 | Aggregate history | Fair displayed record | No guaranteed safety claims |
| S13 | Receipts | P5 | Confirmed receipts | Receipt view | No invented tax claim |
| S14 | Templates | P5 | Safe reusable fields | Template form | Fresh time/safety validation |
| S15 | Team membership | P5 | Scoped invitation/revoke | Member UI | No escalation |
| S16 | Assisted needs | P2/P4 | Authorized private request | Minimal input flow | No public beneficiary identity |

All explicitly selected features are in the above plan. S items may be transparently deferred if the real deadline requires it. C items remain optional and must never be implemented at the expense of safety, partnership flagship, tests or submission. Track completion in per-phase handoffs and the actual release limitations, not by altering this baseline.

# Orpon — Gate ledger (Naim-owned)

**Initial state:** No phase has been executed. Every gate is PENDING. Never mark ready without actual evidence. This ledger is the coordination source of truth on origin/main, not a claim that app code exists. Record contract SHA independently from final integrated SHA. For each phase, contract prerequisite becomes READY before both branches begin. P0 is initial scaffold exception.

| Phase | Contract gate | Integration gate | Contract SHA | Backend SHA | UI SHA | Integrated SHA | Evidence / limitations |
|---|---|---|---|---|---|---|---|
| P0 BOOTSTRAP_READY | N/A | PENDING | — | — | N/A | — | — |
| P1 FOUNDATION_READY | PENDING | PENDING | — | — | — | — | — |
| P2 RESCUE_READY | PENDING | PENDING | — | — | — | — | — |
| P3 PARTNERSHIP_READY | PENDING | PENDING | — | — | — | — | — |
| P4 COORDINATION_READY | PENDING | PENDING | — | — | — | — | — |
| P5 ENHANCEMENTS_READY | PENDING | PENDING | — | — | — | — | — |
| P6 RELEASE_READY | N/A (stable freeze) | PENDING | — | — | — | — | — |

States: PENDING, IN_PROGRESS, READY, BLOCKED, or DEFERRED (optional only, explicitly disclosed; never equivalent to passed). Contract freeze records base commit with schemas before starting phase branches. Naim updates after review. If a gate fails, record blocker/owner/next action; no bypass. A gate update commit may follow integrated implementation SHA; record both if needed. Final SHA must include approved release docs and all actual source, not a placeholder.

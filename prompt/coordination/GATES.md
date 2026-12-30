# Orpon — Gate ledger (Naim-owned)

**Branch status (31 December 2026):** P0 implementation is on `naim/p0-bootstrap`, awaiting reviewed integration into main. It is not BOOTSTRAP_READY on origin/main. Local clean install/lint/typecheck/38 unit tests/build passed with the pinned toolchain; [CI run 52835982581](https://github.com/SoyebuzamanNaim/Orpon/actions/runs/52835982581) passed quick checks and all 11 disposable database assertions at `890c8ae29dd2c02520988287482d1818cf1acbed`. See [Naim's P0 handoff](naim/p00.md). Never mark ready without actual evidence. This ledger becomes the coordination source of truth when integrated into origin/main. Record contract SHA independently from final integrated SHA. For each phase, contract prerequisite becomes READY before both branches begin. P0 is initial scaffold exception.

| Phase | Contract gate | Integration gate | Contract SHA | Backend SHA | UI SHA | Integrated SHA | Evidence / limitations |
|---|---|---|---|---|---|---|---|
| P0 BOOTSTRAP_READY | N/A | BLOCKED | — | 890c8ae29dd2c02520988287482d1818cf1acbed | N/A | — | Implementation/checks passed; Naim review and authorized integration/push to main pending. Local Docker unavailable. Hosted Supabase read-only connection verified; no hosted migration applied. |
| P1 FOUNDATION_READY | PENDING | PENDING | — | — | — | — | Candidate contract a0ec5384282f09f5b22dbfe47d345a7ede385eab (1.0.0-p1); freeze on main only after reviewed bootstrap integration. |
| P2 RESCUE_READY | PENDING | PENDING | — | — | — | — | — |
| P3 PARTNERSHIP_READY | PENDING | PENDING | — | — | — | — | — |
| P4 COORDINATION_READY | PENDING | PENDING | — | — | — | — | — |
| P5 ENHANCEMENTS_READY | PENDING | PENDING | — | — | — | — | — |
| P6 RELEASE_READY | N/A (stable freeze) | PENDING | — | — | — | — | — |

States: PENDING, IN_PROGRESS, READY, BLOCKED, or DEFERRED (optional only, explicitly disclosed; never equivalent to passed). Contract freeze records base commit with schemas before starting phase branches. Naim updates after review. If a gate fails, record blocker/owner/next action; no bypass. A gate update commit may follow integrated implementation SHA; record both if needed. Final SHA must include approved release docs and all actual source, not a placeholder.

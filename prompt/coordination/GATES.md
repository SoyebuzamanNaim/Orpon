# Orpon — Gate ledger (Naim-owned)

**Integration status (31 December 2026):** Naim authorized P0/P1 backend integration in chat. P0 is integrated at `969ff73a47808385d5d1196dea9c464443a134ea`; P1 contract revision `1.0.0-p1` is frozen on main from candidate `a0ec5384282f09f5b22dbfe47d345a7ede385eab`. P1 implementation is limited to Naim-owned backend paths; Jihad retains frontend ownership. Local clean install/lint/typecheck/38 unit tests/build passed with the pinned toolchain; [CI run 52835982581](https://github.com/SoyebuzamanNaim/Orpon/actions/runs/52835982581) passed quick checks and all 11 disposable database assertions at `890c8ae29dd2c02520988287482d1818cf1acbed`. See [Naim's P0 handoff](naim/p00.md). Never mark ready without actual evidence. This ledger is the coordination source of truth on origin/main. Record contract SHA independently from final integrated SHA. For each phase, contract prerequisite becomes READY before both branches begin. P0 is initial scaffold exception.

| Phase | Contract gate | Integration gate | Contract SHA | Backend SHA | UI SHA | Integrated SHA | Evidence / limitations |
|---|---|---|---|---|---|---|---|
| P0 BOOTSTRAP_READY | N/A | READY | — | 890c8ae29dd2c02520988287482d1818cf1acbed | N/A | 969ff73a47808385d5d1196dea9c464443a134ea | Clean install/lint/types/38 tests/build and CI 11 SQL tests passed. Integrated with Naim approval. Local Docker unavailable; hosted Supabase read-only connection verified. |
| P1 FOUNDATION_READY | READY | READY | a0ec5384282f09f5b22dbfe47d345a7ede385eab | 2ebdb3a6512e1763ff9964a7350d65d7a67190f8 | e257913f5499a8d3a2a827df553e6e65b6bd054f | 1399d0a9800ed17f8424fbcfb6ee9472e3568b1e | [CI 52844864834](https://github.com/SoyebuzamanNaim/Orpon/actions/runs/52844864834) passed clean install/lint/types/46 unit/build, 80 SQL assertions, 14 HTTP tests and all 20 browser tests including three real API journeys. Seed namespaces isolated by forward migration. Hosted/public deployment separate. |
| P2 RESCUE_READY | READY | IN_PROGRESS | 5d98828c724e419f0ef4935d11087fd76a49f0a4 | — | — | — | Contract revision 1.0.0-p2; 31 operations and 50 local unit tests passed. Backend in progress; no rescue readiness claim. |
| P3 PARTNERSHIP_READY | PENDING | PENDING | — | — | — | — | — |
| P4 COORDINATION_READY | PENDING | PENDING | — | — | — | — | — |
| P5 ENHANCEMENTS_READY | PENDING | PENDING | — | — | — | — | — |
| P6 RELEASE_READY | N/A (stable freeze) | PENDING | — | — | — | — | — |

States: PENDING, IN_PROGRESS, READY, BLOCKED, or DEFERRED (optional only, explicitly disclosed; never equivalent to passed). Contract freeze records base commit with schemas before starting phase branches. Naim updates after review. If a gate fails, record blocker/owner/next action; no bypass. A gate update commit may follow integrated implementation SHA; record both if needed. Final SHA must include approved release docs and all actual source, not a placeholder.

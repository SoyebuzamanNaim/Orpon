# Orpon — Gate ledger (Naim-owned)

**Integration status (31 December 2026):** Naim authorized P0/P1 backend integration in chat. P0 is integrated at `969ff73a47808385d5d1196dea9c464443a134ea`; P1 contract revision `1.0.0-p1` is frozen on main from candidate `a0ec5384282f09f5b22dbfe47d345a7ede385eab`. P1 implementation is limited to Naim-owned backend paths; Jihad retains frontend ownership. Local clean install/lint/typecheck/38 unit tests/build passed with the pinned toolchain; [CI run 52835982581](https://github.com/SoyebuzamanNaim/Orpon/actions/runs/52835982581) passed quick checks and all 11 disposable database assertions at `890c8ae29dd2c02520988287482d1818cf1acbed`. See [Naim's P0 handoff](naim/p00.md). Never mark ready without actual evidence. This ledger is the coordination source of truth on origin/main. Record contract SHA independently from final integrated SHA. For each phase, contract prerequisite becomes READY before both branches begin. P0 is initial scaffold exception.

| Phase | Contract gate | Integration gate | Contract SHA | Backend SHA | UI SHA | Integrated SHA | Evidence / limitations |
|---|---|---|---|---|---|---|---|
| P0 BOOTSTRAP_READY | N/A | READY | — | 890c8ae29dd2c02520988287482d1818cf1acbed | N/A | 969ff73a47808385d5d1196dea9c464443a134ea | Clean install/lint/types/38 tests/build and CI 11 SQL tests passed. Integrated with Naim approval. Local Docker unavailable; hosted Supabase read-only connection verified. |
| P1 FOUNDATION_READY | READY | BLOCKED | a0ec5384282f09f5b22dbfe47d345a7ede385eab | 9623270bb98f803b049dd50b171dab89f5358520 | — | — | Naim backend reviewed and merged into main at b62c3aec11d0c9217eacb682b88a075d7eb09ed2. CI 52840817444 passed lint/types/46 unit tests/build, 73 SQL assertions and 14 real HTTP tests. Authorized Singapore project dqddfvyrbsffylwwqboh (ap-southeast-1) has all six migrations, nine RLS tables and seven seeded personas; 15 additional hosted scenarios passed on 31 December through the local production server. Previous Tokyo project retained and paused for Free quota. Full gate awaits Jihad frontend/browser evidence; no public deployment claimed. |
| P2 RESCUE_READY | PENDING | PENDING | — | — | — | — | — |
| P3 PARTNERSHIP_READY | PENDING | PENDING | — | — | — | — | — |
| P4 COORDINATION_READY | PENDING | PENDING | — | — | — | — | — |
| P5 ENHANCEMENTS_READY | PENDING | PENDING | — | — | — | — | — |
| P6 RELEASE_READY | N/A (stable freeze) | PENDING | — | — | — | — | — |

States: PENDING, IN_PROGRESS, READY, BLOCKED, or DEFERRED (optional only, explicitly disclosed; never equivalent to passed). Contract freeze records base commit with schemas before starting phase branches. Naim updates after review. If a gate fails, record blocker/owner/next action; no bypass. A gate update commit may follow integrated implementation SHA; record both if needed. Final SHA must include approved release docs and all actual source, not a placeholder.

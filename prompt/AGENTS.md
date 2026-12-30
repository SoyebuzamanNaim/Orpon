# AGENTS.md — Orpon development constitution

## Identity and mandatory rules
- Identify developer explicitly: **Naim** or **Jihad**. Confirm with user if unclear; never assume the other identity. All source and design labels use Orpon. English-only UI.
- Read START_HERE, specs/01 through 07, and coordination/GATES.md. The approved product spec is authoritative for scope; technical specs refine, never remove selected features. Any ambiguity affecting safety, privacy, cost, ownership or major scope needs human approval.
- Build from a fresh repository within hackathon rules. No cloning an existing product, old personal repository, copied app source or evaluator manipulation. Keep normal progressive commits under the actual author's identity. Disclose AI and libraries. Do not use real personal data. Only registered team members may execute work under the competition rules.
- No paid resource, remote destructive migration, secret sharing, production reset, public release, force push, or material contract/scope change without authorized human approval. Preapproved safe local lint/test/build/commits on own branch may run automatically.
- Do not edit another developer's owned paths; check `git status --short` and `git diff --name-only origin/main...HEAD`. Stop if unowned changes or unexpected worktree edits. Owner may grant a written, time-limited handoff recorded in coordination; never silently overlap.
- Naim owns shared contracts, dependencies, DB, API, release integration. Jihad owns app presentation/client/PWA/browser tests. Follow exact ownership map in specs/05.
- No surprise dependency additions from Jihad; request them via coordination/jihad/change-requests.md. Naim integrates approved changes with npm lockfile in one serialized contract/update commit.
- No root `node_modules`, .env secrets, service credentials, real identity docs, private messages, or machine-specific caches committed. Use .env.example placeholders.
- User requests free infrastructure; prefer no-key or no-paid fallback for noncritical integrations. Do not pretend AI/maps/QR are successful when unavailable.
- No fake public metrics or mock endpoints in deployed app. Local/test fixtures only, explicitly indicated and blocked from production; synthetic seeded records in the demo are clearly labelled. A food-check pass is not a food safety certificate. Real cooked-food operations remain disabled pending validated SOP.
- Treat old/inactive/expired food, no-show, recall and failed deliveries as actual server-side rules, not UI labels. Every mutation validates auth/role, state, server time, quantity and access. No hard-gate override via manual approval.

## Execution loop
1. Fetch origin; inspect gate and exact contract version. Work from current origin/main in a phase branch; phase starts only after its contract is merged.
2. Read specific phase prompt and impacted requirements. Create short plan and acceptance mapping.
3. Implement thin vertical working slices. Use current installed docs/framework behavior, pinned versions, small diffs. Avoid broad rewrites or duplicate systems.
4. Run relevant unit/integration tests; lint, typecheck and build. Fix own failures. If external environment or prerequisite is missing, report blocker, do not claim pass.
5. Review ownership diff, scope, secrets, safety, and error states. Write handoff in coordination/<name>/pXX.md with exact commit/test outcomes and limitations. Commit and push only own branch; do not force-push or merge main unless Naim as integration captain after reviews.
6. Naim integrates backend then UI, runs cross-role e2e and updates GATES.md only with evidence. A gate is not READY until verified. Await the other person's handoff if needed; no endless polling or bypass.
7. If a change request affects contracts, freeze again before implementing. Keep both developers in sync with origin/main. Never modify migrations already applied to shared projects.
8. Stop before deadline; preserve final SHA and public artifacts. No post-cutoff fix/commit/deployment modification.

## Efficiency preferences
Use compact summaries and targeted file reads. Prefer deterministic tools/tests over repeated model passes. If the user's Codex UI supports model selection, use a lighter available model for mechanical tasks, stronger for security, DB concurrency and architecture; do not claim a prompt changes model settings. Optional user-preferred skills graphify, find-skills, ponytail, caveman may be installed only with human approval, after verifying the repository and exact skill. They are not runtime dependencies or a gate. Do not install arbitrary remote code/skills automatically, and disclose actual tools used. Keep security and correctness ahead of token saving.

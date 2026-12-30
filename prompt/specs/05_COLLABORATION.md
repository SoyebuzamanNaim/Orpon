# Orpon — Conflict-free Two-Developer Workflow

## 1. Ownership (enforced by both Codex sessions)

| Area | Owner |
|---|---|
| src/app/api/**, src/server/**, src/contracts/**, src/content/**, src/proxy.ts or src/middleware.ts | Naim |
| supabase/**, scripts/**, tests/backend/**, tests/db/**, .github/** | Naim |
| package.json, package-lock.json, tsconfig, next.config, eslint, .env.example, .gitignore, .nvmrc, root config, AGENTS.md, README.md | Naim |
| specs/**, prompts/**, reference/**, coordination/GATES.md, coordination/PHASE_MANIFEST.json, checklists/**, release metadata | Naim (changes require approval) |
| src/app/** EXCEPT src/app/api/**, src/components/**, src/features/**, src/lib/client/**, public/** | Jihad (after bootstrap) |
| tests/ui/**, tests/e2e/**, browser screenshots kept local | Jihad |
| coordination/naim/** | Naim only |
| coordination/jihad/** | Jihad only |

Naim may change the bare scaffold/public/layout for initial P0 exactly once; ownership switches to Jihad at BOOTSTRAP_READY. Jihad renders /docs using Naim-owned src/content public docs content. Naim writes env and dependency files; Jihad requests additions via own change request. Do not add another auth/database/client path or arbitrary root directory. If destination is not in table, request ownership before writing. Both can read all spec/source. If workload becomes uneven, a documented temporary ownership transfer of a specific non-overlapping module may be approved; suspend its original owner until handback. DB migrations, contracts and lockfiles always remain Naim-owned. Do not resolve a conflict in another owner's code on their behalf without explicit handoff approval.

## 2. Bootstrap & branches
- Naim creates new repository and initial commit during allowed window. Only Naim scaffolds Next.js, installs/pins deps, sets shared folder skeleton, tests scripts, default env example, initial contracts and baseline. Preserve kit markdown; if standard scaffold generates AGENTS.md, merge framework notes into separate owned reference, retain this constitution. User authorizes GitHub invites and remote setup.
- Jihad starts only once origin/main contains BOOTSTRAP_READY with real SHA and tests. Both use separate clones or separate worktrees; never work in the same working directory or branch.
- Use main as stable integration. Branches are phase-specific: naim/p1-foundation, jihad/p1-foundation, etc.; no long-lived divergent development branches. Naim may create naim/contracts-pN and naim/integrate-pN.
- At each phase start Naim commits/merges contract-only prerequisite (Zod/DTO plus GATES revision) to main. Both fetch same main SHA before cutting **new** phase branches. Jihad checks that contract READY for that phase before implementation.
- Typical commands (run only after checking status and exact branch; do not overwrite work):
  git fetch origin
  git status --short
  git switch main
  git pull --ff-only origin main
  git switch -c <developer>/pN-<phase>
- If already on existing phase branch, use it, do not recreate/delete. Never switch with unresolved changes. Do not use git reset --hard, force-push, rebase shared branch history, or discard another developer's work.
- During parallel work, do not commit to main. Use meaningful progressive commits, actual author's Git identity, no fabricated author. Push own branch and send SHA + handoff to the other human. No automatic external PR merge without explicit agreed team policy.

## 3. Phase gates and integration order
1. Naim freezes phase API+DTO schemas, records contract gate and base SHA on main. This is a small shared-file commit only, not the entire backend.
2. Both implement on their own same-base branches. Jihad builds using test-only typed fixture data while API implementation proceeds; fixture labels, no production fallback.
3. Each runs own validation and commits its handoff under coordination/<name>/pNN.md. Handoff contains changed paths, requirement IDs, actual command results, commit SHA and limitations. Send branch/PR/commit link to other developer.
4. Naim reviews backend and ownership, merges backend into main via reviewed PR/merge (preserve authorship/history), runs required local tests/migrations against disposable DB.
5. Jihad syncs his own branch with updated origin/main using non-destructive merge, switches fixture mode off, connects real endpoints, runs real browser tests. If a conflict touches Naim files, stop and ask Naim; if Jihad-owned, Jihad resolves. Push integrated UI branch and handoff.
6. Naim reviews/merges UI into main, runs cross-role integration, lint/typecheck/test/build/e2e, updates GATES.md with real evidence. Next phase proceeds only from passed gate. If integration regression, create owner-specific fix branch, do not silently skip.
7. No automatic gate ready on mock tests alone. If environment blocks tests, gate BLOCKED, note evidence and fix or explicitly declare feature deferred (not a pass). Safety-critical path cannot be deferred while claiming working food rescue.

## 4. Contract changes & dependency requests
Jihad records proposed change in coordination/jihad/change-requests.md using template; include endpoint/types, rationale, effect, preferred fallback and test. Naim reviews, agrees with Jihad, gets user approval for material scope/cost/safety changes, then owns shared implementation and lockfile changes. Pause affected branches and merge contract bump to main; both sync. If dependency is unnecessary, use existing libraries. Do not install packages or modify package-lock from both clones. Avoid breaking migrations; append migration and track revision.

## 5. Data environments
- Naim controls credentials, shared schema, migrations and synthetic seed. Prefer local disposable Supabase environments for each developer; separate free dev project if eligible. Never commit credentials.
- Jihad may access an approved integration environment using ordinary synthetic demo users; no service-role access, DDL or shared reset.
- Both use isolated test fixtures/records; prefix per run or seed namespace, no wiping shared data. Clean test data only in isolated/disposable environment.
- Competition demo is separate logical environment using seeded synthetic data and demo mode, no actual dispatch. No real user documents. Naim applies reviewed migration sequence once; never run reset on remote by mistake. Deploy only merged gate-passed SHA.

## 6. Release responsibility
Naim integration/deployment captain, Jihad browser UX/demo captain. Before final push: all required tests, cross-role rehearsals, public links, demo logins, exact SHA, disclosures, limitation list. No conflicting post-deadline fixes. Both team members must know and be able to explain their work.

## 7. Communication
Codex sessions do not share live awareness. Use Git remote, per-developer handoff files and human messages. Gate updates on main are the source of truth. If other developer has not pushed/merged, stop at the gate and tell your human exactly what is needed. Do not claim another developer's task finished based on a local fixture.

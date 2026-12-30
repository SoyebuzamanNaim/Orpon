# Orpon — Two-developer Codex Implementation Kit
**Team:** Naim + Jihad | **Stack:** Next.js | **Domain C:** SDG 17, Target 17.17  
**Product:** Orpon — a cross-sector platform for safe food rescue and non-food resource redistribution.

This is a documentation/prompt kit, not prebuilt app source code. Build from scratch during the permitted hackathon window. Use it only if both developers are registered teammates and AI assistance is allowed under the official rules; disclose every AI and third-party contribution. No real food distribution is enabled in the competition demo.

## বাংলা: কীভাবে শুরু করবে

1. Naim একটি একদম নতুন GitHub repository তৈরি করবে (official round window-এর মধ্যে), নিজের Git identity ব্যবহার করে। Jihad-কে collaborator হিসেবে invite করবে। কোনো পুরোনো project/code base copy/clone/fork করবে না।
2. Naim খালি repo clone করে এই zip-এর ভেতরের `orpon-kit/` folder-এর **contents** repo root-এ extract/copy করবে (AGENTS.md, specs, prompts, coordination ইত্যাদি)। কোনো nested .git তৈরি করবে না। প্রথমবার শুধুমাত্র Naim setup করবে।
3. Naim VS Code-এ repo খুলে Codex-এ `prompts/naim/00_MASTER.md` এর পুরো নির্দেশনা দেবে, অথবা বলবে: "Read AGENTS.md and prompts/naim/00_MASTER.md; execute the next eligible phase." Naim প্রথমে Phase 0 শেষ করে main push করবে।
4. Jihad **Naim-এর Phase 0 BOOTSTRAP_READY gate-এর পর** একই GitHub repo clone/pull করে VS Code-এ Codex খুলবে। `prompts/jihad/00_MASTER.md` ব্যবহার করবে। Jihad নতুন Next.js project scaffold করবে না।
5. দুইজনের Codex নিজ নিজ phase branch-এ কাজ করবে। প্রতি wave-এ চুক্তি (contract) আগে freeze, তারপর backend + frontend parallel, তারপর review/merge/integration। Naim merge captain; Jihad নিজের branch push করে evidence দেবে।
6. Gate blocked হলে অন্যজনের file edit করে circumvent করবে না। Handoff commit/PR link Naim-কে পাঠাবে। প্রয়োজন হলে master prompt পুনরায় চালাবে; Codex-এর দুই instance নিজে নিজে একে অপরের সঙ্গে live যোগাযোগ করে না।
7. Final release: Naim public deployment এবং exact SHA; Jihad browser QA/video/UX; দুজন rule compliance check করবে। Cutoff-এর পরে কোনো edit/commit/deploy change নয়। Official notices যাচাই করবে।

## Read in this order

- `specs/01_PRODUCT_SPEC.md`: approved features with Orpon name, MoSCoW and business rules.
- `specs/02_ARCHITECTURE_AND_DB.md`: Next.js technical architecture, data model and security.
- `specs/03_API_CONTRACT.md`: API design and contract freeze procedure.
- `specs/04_UI_UX.md`: pages, UI states, design, PWA.
- `specs/05_COLLABORATION.md`: ownership, branch strategy, phase gates, handoffs.
- `specs/06_TEST_AND_RELEASE.md`: acceptance, deployment, compliance.
- `specs/07_REQUIREMENTS_TRACEABILITY.md`: all requirement IDs by developer/phase.
- `reference/SEU_CS_SPARK_2026_Hackathon_Checklist.md`: supplied judging and submission checklist.
- `AGENTS.md`: mandatory two-agent working rules.
- `prompts/<your-name>/00_MASTER.md` then phase prompts.
- `coordination/GATES.md`: real evidence only; maintained by Naim.

## Work split

| Developer | Ownership | Responsibilities |
|---|---|---|
| Naim | Backend and integration captain | Repo scaffold, shared contracts, package/lockfile, DB migrations, Auth/RBAC, API, algorithms, safety, server tests, integration merges, hosting, release docs |
| Jihad | Frontend and experience captain | Next.js pages, components, design, client API adapters, scoped fixture UI, PWA, maps, flows, browser tests, demo visuals |

Neither developer borrows the other's paths. Requests for changes in shared files go through Naim. Main is a tested integration line, not a playground.

## Phase plan

| Phase / gate | Naim | Jihad | Relative duration (planning only) |
|---|---|---|---|
| P0 BOOTSTRAP_READY | New Next.js repo, versions, shared skeleton, contract freeze, DB/auth setup | Read specs, document UI decisions after gate; do not scaffold | 45–75 min |
| P1 FOUNDATION_READY | Auth, roles, verification, first schema and seed | Design system, auth, navigation, profiles and role shells | 1.5–2h parallel |
| P2 RESCUE_READY | Listings, needs, safe matching, atomic claims, logistics, recall | Explore, forms, claims, map/list, logistics, responsive states | 2.5–3h parallel |
| P3 PARTNERSHIP_READY | Partnerships, campaigns, contributions, metrics | Partnership hub, campaign UX, dashboard and impact | 2–2.5h parallel |
| P4 COORDINATION_READY | Messaging, alerts, availability, backup, recurrence/fairness | Messaging, notifications, calendar, PWA, public pickup/QR UI | 1.5–2h parallel |
| P5 ENHANCEMENTS_READY | Analytics/export, sponsor, optional AI, remaining features | Analytics, sponsor, AI listing UX, polish and responsive E2E | 1–2h parallel |
| P6 RELEASE_READY | Security, DB audit, docs, exact commit, deployment | Clean-browser QA, accessibility, demo/script/video | Reserve 2.5–3h |

Timebox by the actual remaining clock. Must ships before Should; no fake success for unfinished features. If deadline is close, stop optional work, preserve tested workflows, and disclose limitations. Phase timing is not a promise.

## Tools and cost assumptions

Next.js App Router, TypeScript, Tailwind, npm, Supabase Auth/Postgres/Storage, Zod, Vitest, Playwright, Leaflet map, optional Groq listing helper. Free-tier-first; no payments, no paid APIs required for core. Naim alone installs and pins compatible dependencies and locks versions. Test free hosting eligibility and quotas early. Suggested Vercel Hobby on a permitted public repository or owner-controlled exact-commit CLI deployment; confirm terms. Never purchase anything without explicit approval.

## Suggested one-line prompts

**Naim**
"Read AGENTS.md, START_HERE.md, all specs, coordination/GATES.md and prompts/naim/00_MASTER.md. Work only as Naim, run the next eligible phase end-to-end, test, commit, hand off and stop at external gates; never touch Jihad-owned files."

**Jihad**
"Read AGENTS.md, START_HERE.md, all specs, coordination/GATES.md and prompts/jihad/00_MASTER.md. Work only as Jihad on the next eligible phase from origin/main; honor the frozen contract and path ownership, test, commit, hand off and stop at external gates."

Do not blindly paste all phase prompts at once. The master directs sequential execution based on evidence. If you prefer manual approval per phase, paste its individual prompt after its prerequisite gate.

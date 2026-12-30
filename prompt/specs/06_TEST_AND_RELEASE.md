# Orpon — Testing, Deployment & Hackathon Release

## 1. Test commands and responsibility
Naim establishes actual scripts in package.json at P0 (commands must exist and work, not be declared without implementation):
- npm ci
- npm run lint (ESLint CLI compatible with installed Next)
- npm run typecheck (tsc --noEmit)
- npm run test (Vitest, deterministic unit/server tests; include UI unit tests as appropriate)
- npm run test:db (real disposable PostgreSQL/Supabase: migration, RLS, atomicity; explicit environment prerequisite)
- npm run test:e2e (Playwright browser journeys; real isolated seeded app, no fixture-only pass)
- npm run build
Use npm run test:... targeting changed modules during phases, full suite on integration/release. Naim wires CI for lint/typecheck/unit/build and DB/e2e where safe secrets/local environment permit; do not use secrets in public fork pipelines. If environment unavailable, report exact skipped command and why. Never fabricate green test output.

## 2. Required test plan
Reference the 24 acceptance scenarios in 01_PRODUCT_SPEC.md. Map them to automated tests and record paths.

| Gate | Naim backend/DB checks | Jihad browser/UI checks |
|---|---|---|
| P1 | registration/login/logout, expired session, role grant denial, org membership/IDOR, verification decision audit, RLS | auth, role navigation, profile and verification form, error/empty/mobile, demo login |
| P2 | source/expiry/recall gates, unknown history, home-cooked real-mode disabled, unit checks, concurrent claims/partial allocation, reservation timeout, pickup custody, distinct handover confirmations, protected task access, PIN replay | donor business/approved household synthetic listing, item donation, explore map/list fallback, need -> claim -> approval -> pickup -> receiver confirm, expired/rejected UI |
| P3 | formal accept/reject and permissions, campaign targets and multi-contribution, pledge vs confirmed totals, no double-count, impact derived from handovers | two-org partnership request/accept, multi-partner campaign, dashboard and public actual data, incomplete/empty states |
| P4 | notification dedup, messaging participant denial, availability overlap, approved point, recurrence draft, backup before pickup vs custody after, fair allocation | message and inbox, volunteer availability/tasks, QR/PIN fallback, PWA install/offline mutation blocked, recall alert |
| P5 | AI quota/error and safe fields only, analytics units/CSV private scope, sponsor in-kind only, template freshness, member permissions | sponsor and waste reports, AI manual fallback, export, accessible forms and mobile polish |
| P6 | full clean migration, seed demo, cross-role security, audit, concurrency, all core tests, build, no secrets | clean/incognito public live browser, phone/tablet/desktop, keyboard, public docs/logins, 3-min walkthrough |

Negative tests are mandatory, especially server API role boundaries, RLS, invalid state, expiry even when cleanup stopped, oversell in simultaneous DB transactions, reused PIN/QR, private message/location disclosure, post-pickup cancellation, recall.

## 3. Required demonstration script
Synthetic data only, labelled throughout. Use multiple independent authenticated sessions; no role spoofing. At least:
1. Organization A (restaurant) and Organization B (NGO) agree to partnership.
2. NGO posts campaign/need; A lists eligible synthetic food, another donor contributes. Match, NGO requests partial quantity; donor approves, volunteer or self-pickup; authorized receiver independently confirms.
3. Campaign totals move from pledge to confirmed. Another individual donates/claims a non-food item. Show individual food claim and restricted household food demo if actually implemented.
4. Demonstrate rejection of unsafe/expired/recalled batch or no-show, safe backup if implemented; no reoffering picked-up stock.
5. Show shared impact and limitations. A public-facing demo is not an operating food service.

## 4. Deployment (free-tier-first, approval required)
- Naim selects current stable Node/Next and pins dependencies at P0. Validate free-tier compatibility **early** with permitted personal GitHub repository and free Supabase project. Use isolated synthetic demo project; disable real prepared-food mode and all real food dispatch. Check storage/DB/auth rate limits and project inactivity pause. Never buy a paid seat or share personal credentials.
- Vercel Hobby personal/free plan has private repository collaboration restrictions. Prefer public repo at final submission and permitted free eligible Git integration, or Naim deploys the **exact reviewed final commit** from a clean checkout using authorized Vercel CLI/dashboard if plan supports it. Confirm hosting terms and account approval; don't misrepresent authorship, rewrite commits or circumvent plan restrictions. If unavailable, pick a verified compliant free alternative with team approval. Keep GitHub commit history real.
- Setup private provider settings and environment variables from .env.example; public client keys only where designed. Supabase service role and Groq key never exposed. Use server-only AI; core works without it. Naim authorizes migrations and seed; no destructive production reset. Check demo role credentials with synthetic accounts. Do not share secret tokens between teammates; ordinary demo users may be shared only for isolated demo.
- Interactive map: policy-compliant tile service, proper attribution, contact/report link if required, no bulk or offline tile caching, list fallback. Hosting risk, tile/API outages and free quotas disclosed. Supabase free projects may pause after inactivity; authorized owner monitors availability until results. No guarantee of perpetual free operation.
- Build from fresh final Git SHA using npm ci; run lint/typecheck/full tests/build. Record SHA before deployment. Deploy only approved merged version; confirm app matches commit by release metadata or host deployment record. Verify public HTTPS, all roles, /docs, mobile and dependencies in incognito. Keep uptime/public accessibility until results; no changes after cutoff. If provider issue, follow official organizer guidance, do not fabricate submission.

## 5. Submission checklist (based on supplied SEU CS SPARK 2026 checklist)
- Exactly one Domain C, SDG 17 target 17.17; explain collaboration as core, food/non-food rescue as use cases.
- Fresh repo created within eligible time, progressive actual-author commits; final SHA before official cutoff 31 December 2026, 6:00 PM Bangladesh time unless official notices change. Portal clock authoritative. No commits or edits after deadline. Public repo and public deployment maintained.
- Public /docs and README: project overview, setup, actual tests, synthetic seed, **working throwaway demo accounts for every applicable role**, limitations and unfinished features, third-party licenses/tools, AI contribution vs team contribution. No real credentials/secrets.
- One public video <=3:00 minutes, Bangla or English voice/captions allowed, real deployed build, no access request, explicit synthetic/simulated labels. Same exact submission version.
- Submission form: project title Orpon, selected domain, target, users, problem, working features, known limitations, live HTTPS URL, repo URL, exact SHA, test materials, docs, video URL, demo credentials; team leader submits once. Keep receipt.
- No evaluator manipulation, malicious content, unauthorized external human help, copied code base or fake results; comply with AI/third-party and eligibility rules. Official booklet/portal/rulebook take precedence.
- If time is tight, cut Could then incomplete Should. Never hide incomplete features or remove proof/tests to inflate scope. Prioritize actual partnership workflow and safe allocation/reliability.

## 6. Marking strategy
30 submission marks (video, deployment, UI, responsiveness, documentation), 20 technical (functional reliability, code, performance, security), 50 human (innovation, relevance, feasibility, impact). Target complete end-to-end partnership flow over superficial features. No score guarantee. Document evidence, limitations and adoption pilot; no claimed customers/partners without real validation.

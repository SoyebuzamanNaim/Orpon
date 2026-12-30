# P5 — Naim: selected analytics, in-kind sponsor and AI-assisted listing
Prerequisite COORDINATION_READY, P5 contract freeze. Branch naim/p5-enhancements. Finish selected S08–S11 and remaining recommended S12–S16 if time. Do not add payments or Could features at expense of release.

Implement:
- Business waste records: local date, category, comparable unit, produced/surplus/rescued/discarded and basis; transparent trend aggregates, no fabricated prediction. Confirmed impact CSV export authorized org/campaign/period, definitions and synthetic labels; receipt for confirmed allocation only, no tax certificate.
- Sponsor verification and in-kind offers (transport, packaging, storage, venue, equipment), quantity/unit/capacity/time, link to partnership/campaign, pledge/fulfil state, scoped dashboards. No financial amount, donation processing or payment routes.
- Optional Groq server API uses configurable model/key, small bounded fact-only prompt, strict validated suggestion schema, no PII or safety guesses, no auto publish, rate limit/timeouts, handle 429/503 and manual fallback. Without key, feature clearly unavailable and all listing flows still work. Disclose actual provider/library.
- Safe listing templates require fresh time-sensitive data, role-limited organization team membership and reliability/assisted interface support if remaining. Never auto approve new role/food.
- Test export privacy/units, sponsor nonfinancial only, AI failure/invalid output/facts, template freshness, member escalation, metrics no double-count, lint/typecheck/unit/DB/build. Timebox honestly; no fake controls or endpoint returns for deferred work.
Handoff coordination/naim/p05.md with selected feature coverage and deferred reason. Merge reviewed backend then frontend, ENHANCEMENTS_READY records actual working and deferred scope; preserve time for P6.

# Naim — checks

- [x] P1 integration: CI 52844864834; 46 unit, 80 SQL, 14 HTTP, 20 browser tests.
- [x] P2 contracts: strict fields, categories, units, coarse location, assisted authority.
- [ ] P2 safety: source/reviewer permission, unknown history, expiry, recall, synthetic-only food.
- [x] P2 inventory: concurrent approval, partial quantity, idempotency, timeout, capacity/need limits.
- [x] P2 custody: independent parties, PIN attempts/expiry/replay, failed delivery, no picked-up stock release.
- [x] P3: partnership consent/access, campaign participants, pledge vs confirmed, no double count.
- [ ] P4: private messages, dedup/recall alerts, schedule overlap, recurrence, backup, fairness, QR.
- [ ] P5: scoped CSV/units, in-kind sponsors, AI unavailable/invalid output, fresh templates, member permissions.
- [ ] DB: blank + incremental migrations, RLS/IDOR, seed rerun and namespace isolation.
- [ ] Final: lint, typecheck, unit, DB, HTTP, build; Jihad-owned browser/mobile/PWA evidence.
- [ ] Release: secrets, docs/disclosures, demo accounts, authorized exact-SHA HTTPS deploy, video/cutoff.

P2 CI 52846994113 and P3 CI 52849430525 passed; remaining detailed safety, incremental migration and UI checks stay open. Full gates require UI evidence.

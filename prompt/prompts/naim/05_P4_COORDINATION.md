# P4 — Naim: messaging, notifications, volunteer coordination and resilience
Prerequisite PARTNERSHIP_READY, P4 contract frozen. Branch naim/p4-coordination. M12/M13, M18 backend cache rules, S01–S07, S12/S16 support.

Implement:
- Notification inbox/read state, event dedup for match, claim, partnership, campaign, pickup, expiry and recall. Critical recall alert resolution not equivalent to read. Context-bound conversations from claim/partnership/campaign/task; authorization derived from participants, bounded text, rate-limit, report/block; no arbitrary users/private info.
- Volunteer availability slots, service area, capacity, reviewed equipment/training and schedule overlap check; public pickup point proposal/approval and category eligibility. Task acceptance validates capacity/time and real pickup safety capability.
- Recurring donation/partnership schedules with mutual consent and pause/end; recurring food occurrence creates draft/reminder only, fresh safety fields/review required. Protected/lazy scheduler as needed; avoid paid cron dependency, server time still enforces expiration.
- Backup & reassignment: candidate ranking after pre-pickup timeout, atomic transfer/reservation, no unsafe expiry/recall; after pickup require supervised custody disposition/transfer, not stock re-release. Fair allocation caps/recent fulfilment/reliability with explainable ranking, no sensitive scores; assisted request authorized and privacy-preserving.
- QR support uses existing one-time token lifecycle (no PII); PIN fallback, replay and authorization checks. Ensure server response cache policy prevents private PWA caching and offline writes.
- Tests for unauthorized message, notifications duplicates, recall, schedule conflicts, recurrence fresh batch, backup after timeout, no post-custody release, fairness and QR replay. DB integration & usual checks. If selected enhancements are incomplete, disclose exactly; M12/M13 not deferred as completed.
Handoff coordination/naim/p04.md. Merge before UI real integration. Gate COORDINATION_READY only after verified messaging, notification, PWA safety and core logistics; explicitly label unfinished enhancements.

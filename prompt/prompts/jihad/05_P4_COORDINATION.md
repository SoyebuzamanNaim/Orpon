# P4 — Jihad: maps/pickup, chat, notifications, PWA and handover
Prerequisite PARTNERSHIP_READY and P4 contract READY. Branch jihad/p4-coordination. M12/M13/M18, S01–S07/S12/S16 UI.

Build:
- Contextual conversation inbox/thread for authorized participants, text messages, timestamps, unread state, report/block and clear loading/error; notification inbox/read/action, actionable recall warnings. Use polling/refresh without paid integration unless approved.
- Volunteer availability/calendar, task schedule, capacity & conflict feedback; approved public pickup point browsing/map and admin proposal review; exact public point only when authorized. Backup candidates/reassignment UI with before/after pickup distinctions and fair allocation explanation. Assisted needs for verified partner, safe minimal metadata.
- Recurring partners/donations UI cadence, pause/resume/end; each occurrence drafts re-entered quantity/safety/time, never auto-published. 
- QR handover UI with user-initiated camera if supported and manual PIN fallback; encode only one-time opaque token; status from server, no offline success, no address.
- Installable PWA manifest/icons, service worker caching only explicit public shell/assets, offline fallback, online indicator; exclude API/private/auth/map tiles, do not cache stale availability as actionable; no offline state mutation. Ensure update safety and service worker disabled/unregistered in development where needed.
- Tests: messaging unauthorized/error, alerts, schedule conflict, recurrence fresh fields, map fallback, offline claim/approval blocked, QR/PIN fallback and keyboard/mobile. Test actual API after backend merge and actual PWA installation/offline behavior on supported browser; note unsupported permission/install behavior. 
Handoff coordination/jihad/p04.md; actual test evidence, fixture off for integration, PR/SHA. Don't edit backend or lockfiles.

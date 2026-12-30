# Orpon — Interface & UX Specification

Owner: Jihad (presentation and browser tests); backend data and permissions from Naim contracts. English only. The experience is not a copy of any existing app. Use original coherent design.

## Design system
Warm, useful, human, community-focused. Main palette dark forest green/cream with neutral grays and high contrast; clear orange/red for caution and expiry, accessible status colors with textual labels. Use modern sans-serif font, clear hierarchy, generous spacing, responsive cards, real meaningful stock/owned or generated illustrations only if available with license/disclosure; prefer simple imagery and iconography over filler. No fabricated ratings, badges, decorative vanity metrics or fake claims. Tailwind and lightweight local components; avoid oversized UI kits. Shared components for button, form fields, card, status pill, dialog, toast, empty state, skeleton, pagination, map/list toggle, confirmation and QR/PIN fallback. Mobile-first; keyboard access, focus indicators, labels, appropriate ARIA, contrast, readable errors and reduced motion. Do not rely on color alone.

## Routes and content
Jihad may choose exact App Router groups while preserving stable public routes below. All app links work; no placeholder dashboards that look complete. Private pages require auth; role-specific actions gated by server-provided capabilities; server still enforces permissions.

| Public routes | UI |
|---|---|
| / | Concise mission and SDG 17 partnership story, meaningful actions Explore / Donate / Join as partner; confirmed aggregate metrics only with demo label |
| /explore | Food/items tabs, filters, cards, map + list, coarse location, availability and food cutoff; search and fallback |
| /donations/[id] | Description, category/unit, safe status, availability, pickup area; authorized Claim CTA, warning and allergens; no private address |
| /needs | Need list, category/urgency/deadline, no beneficiary identity |
| /partners | Verified organization directory, capability and area; formal request from eligible role |
| /campaigns and /campaigns/[id] | Targets and progress; pledged versus confirmed clearly separated; joint contribution and participants |
| /impact | Aggregate partnership + redistribution outcome, measured vs synthetic explanation |
| /about or /safety | Policy, allowed/prohibited, demo limitations and privacy |
| /docs | Public competition docs content supplied by Naim; demo-only credentials for every active role, setup, disclosures, limitations, test commands |
| /login, /register | Accessible auth, demo sign-in guidance/link; no privileged self-approval |

| Protected routes | UI |
|---|---|
| /portal | Role-aware overview/active org switch, links/actions; no duplicate dashboards |
| /portal/profile, /portal/verification | User profile, role application, verification status and minimal safe inputs |
| /portal/organizations | Organization creation/overview/capacity/membership |
| /portal/donations/new, /portal/donations | Food/item branching form, review, my donations/edit/cancel, actual availability and status |
| /portal/needs/new, /portal/needs | Create needs and view my needs/matches/assisted request |
| /portal/claims | Incoming and my claims, quantity approval, rejection/timeout, status and authorized pickup |
| /portal/partnerships | Incoming/outgoing requests, accept/reject, purpose, responsibilities, activity/history, recurrence |
| /portal/campaigns/new, /portal/campaigns | Create targets, invites/join, pledge vs contribution record |
| /portal/tasks | Available tasks, self-pickup, schedule, volunteer accept/pickup/delivery, status and safety checks |
| /portal/availability | Volunteer slots and capacity |
| /portal/handover/[id] | PIN/QR if implemented, stage, separate confirmation, replay/expiry feedback |
| /portal/messages | Context-bound conversation list, text chat, unread/report; no arbitrary contact/address scraping |
| /portal/notifications | Inbox, read/action link, recall warnings |
| /portal/analytics | Role-specific impacts; business waste records/trends; export when available |
| /portal/sponsor | In-kind support dashboard only, no currency/payment controls |
| /portal/admin | Verification, users, moderation, reports, recall, pickup point review, audits |
| /offline | Public-safe fallback with connection status, never show stale stock as claimable |

## Product-specific interactions
- Listing form distinguishes food source, food data, non-food condition; food preparation/storage/allergens required as policy dictates. Customer plate leftovers automatically prohibited; home-cooked food restricted real-world capability, synthetic demo label. Explain reasons, not judgment. No "100% safe" badges or auto-generated expiry.
- Claim modal shows available quantity and unit; request is not confirmed reservation. Re-fetch after 409/expiry. Display approved value and deadline from server. Partial allocation and rejection states explicit. No duplicate submit.
- Match suggestions display reason and estimate label; map/list both work. Private home/beneficiary locations approximate. If tiles fail, list and area filter remain usable. Do not show fake real-time route.
- Partnership workflow makes collaboration tangible: explicit purpose, responsibilities, approval, activity, campaign progress. Multi-partner campaign screen visually separates pledges from actual delivery.
- Self-pickup and volunteer handover clearly distinct; receiver confirm only when authorized. Rejected unsafe food cannot complete delivery. Show recall alert prominently with safe next action.
- Notifications and messages only to authorized context participants; messaging unavailable state explicit. Never expose private identities in public view.
- AI assist is opt-in draft generation from facts; editable and optional, no guessed allergens/safety. Manual fallback button.
- PWA install prompt when supported; label offline read-only. Service worker excludes all API, private responses, auth and map tiles; mutations disabled offline. Camera permission only for QR if user initiates; PIN fallback.
- Reporting/verified dashboards use actual backend totals and synthetic label; no random charts; distinguish units; no impact claim without confirmation.
- Error UI: loading, empty, permission denied, validation field errors, stale/conflict, expiry, provider unavailable, offline, retry; screen-reader usable. No silent fixture fallbacks in deployed demo.

## Frontend test approach
Consume shared contracts; write typed client adapter (same-origin) with explicit request errors. Local fixture adapter only under test/development flag and visible banner; production must refuse/ignore fixture mode. Use tests against real seeded staging for end-to-end. Build UI without depending on remote AI, map traffic or role passwords hardcoded into app logic.

## Demo storyboard (<=3:00)
0:00–0:25 Problem: fragmented cooperation; Orpon, SDG 17 target 17.17.
0:25–0:50 Partnership request/accept, partner capacity and campaign goal.
0:50–1:55 Live donor listing -> match -> claim -> separate handover -> confirmed campaign progress; distinct test accounts; sample data label visible.
1:55–2:20 Non-food item from individual/Need Board or approved household demo, safety rejection/expiry or backup.
2:20–2:45 Shared impact, practical operations, in-kind support, limitations.
2:45–3:00 Finish, accessibility and disclosure. Do not show unimplemented/simulated operations as actual.

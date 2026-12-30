# Orpon — Final Feature Specification v1.0

**Status:** Approved product scope, project renamed to Orpon by user; implementation-ready functional requirements, subject to safety/legal operational validation.  
**Project:** Orpon (working name) | **Domain:** C – SDG 17 | **Target:** 17.17  
**Platform:** English-only responsive web portal with installable PWA.  
**Development:** Spec-driven AI development with Codex; free-tier-first.  
**Competition:** SEU CS SPARK 2026 preliminary round, 24-hour build window.  
**Scope policy:** All features explicitly selected by the user are included in the product scope. Must items make up the minimum coherent MVP; Should items are selected or recommended enhancements, prioritized after the end-to-end MVP passes. Selection does not prove that all features can be delivered in 24 hours.

## 1. Product purpose and success criteria

Orpon enables individuals, food businesses, NGOs/community organizations, volunteers and in-kind sponsors to coordinate surplus resources, needs, logistics and shared outcomes. Food rescue is the flagship use case; non-food reuse and collaborative campaigns extend the same platform. The problem is fragmented cross-sector coordination, not just a lack of donation listings. The SDG 17 alignment is effective civil-society and cross-sector partnerships (Target 17.17).

A successful core demonstration completes a real persistent workflow across multiple accounts: verified organizations form a partnership; a need/campaign is published; businesses or approved household donors contribute; eligible recipients are recommended; a claim is approved and reserved without overselling; pickup and handover are confirmed by distinct authorized parties; verified contribution and partnership metrics update. A second flow demonstrates individual non-food sharing. A third demonstrates expiry, rejection or failed pickup and safe reassignment.

## 2. Locked scope and design decisions

| Decision | Specification |
|---|---|
| Food donors | Verified food businesses and individuals, including a restricted approved home-cooked-food workflow |
| Food receivers | Registered individuals and verified NGO/community partners; direct individual claiming permitted subject to eligibility |
| Non-food donors/receivers | Individuals and organizations |
| Partnerships | Formal request, acceptance, purpose, capabilities, status and activity history |
| Campaigns | Multi-party campaigns included in MVP |
| Logistics | Self-pickup and volunteer-assisted pickup/delivery |
| Matching | Automatic recommendations plus human approval; no automatic safety bypass |
| Language | English only; Unicode names supported |
| Location | Interactive map plus list and accessible area-based fallback |
| Financial transactions | None: no monetary fundraising, payments, payouts, fees or commissions |
| PWA | Installable; safe offline read-only experience, no offline state-changing claims |
| Messaging | In-platform context-specific conversations |
| Selected enhancements | Backup/reassignment, recurring donations and partnerships, volunteer availability, fair allocation, batch recall, restaurant waste analytics, impact export, public pickup points, QR handover, sponsor dashboard, AI-assisted listing |

## 3. Roles and authority model

A user has one account and may have multiple approved roles. Organizations are separate entities from user accounts. Membership and roles are validated server-side; a user cannot self-assign privileged roles.

| Actor | Authorized capabilities |
|---|---|
| Guest | Browse public-safe listings, campaigns, partner directory and aggregate impact; no claiming or private data |
| Individual | List allowed non-food and eligible household food, post needs, request/claim eligible food or items, communicate with participants, confirm handover |
| Verified Food Business | Manage food/non-food donations, approve claims, join partnerships/campaigns, schedule recurring donations, view own analytics |
| Verified NGO/Community Organization | Publish food/resource needs and capacity; request/receive food; create campaigns; form partnerships; record assisted needs; confirm receipt |
| Volunteer | Manage availability; accept eligible tasks; verify pickup/handover and report failed delivery; no unrelated beneficiary information |
| Sponsor (verified organization) | Offer and track non-monetary support such as transport capacity, packaging, equipment, storage or venue access; participate in partnerships/campaigns |
| Admin | Review verification, moderate listings/messages/reports, approve pickup points, suspend access, review incidents and audits; no blanket bypass of safety |

A trained food reviewer/handler permission is assigned only to authorized qualified personnel, not automatically granted by volunteer or admin status. Admin verification of an account is distinct from food eligibility. In demo mode reviewer data is synthetic and labelled.

## 4. MoSCoW requirements

### Must Have (M) — core release gate

| ID | Requirement | Functional acceptance |
|---|---|---|
| M01 | Account management and RBAC | Register, login, logout, profile, role selection/application, organization profile, approved roles, demo identities. Unapproved or suspended roles cannot perform restricted actions. Direct API requests enforce the same permissions as UI. |
| M02 | Verification | Review individual food-donor applications and business, NGO, volunteer and sponsor applications where applicable; submit minimal supporting details, approve/reject with reason, verification states, badges, service area and suspension. Public badge states precisely what was checked. No real NID or real private document required in hackathon demo. |
| M03 | Food donation listings | Create/edit/cancel/view history; source (business, household prepared, packaged, produce), food name/photos, quantity/unit, ingredients/allergens, preparation or packaging date, expiry where relevant, storage and temperature history, packaging/contamination declaration, pickup window/location, batch ID and review. Reject prohibited or incomplete batches; show remaining quantity and expiry. |
| M04 | Non-food resource listings | Individuals/organizations post photo, category, description, condition, quantity, pickup arrangements and optional availability deadline; edit/cancel, approve/reject requests, handover and history, report unsuitable items. No payments. |
| M05 | Need Board | Individuals/organizations post resource category, quantity, urgency, required-by date, coarse location; permitted partners can create privacy-preserving assisted needs. Track partial and complete fulfilment, close/cancel. Food claims and need posts are distinct. |
| M06 | Partnership Hub | Search/filter verified organization directory; share capabilities and needs; send, accept, decline or withdraw formal requests; purpose, responsibilities, active, paused/ended status and history. Both parties must consent; no follower-count substitute. |
| M07 | Collaborative campaigns | Authorized organizations create campaigns with objective, typed resource target(s), units, deadline; invite/join eligible partners; pledge, record contributions, track pledged/reserved/delivered totals and close/report progress. No money. Contribution counts only after confirmed delivery; avoid double counting across campaigns. |
| M08 | Matching engine | Rank eligible resources against needs and vice versa using compatible category, quantity, urgency, distance/ETA, pickup viability, receiving capacity and fairness. Explain recommendations; allow authorized manual approval/override with reason, without bypassing hard eligibility or available quantity. Rule-based; no AI dependency. |
| M09 | Claim/reservation | Registered individual or organization requests quantity; prevent duplicate/over-capacity claims; authorized donor approves/rejects; transaction-safe reservations, partial claims and timeout/cancellation; release only eligible uncollected quantity. No release that could make already-picked-up or recalled stock available. |
| M10 | Logistics | Self-pickup or volunteer assignment; eligible tasks, acceptance, schedule, pickup checks/confirmation, delivery status, one-time handover PIN or QR (QR in S07), independent receiver confirmation, failure/rejection and history. Prevent one volunteer accepting conflicting tasks. |
| M11 | Explore, search and map | Browse/search/filter donations, needs, campaigns and partners by category/location/availability; interactive map synchronized with list. Cluster or bound visible results; coarse public pins for private homes/beneficiaries only. No map dependency for essential task flow; provide text fallback. |
| M12 | In-app notifications | Match, claim, partnership, campaign, pickup reminder, delivery and expiry events; unread/read inbox; link to authorized entity; avoid duplicate notifications. Critical recall alerts cannot be silently dismissed as resolution. |
| M13 | Contextual messaging | Conversations linked to valid claim, partnership, campaign or logistics task; participants only, text messages with timestamps, unread state, report/block and moderation. No public sharing of private contact/address or open spam chat. |
| M14 | Trust, safety and incident handling | Report suspicious listing/commitment/harassment; reject unsafe food/item; food batch traceability; suspend offending listings/accounts; incident investigation, recall (M17), role-limited audit and privacy. No public beneficiary identity. |
| M15 | Role dashboards | Individual: donations/need/claims; business: offers/claims/partners/impact; NGO: needs/capacity/campaigns; volunteer: tasks; admin: verification/moderation/metrics. Sponsor dashboard specified in S10. |
| M16 | Verified impact | Count confirmed delivered food packages, food weight only if measured/declared with unit and basis, non-food units, fulfilled needs, active accepted partnerships, completed campaigns, successful/failed fulfilments, partner contributions and expiry/rejection. Distinguish synthetic from real evidence; never treat pledge or listing as delivery. |
| M17 | Food batch recall | Authorized reviewer/admin can quarantine/recall the entire affected batch, immediately stop claims and pickups, cancel pending eligible allocations, alert affected custodians and recipients through allowed channels, record disposition and incident resolution. Recalled stock never re-enters available inventory without documented authorized clearance and policy compliance. |
| M18 | PWA base | Installable on supported browsers, manifest/icons/HTTPS, responsive shell and offline fallback; no sensitive data in public caches and no offline approval, claim, confirmation or QR redemption. Show freshness and require connectivity for secure state changes. |
| M19 | Hackathon delivery quality | Public deployment, synthetic seeds and demo accounts for every implemented role; public /docs + README, role credentials, setup, tests, known limitations, AI/third-party disclosures; mobile/desktop accessibility, loading/error/empty states, security controls and <=3-minute demo video showing the same submitted build. |

### Should Have (S) — selected enhancements and high-value features

All user-selected enhancements below belong to the approved scope, not an unrequested future-only idea. They are second in execution order after the core works. If time runs out, final documentation must explicitly state which are incomplete.

| ID | Feature | Acceptance / dependency |
|---|---|---|
| S01 | Backup & reassignment | Timeout or pre-pickup failure releases eligible quantity, proposes next eligible recipient/volunteer; after pickup, reassign only within traceable custody and approved SOP. No reassignment if expired, recalled or storage history unknown. |
| S02 | Recurring donations | Donor defines recurrence, pickup slot and draft template; recurrence creates draft/reminder, not automatically a safe published batch. Each actual food batch needs fresh quantity, timestamps and review. |
| S03 | Recurring partnerships | Agreed recurring schedule and responsibilities; both partners consent to changes; pause/end; history and missed commitments. |
| S04 | Volunteer availability | Set working slots, service area, transport capacity and applicable training; assignments respect time overlap and capacity. |
| S05 | Fair allocation | Configurable priority and claim limits, recent fulfilment and unmet demand prevent repeated monopolization; explain and log overrides. Do not require people to publicly prove poverty; no protected demographic scoring. |
| S06 | Public pickup points | Admin-approved public/partner-managed pickup locations, hours, contact alias, accessibility and allowed resource types. Food pickup points must satisfy the operational SOP; no private home address leaks. |
| S07 | QR handover | Time-scoped, single-use random token tied to allocation and handover stage, server validation, role check, replay rejection; manual short PIN fallback, no address/PII embedded. |
| S08 | Restaurant waste analytics | Compare dated production, surplus, rescued and discarded quantities by unit/category; weekly trends, transparent calculation and descriptive insights; no invented forecast claims. |
| S09 | Impact report export | Export filtered organization/campaign aggregate reports as CSV or printable report; show period, metric definitions, confirmed vs pledged, synthetic data disclosure; authorized private reports only. |
| S10 | Sponsor dashboard | Verified sponsor profiles publish in-kind offers (vehicle, storage, packaging, venue, equipment); connect with campaign/partner request, record pledged and delivered in-kind capacity; no money, financial ledger or payments. |
| S11 | AI-assisted listing | Optional server-side provider creates editable description/category suggestions from user-entered inputs; explicit review before publication; no invented ingredients, allergens, timestamps, safety or expiry. No uploading private records to provider; graceful manual fallback on quota/error; disclose AI. |
| S12 | Reliability history | Visible aggregate on-time/fulfilment history, fair treatment of new partners, dispute review; do not imply guaranteed safety. |
| S13 | Donation receipts | Confirmation record with allocation/batch IDs, quantity, date and parties allowed to see it; no invented tax/financial certification. |
| S14 | Listing templates | Save repeated safe fields; re-enter time-sensitive and safety fields for each batch. |
| S15 | Organization team members | Invite authorized members, restricted permissions, revoke access, audit. |
| S16 | Assisted request interface | Verified handler registers pseudonymous or aggregate need, consent/authority and contact through organization; needs fulfilled without mandatory smartphone access. |

### Could Have (C) — optional only after selected scope

| ID | Feature |
|---|---|
| C01 | Historical demand forecasting with sufficient real data |
| C02 | Production planning suggestions beyond descriptive analytics |
| C03 | Multi-stop route optimization |
| C04 | Live task location tracking, opt-in and limited to active tasks |
| C05 | Web push notifications (in-app inbox remains baseline) |
| C06 | Email notices (optional free service) |
| C07 | Volunteer certificates and appreciation |
| C08 | Emergency campaigns with verified coordinators |
| C09 | Repair/reuse partners |
| C10 | Composting/recycling partner directory (not human food claims) |
| C11 | Environmental-impact estimates with explicit methodology |
| C12 | Bulk donation import, voice-assisted listing, multi-branch management |

### Won't Have (W) — explicit non-goals

- Redistributing plate leftovers/customer-returned exposed food, spoiled food, expired food, recalled food, unsafe/unknown-history food or unapproved high-risk foods for human consumption.
- AI food safety certification, diagnosis, or automatic guessing of safe consumption deadlines.
- Medicine, dangerous products, weapons, illicit or recalled products, unusable electronics, age-restricted items, and any other unsafe categories.
- In-app monetary donations, payment gateway, commissions, paid marketplace, financial sponsor fund collection or tax receipts.
- Mandatory NID collection, public personal addresses, public beneficiary identity or sensitive personal data.
- Paid SMS requirement, native mobile apps, blockchain, IoT sensors, nationwide fleet, general-purpose chatbot.
- English/Bangla bilingual translation in this release (English only by explicit user selection).
- Claim processing or food handover approval while offline.

## 5. Critical food eligibility and operational safety policy

**This is a software requirements policy, not a food safety certificate or local legal determination.** Real-world home-cooked food operations, direct prepared-food collection, donor registration/licensing requirements, permitted food categories, time/temperature thresholds, review authority, packaging, transport, recall and liability must be validated with Bangladesh Food Safety Authority requirements and a qualified food-safety professional before launch. Software approval is not proof of safe food.

### 5.1 Donor/source eligibility

| Food category | Policy |
|---|---|
| Untouched surplus from verified business | Eligible only with complete verified storage/handling data, packaging and reviewer checks under approved SOP |
| Unopened in-date commercially packaged food and suitable whole produce from households | Eligible under source-specific checks for packaging, contamination, expiry and appropriate storage |
| Freshly prepared home-cooked food | Supported in the specification and synthetic demo; restricted real-world capability requiring approved household donor, permitted category, complete preparation/storage/ingredient/allergen history, qualified review and safe supervised pickup arrangements; default disabled for real-world live use until SOP and permissions are validated |
| Consumer-exposed plate leftovers, opened food returned by customer, uncertain history, suspect/spoiled/expired/recalled items | Reject, do not publish/claim |
| Restricted high-risk or transport-sensitive food | Deny by default until explicitly allowed under validated SOP and equipped trained handlers |

- Donor profile approval never overrides batch review, missing data, contamination or expiry.
- Collect time, storage and handling data where relevant. Do not use one generic time threshold for all foods. WHO advises avoiding prolonged room-temperature holding of cooked food and maintaining safe temperatures; local SOP/category-specific rules control real implementation.
- Food batch cutoff is computed conservatively under configured approved policy using known time/temperature history; user-entered pickup time cannot extend it. Reject uncertain history and block if margin is insufficient for pickup, transport, receipt and intended distribution/consumption.
- If a temperature-controlled food requires equipment or training, match only qualified capable handlers. Re-check at pickup and handover; reject if evidence changes. The app must never advertise a batch as guaranteed safe.
- Eligible individuals may directly claim food. Direct prepared-food handover is restricted to validated authorized public/partner-managed pickup or approved delivery arrangements. Do not require a private home visit or disclose home coordinates. Low-risk household food can follow appropriate approved public handover procedures.
- A donor, individual, NGO or volunteer can flag concerns; trained reviewer/admin initiates quarantine/recall. Record all known custodians and authorized recipients. The platform notifies affected accounts but must not claim it can trace consumption outside the system.
- Hackathon demo uses synthetic foods, addresses, participants and timestamps. Any simulated inspection, temperature or regulatory approval is prominently labelled.

## 6. Core data and invariants

Conceptual entities only (database schema and API to follow): User, RoleGrant, Organization, Membership, Verification, FoodDonorReview, DonationListing, FoodBatch, Need, Capacity, Partnership, PartnershipEvent, Campaign, CampaignTarget, Contribution, Claim, Allocation, PickupPoint, Task, Availability, Handover, Incident/Recall, Notification, Conversation, Message, AuditEvent, ImpactEvent, SponsorOffer, Recurrence.

### Business rules

1. All mutable operations check authenticated actor, role, record ownership/membership, current state and server time.
2. Track offer/listing state independently from each allocation. Use integer or fixed-precision quantities with explicit units; compare only compatible units. No negative, excessive or double-counted quantities.
3. For each listing: offered quantity = currently available + reserved + in custody + confirmed delivered + quarantined-undelivered + permanently withdrawn/expired/rejected (mutually exclusive buckets). Quarantined units are not claimable; a recall of a previously delivered unit is recorded as an incident, not new inventory. Atomic transaction or database constraint prevents concurrent claims beyond availability.
4. Pending claim is not a completed reservation unless explicitly reserved by policy; approval atomically creates reservation. Reservation timeout cannot outlast donation cutoff.
5. Once picked up, quantity remains in tracked custody. It must not return to public availability on generic cancellation. Reassignment requires safety, traceability and authorized custody transfer.
6. Matching hard gates: active authorized account, valid category/source, unexpired non-recalled eligible offer, sufficient quantity, receiving capacity, trained/equipped handling if required, feasible timing and accessible pickup. Then rank by unmet need, feasibility, fairness and reliability. Manual overrides never bypass hard gates.
7. Need priority is self-declared initially; organization review can verify within consent. Avoid making sensitive personal data mandatory. Apply transparent limits; preserve reasonable access for new recipients.
8. Exact home addresses, private contact info and recipient locations are not public. Show approximate public pins; disclose approved handover location only to authorized participants when needed.
9. Recurrence creates draft or reminder, not a new batch approval. Campaign pledges do not increment delivery counts.
10. All confirmed handovers are idempotent; recipient and authorized donor/handler confirmations are separate; QR/PIN cannot be re-used; same actor cannot fabricate both sides. Admin corrections are documented and auditable.
11. Public impact must aggregate confirmed events without exposing identity; reports specify synthetic vs actual data, count/weight units, date range and definitions.
12. Sponsor support is in-kind only. No offline claims, financial transfers, AI safety decisions or undisclosed simulation.

## 7. State models

- **Organization verification:** pending -> approved/rejected -> suspended/reinstated.
- **Partnership:** requested -> accepted/declined/withdrawn; accepted -> paused/ended; authorized parties can agree to resume. Log all transitions.
- **Listing:** draft -> pending review (where required) -> published -> closed/cancelled/expired/quarantined/recalled. Availability derived from allocation quantities, not one global "reserved" flag.
- **Claim/allocation:** requested -> approved/reserved OR rejected/withdrawn; reserved -> assigned/scheduled -> picked up/in custody -> delivered/awaiting confirmation -> confirmed. Pre-pickup timeout/cancel releases eligible stock; post-pickup failure requires custody/disposition process.
- **Need:** open -> partially fulfilled -> fulfilled/closed/cancelled/expired.
- **Campaign:** draft -> active -> completed/closed/cancelled; contribution state pledge -> reservation/allocated -> delivered -> confirmed, or cancelled/rejected.
- **Food recall:** flagged -> quarantined/investigating -> recalled/resolved; no automated return to availability.

## 8. Recommended application pages

- **Public:** Home; Explore (Food / Items, map + list); Need Board; Partner Directory; Campaigns; Impact; About and Safety; /docs.
- **Account:** Login, Register, profile/settings, role/verification applications, organization profile.
- **Donations:** Create/Edit Food, Create/Edit Item, Listing Detail, My Donations, Claims/Reservations; batch details and incident action.
- **Needs:** Post Need, My Needs, Matches, claim details.
- **Partnership:** Directory, request inbox, active relationships, purpose/responsibilities/history, recurring schedule.
- **Campaign:** Create, detail, contributions, participants and progress.
- **Logistics:** Tasks, availability, public pickup points, task detail, pickup/handover PIN/QR, history.
- **Communication:** Notifications, authorized conversations.
- **Dashboards:** Individual, Business/Waste Analytics, NGO/Capacity, Volunteer, Sponsor, Admin; impact report/export.
- **Admin:** Verification, users/roles, listings, pickup points, reports/recalls, audit and aggregates.
- **PWA:** Install prompt when supported, secure offline fallback and connectivity indicator.

Navigation is role-aware and English-only. Mobile flows must work without a map, QR camera, or paid API; provide keyboard accessible inputs, list and PIN fallback.

## 9. Non-functional requirements

- **Security:** server-side authorization, validated payloads, secure sessions/password handling, CSRF protection where applicable, rate limits, private uploads, safe text rendering, no secrets/client-visible AI keys, dependency checks; prevent IDOR, injection, quantity race conditions and replay.
- **Privacy:** minimize data; no real private personal data in hackathon; authorized access to messages, claims, evidence and pickup details; redact logs/exports, no sensitive persistent PWA caching; retention/delete policy in production.
- **Reliability:** transaction-safe reservations and idempotent transitions, server-enforced expiry on every request even if scheduled cleanup is delayed, deterministic matching, explicit errors and retry on transient failure.
- **Performance:** paginate lists, cache only public-safe data, efficient indexes/queries, compress/limit images, avoid fetching everything on map; responsive on mobile and desktop.
- **Free-tier-first:** map provider and tiles selected later with attribution/licensing and usage limits; area/list fallback; no paid route/geocoding dependency. AI optional, server-side, quota-aware and manual fallback. Operational costs (containers, transport, staffing) are not implied to be free.
- **Maintainability:** modular boundaries for accounts, partnerships, campaigns, inventory, matching, claims, logistics, safety, messaging and analytics; documented contracts and clean architecture; no hidden demo-only bypass.
- **Observability:** audit state transitions/actor/event/time, operational errors and aggregate metrics without private payload leakage.
- **Reproducibility:** deterministic synthetic fixtures and repeatable tests; clean build and setup instructions; lock dependencies.

## 10. Minimum acceptance test matrix

| Test | Expected result |
|---|---|
| T01 unauthorized API / IDOR | Access denied for unrelated user and role |
| T02 household cooked food unapproved | Cannot publish/claim in real mode; restricted workflow available for approved simulated demo |
| T03 invalid source/plate leftovers/unknown storage | Reject listing; no matching/reservation |
| T04 expired or recalled listing | Immediately non-claimable even if cleanup job delayed |
| T05 simultaneous requests for finite quantity | Atomic allocation never exceeds available amount |
| T06 partial fulfilment | Correct listing/need/campaign quantities and statuses |
| T07 unauthorized/manual override | Cannot bypass safety, capacity, expiry, quantity or role gates |
| T08 reservation timeout before pickup | Release only eligible uncollected amount; notify/recommend backup as configured |
| T09 failed delivery after pickup | Tracked custody; no silent inventory release |
| T10 QR/PIN replay/wrong user | Reject; successful handover counted once |
| T11 donor/receiver independent confirmation | Donor alone cannot claim completed delivery |
| T12 accepted vs rejected partnership | Only active eligible partnership appears; actions logged |
| T13 pledged vs delivered campaign | Actual progress updates only on confirmed contribution, not pledge |
| T14 recurring food template | Each occurrence requires fresh batch data and review |
| T15 volunteer schedule conflict | Disallow overlapping assignment; verify capacity |
| T16 privacy/map | Public results show coarse locations, no home address or beneficiary identity |
| T17 messaging | Non-participant cannot read/send; reporting and authorization enforced |
| T18 recall | Stop claims/pickups, notify affected actors, record disposition |
| T19 fair allocation | Rank/cap repeated claims per policy; reason surfaced; no protected attributes |
| T20 AI provider unavailable | Manual entry remains functional; no invented safety info |
| T21 sponsor offer | Tracks in-kind offers/commitments only; no payment flow |
| T22 offline PWA | Public-safe fallback; no claim/approval/handover state change or stale availability confirmation |
| T23 impact export | Correct scoped aggregates and synthetic-label distinction |
| T24 demo deployment | Public HTTPS, demo logins all roles, docs, responsive flows and same submitted commit |

## 11. Phased execution gate (not a fixed technology stack)

1. Foundation: account/RBAC, data model, synthetic seed, organization verification, responsive app shell, test harness.
2. Core safety/inventory: food and item listings, needs, expiry, claim transaction, handover, incident/recall.
3. SDG 17 flagship: partner requests, active relationships, campaigns, contributions, shared capacity, matching and impact.
4. Coordination: maps/list, messaging, notifications, volunteer tasks, dashboards and PWA.
5. Selected enhancements: backup and recurrence, availability, fairness, public points, QR, waste analytics/export, sponsor dashboard, AI-assisted listing. Prioritize complete working paths rather than stubs.
6. Quality and submission: integration/security tests, accessibility, mobile/desktop, public deployment, demo accounts/seed, /docs, demo video, exact commit and disclosure. Any incomplete selected feature is documented transparently.

All product features, even selected Should items, are part of the intended approved scope. A 24-hour hackathon cannot guarantee complete production readiness. Reserve time for reliable deployment/testing and the official cutoff.

## 12. Explicit limitations and implementation assumptions

- Home-cooked food and direct individual claiming are deliberately expanded from the earlier business/NGO-only proposal; the restrictions above are conservative safety decisions. No real cooked-food rollout without validated local SOP.
- Sponsorship is non-financial/in-kind, as selected. External sponsor relationships can be represented, but money is not collected or managed by Orpon.
- The exact tech stack, data schema, API endpoints, AI provider, maps provider, food-policy parameters, fair allocation weights and hosting are not yet locked; set these in subsequent specifications. Use free, generally available dependencies with fallback and disclosed usage.
- A partnership means accepted collaboration on a purpose/responsibility, not verified legal contract. No actual partnership or impact is claimed by a synthetic demonstration.
- Hackathon checklist (user-supplied SEU CS SPARK 2026 preliminary-round checklist) requires building from scratch within the round, progressive commits, no prohibited existing code reuse, AI and third-party disclosures in README and /docs, synthetic data, demo credentials, public HTTPS deployment, <=3-minute video and no post-cutoff edits. Official booklet/notices and rulebook remain authoritative.
- Reference guidance: UN SDG Target 17.17 (https://sdgs.un.org/goals/goal17); WHO Five Keys to Safer Food (https://www.who.int/docs/default-source/food-safety/five-keys-to-safer-food-poster/5keys-en.pdf); FDA retail food donation guidance (https://www.fda.gov/food/retail-food-industryregulatory-assistance-training/key-steps-donating-food-retail-food-establishments), an international reference rather than Bangladesh law; BFSA Food Business Operator database (https://fbo.bfsa.gov.bd/). Production legal/operational eligibility has not been independently resolved.

## 13. Next specification artifacts

After approval of this baseline: detailed functional/user stories and acceptance criteria, Business Rules, Architecture, Database, API, UI/UX, Security, Test, Implementation Plan, Deployment, and AGENTS.md/Codex master prompt. Do not silently change approved scope during technical design; log changes and obtain user approval for significant scope, safety or cost tradeoffs.

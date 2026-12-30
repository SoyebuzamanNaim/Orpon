# Orpon — API Contract v1 (frozen design baseline)

Naim owns all generated TypeScript/Zod schemas in src/contracts and route handlers. Jihad consumes these contracts and must not edit them. Base route /api/v1. Freeze the relevant endpoint schemas in a small Naim-only contract commit on main before parallel work for that phase; any divergence requires a reviewed contract change request, new contract revision and both branches synchronized. This table establishes endpoint semantics; the typed phase contract includes exact required/optional fields and enum literals and is the executable source of truth. Do not invent competing endpoint paths.

## Conventions
- JSON success: { "data": ..., "meta": { "requestId": "...", "nextCursor": "..." } }; meta optional except list pagination/request trace as appropriate. Mutations return new entity DTO, not a fake success.
- JSON errors: { "error": { "code": "VALIDATION_ERROR", "message": "Safe user-facing message", "fieldErrors": { ... }, "requestId": "..." } }.
- HTTP 400 invalid payload, 401 unauthenticated, 403 disallowed action, 404 absent OR hidden resource when appropriate, 409 conflicting state/reservation/replay, 410 expired where appropriate, 422 ineligible input, 429 rate limited, 503 provider/backend unavailable.
- UUID identifiers, ISO UTC timestamps, numeric quantities with explicit unit and precision. Enum strings uppercase and documented in Zod. Server timestamps authoritative. IDs and actor fields derived or verified, never trusted blindly. List pagination via cursor/limit (bounded), query filter; never return private columns by default.
- Writes with quantity/state consequences accept a validated Idempotency-Key scoped to actor/action/entity. Conflict error should let UI refetch state. Same-origin cookie session; verify authentication and membership per request. Use no-store for private/user-specific data. For multipart upload limit MIME, size and authorized storage path; no arbitrary remote URL import.
- Public DTO vs private DTO distinct. Coarse area and approximate pin public; exact approved handover point and contact alias only for authorized participants. Verification evidence, incident details, private messages never in public DTO.
- Common DTOs: SessionDTO { userId, displayName, roles, memberships[], capabilities[], demoMode }; PublicOrganizationDTO { id, name, type, area, capabilities, verificationState }; ListingDTO { id, kind, title, category, unit, availableQuantity, status, area, publicPin, pickupWindow, cutoff?, synthetic }; NeedDTO { id, kind, category, unit, targetQuantity, fulfilledQuantity, urgency, deadline, area, status }; ClaimDTO { id, listingId, requestedQuantity, allocatedQuantity?, state, reservationExpiry?, needId?, campaignTargetId? }; TaskDTO { id, allocationId, method, stage, assignee?, schedule, eligibleActions[] }; PartnershipDTO { id, requesterOrgId, recipientOrgId, purpose, responsibilities, state }; CampaignDTO { id, title, objective, organizer, deadline, targets[], participantCount, pledged, reserved, confirmed, status }; ImpactDTO { period, units[], confirmedEvents, activePartnerships, fulfilledNeeds, campaignProgress, synthetic, definitions }. Private DTOs add fields only as authorized.
- Common pagination { data: [DTO], meta: { nextCursor: string|null } }. Input actions are discriminated unions. On conditional actions return allowed actions computed by server, not UI guess.
- Auth role flags and feature availability come from server; no role supplied in auth body can grant approval.

## P1 endpoints — Foundation
| Method | Path | Input / purpose | Result |
|---|---|---|---|
| POST | /auth/register | displayName, email, password; no privileged role grant | Session or verification-required state |
| POST | /auth/login | email, password | SessionDTO; auth cookie |
| POST | /auth/logout | none | session cleared |
| GET | /me | validated session | SessionDTO |
| PATCH | /me/profile | displayName, coarse area, optional safe fields | private profile DTO |
| POST | /verification-requests | requested role/org/donor class, allowed evidence | own pending request |
| GET | /verification-requests | own requests | paginated DTOs |
| POST | /organizations | name, type, capabilities, coarse area | pending organization, membership |
| GET | /organizations | approved public directory, search/filter | public DTO list |
| GET/PATCH | /organizations/{id} | public read / authorized update | scoped DTO |
| GET | /admin/verifications | authorized queue filters | restricted list |
| POST | /admin/verifications/{id}/decision | APPROVE/REJECT/SUSPEND + reason | reviewed state, audit |
| GET | /admin/users | authorized admin list, no secrets | restricted user DTO |
| POST | /admin/users/{id}/actions | SUSPEND/REINSTATE, reason | state and audit |

## P2 endpoints — Resource rescue
| Method | Path | Input / purpose | Result |
|---|---|---|---|
| GET | /donations | kind, category, area, public bbox, pagination, availability | public ListingDTO list |
| POST | /donations | discriminated kind FOOD/ITEM; core fields, source, item condition or food data | scoped draft/review/published DTO |
| GET/PATCH | /donations/{id} | public-safe read / donor-only edit | scoped DTO |
| POST | /donations/{id}/actions | SUBMIT, PUBLISH, CANCEL, REJECT as authorized; reason | validated state |
| GET | /me/donations | own listings, filters | scoped list |
| POST | /donations/{id}/food-review | trained reviewer check, timestamps, policy, decision | reviewed batch, not safety guarantee |
| GET/POST | /needs | public-safe search / kind, qty, unit, urgency, deadline, area | DTO / created need |
| GET/PATCH | /needs/{id} | safe projection / owner edit | scoped DTO |
| POST | /needs/{id}/actions | CLOSE/CANCEL | new state |
| GET | /me/needs | actor/org scope | scoped list |
| GET/PATCH | /organizations/{id}/capacity | authorized view/update category/unit/time capacity | capacity DTO |
| GET | /matches | needId or listingId (exactly one), filters | ranked eligible matches with reasons, assumptions |
| POST | /claims | listingId, qty, optional needId/campaignTargetId; method preference | pending ClaimDTO |
| GET | /claims | involved party scope, direction/status | scoped list |
| GET | /claims/{id} | participant scope | claim/allocation DTO |
| POST | /claims/{id}/actions | APPROVE/REJECT/WITHDRAW/CANCEL; approval quantity where allowed; reason | atomic claim/allocation transition |
| GET | /tasks | available (eligible volunteer) or my actor/participant scope | TaskDTO list |
| GET | /tasks/{id} | authorized participant | TaskDTO |
| POST | /tasks/{id}/actions | SCHEDULE, ACCEPT, CONFIRM_PICKUP, MARK_DELIVERED, CONFIRM_RECEIPT, REJECT, FAIL; stage-specific checks | validated transition |
| POST | /tasks/{id}/handover-token | stage, authorized issuer | short-lived token/PIN |
| POST | /tasks/{id}/redeem-handover | token/PIN, stage; eligible redeemer | idempotent confirmation |
| POST | /reports | targetType, targetId, category, reason | own report reference |
| GET | /admin/reports | moderator queue | restricted DTO |
| POST | /admin/reports/{id}/decision | MODERATE/CLOSE/SUSPEND, reason | audited state |
| POST | /food-batches/{id}/incident | reason, observed issue | incident; immediate deny if flagged per policy |
| POST | /food-batches/{id}/recall | authorized QUARANTINE/RECALL/RESOLVE, reason and disposition | recall outcome + affected allocations |
| GET | /admin/incidents | authorized queue | restricted incident DTO |

Food input includes source, ingredients, allergens, preparation/packaging or relevant date, storage history, storage method, packaging, handling declaration, pickup window/approved pickup point, quantity/unit. Do not accept donor-generated cutoff as authoritative. Prepared household mode is synthetic-only until approved production policy. For item input include condition and allowed category; no forbidden products.

## P3 endpoints — Partnerships & campaigns
| Method | Path | Input / purpose | Result |
|---|---|---|---|
| GET | /partnerships | participant organizations, state filters | PartnershipDTO list |
| POST | /partnerships | requesterOrgId, recipientOrgId, purpose, responsibilities | REQUESTED; not auto accepted |
| GET | /partnerships/{id} | authorized participant; public summary only if allowed | scoped DTO/history |
| POST | /partnerships/{id}/actions | ACCEPT, DECLINE, WITHDRAW, PAUSE, RESUME, END; reason/consent | new audited state |
| GET/POST | /campaigns | public list / authorized objective, organizer, targets[], deadline | CampaignDTO |
| GET/PATCH | /campaigns/{id} | safe detail / organizer update | scoped DTO |
| POST | /campaigns/{id}/actions | PUBLISH, JOIN, INVITE, CLOSE, CANCEL; participant as allowed | campaign/participation state |
| POST | /campaigns/{id}/contributions | targetId, donor org/user, listingId or pledge, quantity/unit | contribution PLEDGED or linked |
| GET | /campaigns/{id}/contributions | safe aggregate, participant scope details | contribution summary |
| POST | /contributions/{id}/actions | LINK_ALLOCATION, WITHDRAW etc. role/quantity checked | state, confirmed derived from handover only |
| GET | /impact | public aggregate date/filter | ImpactDTO, synthetic label |
| GET | /me/impact | authorized actor/org scope | ImpactDTO |
| GET | /dashboard | current session/active org scope | role-relevant metrics and actions |

## P4 endpoints — Coordination
| Method | Path | Input / purpose | Result |
|---|---|---|---|
| GET | /notifications | current recipient unread/filter | restricted list |
| POST | /notifications/{id}/read | recipient only | read status |
| GET/POST | /conversations | participant list / valid contextType & contextId | context-derived participants |
| GET/POST | /conversations/{id}/messages | participant read / text body | scoped message list / created message |
| POST | /conversations/{id}/report | abuse reason | report id |
| POST | /conversations/{id}/actions | MUTE/BLOCK as applicable, safe context policy | actor-specific preference, never disables safety notices |
| GET/POST | /availability | volunteer scope / slot, area, capacity, qualifiers | slot |
| PATCH/DELETE | /availability/{id} | owner; active-task conflict check | updated state |
| GET/POST | /pickup-points | public approved points / authorized proposal | scoped point |
| POST | /pickup-points/{id}/decision | admin review | checked point |
| GET/POST | /recurrences | owner scope / type, template, schedule | recurrence |
| POST | /recurrences/{id}/actions | PAUSE/RESUME/END/CREATE_DRAFT | fresh draft, no batch auto approval |
| GET | /claims/{id}/alternatives | authorized actor, eligible backup candidates | recommendations only |
| POST | /claims/{id}/reassign | allowed pre-pickup or supervised custody transfer | validated result; no recalled/expired release |

## P5 endpoints — Enhancements
| Method | Path | Input / purpose | Result |
|---|---|---|---|
| GET/POST | /organizations/{id}/waste-records | own business scope / date, quantities, unit, basis | record/list |
| GET | /organizations/{id}/waste-analytics | date range, compatible units | measured/declared trends, synthetic label |
| GET | /reports/impact-export | authorized report filter, format CSV | scoped CSV with definitions |
| GET | /allocations/{id}/receipt | authorized participant | confirmed receipt record |
| GET/POST | /sponsor-offers | search / non-monetary type, qty/unit/capacity and available time | in-kind DTO |
| POST | /sponsor-offers/{id}/actions | offer, accept, fulfill, cancel as roles permit | audited state |
| GET/POST | /listing-templates | owner scope / safe reusable fields | template DTO |
| POST | /listing-templates/{id}/create-draft | explicit fresh fields later | draft listing |
| POST | /ai/listing-draft | title, category hints, safe user-provided facts, no PII | editable suggested category/description or 503 with manual path |
| GET/POST | /organizations/{id}/members | authorized scope / invite safe demo account | member state |
| POST | /organizations/{id}/members/{memberId}/actions | revoke/change allowed role | audit |

Do not attempt to implement every optional endpoint before P2/P3 are stable. For a deferred Should/Could item, remove or hide its unavailable action and label in /docs; do not have dummy endpoint return false success.

## Contract freeze checklist
1. Naim updates relevant Zod input/output schemas and exported types, enum values, fixtures for documented success/error examples and contract revision under src/contracts; validates TypeScript and unit schema checks.
2. Main receives small contract-only commit before both phase branches are cut. Record commit SHA/version in GATES.md. Jihad imports shared schemas/types and uses test-only adapter until real endpoints merge.
3. If contract changes mid-phase, both pause affected implementation, agree in a written request, merge corrected contract, sync phase branches and update tests. No unilateral contract divergence.

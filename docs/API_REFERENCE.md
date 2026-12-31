# API Reference (`/api/v1/*`)

All 90 route handlers live under `src/app/api/v1/` (plus `src/app/auth/callback/route.ts`).

## Common Contract Rules

- **Authentication:** `HttpOnly`, `SameSite=Lax` cookie (`orpon-auth`), `Secure` when `APP_URL` uses `https://`.
- **CSRF Protection:** Every non-`GET` route enforces exact `Origin === new URL(APP_URL).origin` and rejects `Sec-Fetch-Site: cross-site`.
- **Idempotency:** Mutating endpoints accept `Idempotency-Key` (`[A-Za-z0-9_-]{8,128}`). Photo uploads require a UUID `Idempotency-Key`.
- **Body Limits:** JSON requests limited to `16 KiB`; photo uploads limited to `4 MiB` (`multipart/form-data`).
- **Success Envelope:** `{ "data": <payload>, "meta": { "requestId": "<uuid>", "nextCursor"?: "<uuid|null>" } }`
- **Error Envelope:** `{ "error": { "code": "<ErrorCode>", "message": "<text>", "fieldErrors"?: {}, "requestId": "<uuid>" } }`
- **Standard Error Codes:** `VALIDATION_ERROR` (`400`), `UNAUTHENTICATED` (`401`), `FORBIDDEN` (`403`), `NOT_FOUND` (`404`), `CONFLICT` (`409`), `EXPIRED` (`410`), `INELIGIBLE` (`422`), `RATE_LIMITED` (`429`), `BACKEND_UNAVAILABLE` (`503`).
- **Caching:** Private/dynamic routes return `Cache-Control: private, no-store`, `Vary: Cookie`, `X-Content-Type-Options: nosniff`. Anonymous `GET /api/v1/impact` returns `public, s-maxage=15, stale-while-revalidate=30` (`Vary: Cookie`).

## Endpoint Catalog

### Authentication & Current Session
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Public (rate-limited) | Register account (`.test` required in demo mode) |
| `POST` | `/api/v1/auth/login` | Public (rate-limited) | Sign in with email/password |
| `POST` | `/api/v1/auth/logout` | Any (JSON `{}`) | Clear local session & auth cookies |
| `GET` | `/auth/callback` | Public | Email verification callback |
| `GET` | `/api/v1/me` | Authenticated | Current user profile, roles, capabilities, memberships |
| `PATCH` | `/api/v1/me/profile` | Authenticated | Update display profile |
| `GET` | `/api/v1/dashboard` | Authenticated | Workspace summary counts |
| `GET` | `/api/v1/activity` | Authenticated | Scoped entity activity history |

### Organizations, Verification & Teams
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/organizations` | Public | Approved organization directory |
| `POST` | `/api/v1/organizations` | Authenticated | Create organization |
| `GET` / `PATCH` | `/api/v1/organizations/[id]` | Public / Owner | View or update organization |
| `GET` / `PUT` | `/api/v1/organizations/[id]/capacity` | Member | Manage receiving capacity |
| `GET` | `/api/v1/organizations/[id]/reliability` | Public | Aggregate reliability metrics |
| `GET` / `POST` | `/api/v1/organizations/[id]/members` | Member / Owner | List or invite staff |
| `POST` | `/api/v1/organizations/[id]/members/[memberId]/actions` | Invited / Owner | Accept or revoke membership |
| `GET` / `POST` | `/api/v1/verification-requests` | Authenticated | List or submit role/food-donor verification |

### Donations, Photos & Needs
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` / `POST` | `/api/v1/donations` | Public / Auth | Browse published listings / create draft |
| `GET` | `/api/v1/me/donations` | Authenticated | Owner's donations (incl. drafts) |
| `GET` / `PATCH` | `/api/v1/donations/[id]` | Public / Owner | View listing or replace draft (full payload) |
| `POST` | `/api/v1/donations/[id]/actions` | Owner / Authorized | `SUBMIT`, `PUBLISH` (non-food), `CANCEL`, `REJECT` |
| `POST` | `/api/v1/donations/[id]/food-review` | `FOOD_REVIEW` | Independent `APPROVE` / `REJECT` of food batch |
| `POST` | `/api/v1/donations/[id]/photos` | Owner (draft) | Upload image (`multipart/form-data` + UUID `Idempotency-Key`) |
| `GET` / `DELETE` | `/api/v1/donations/[id]/photos/[photoId]` | Public / Owner | Read WebP photo (or `307` sample redirect) / delete draft photo |
| `GET` / `POST` | `/api/v1/needs` | Public / Auth | Browse open needs / create need |
| `GET` | `/api/v1/me/needs` | Authenticated | Caller's needs |
| `GET` / `PATCH` | `/api/v1/needs/[id]` | Public / Owner | View or edit need |
| `POST` | `/api/v1/needs/[id]/actions` | Owner | Close/cancel/update need |
| `GET` | `/api/v1/matches` | Authenticated | Ranked rule-based resource matches for a need |

### Claims, Tasks & Handovers
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` / `POST` | `/api/v1/claims` | Authenticated | List caller claims / request claim |
| `GET` | `/api/v1/claims/[id]` | Participant | View claim details |
| `POST` | `/api/v1/claims/[id]/actions` | Participant | `APPROVE` (partial/full), `REJECT`, `CANCEL`, `WITHDRAW` |
| `GET` | `/api/v1/claims/[id]/alternatives` | Authorized | Ranked backup claims |
| `POST` | `/api/v1/claims/[id]/reassign` | Authorized | Request reassignment |
| `GET` | `/api/v1/tasks` | Authenticated | Assigned or available volunteer tasks |
| `GET` | `/api/v1/tasks/[id]` | Participant | Task details |
| `POST` | `/api/v1/tasks/[id]/actions` | Participant | `SCHEDULE`, `ACCEPT`, `MARK_DELIVERED`, `FAIL`, `REJECT` |
| `POST` | `/api/v1/tasks/[id]/handover-token` | Authorized Issuer | Issue single-use 8-digit PIN/QR (`PICKUP` / `RECEIPT`) |
| `POST` | `/api/v1/tasks/[id]/redeem-handover` | Authorized Redeemer | Redeem PIN with `safetyConfirmed: true` |
| `GET` | `/api/v1/allocations/[id]/receipt` | Authorized Party | Confirmed handover receipt |

### Partnerships, Campaigns & Impact
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` / `POST` | `/api/v1/partnerships` | Authenticated | List or request partnership |
| `GET` | `/api/v1/partnerships/[id]` | Party | View partnership & history |
| `POST` | `/api/v1/partnerships/[id]/actions` | Party | `ACCEPT`, `DECLINE`, `WITHDRAW`, `PAUSE`, `RESUME`, `END` |
| `GET` / `POST` | `/api/v1/campaigns` | Public / Org Member | Browse active campaigns / create draft |
| `GET` | `/api/v1/me/campaigns` | Authenticated | Draft & invited campaigns |
| `GET` / `PATCH` | `/api/v1/campaigns/[id]` | Public / Organizer | View or edit campaign |
| `POST` | `/api/v1/campaigns/[id]/actions` | Organizer / Partner | Publish, invite, join, close |
| `GET` | `/api/v1/campaigns/[id]/participants` | Public / Party | Participant roster |
| `GET` / `POST` | `/api/v1/campaigns/[id]/contributions` | Participant | List or record pledge/contribution |
| `POST` | `/api/v1/contributions/[id]/actions` | Authorized | Update contribution lifecycle |
| `GET` | `/api/v1/impact` | Public | Aggregate verified impact (anon `s-maxage=15`) |
| `GET` | `/api/v1/me/impact` | Authenticated | Personal/org impact |
| `GET` | `/api/v1/reports/impact-export` | Authenticated | Scoped CSV export (formula-neutralized) |

### Coordination, Enhancements & Admin
| Group | Routes |
| --- | --- |
| **Messaging** | `GET/POST /conversations`, `POST /conversations/[id]/actions`, `GET/POST /conversations/[id]/messages`, `POST /conversations/[id]/report` |
| **Notifications** | `GET /notifications`, `POST /notifications/[id]/read` |
| **Pickup Points** | `GET/POST /pickup-points`, `GET /me/pickup-points`, `POST /pickup-points/[id]/decision` |
| **Volunteer Availability** | `GET/POST /availability`, `PATCH/DELETE /availability/[id]` |
| **Recurrences & Templates** | `GET/POST /recurrences`, `GET/PATCH /recurrences/[id]`, `POST /recurrences/[id]/actions`, `GET/POST /listing-templates`, `GET /listing-templates/[id]`, `POST /listing-templates/[id]/create-draft` |
| **Sponsor & Waste Analytics** | `GET/POST /sponsor-offers`, `POST /sponsor-offers/[id]/actions`, `GET/POST /organizations/[id]/waste-records`, `GET /organizations/[id]/waste-analytics` |
| **AI Helper** | `POST /api/v1/ai/listing-draft` (Groq optional; 5 req/min/user advisory lock; `redirect: "error"`) |
| **Reports & Recall** | `POST /reports`, `POST /food-batches/[id]/recall`, `POST /food-batches/[id]/incident`, `GET /allocation-policy` |
| **Admin / Moderation** | `GET /admin/verifications`, `POST /admin/verifications/[id]/decision`, `GET /admin/users`, `POST /admin/users/[id]/actions`, `GET /admin/reports`, `POST /admin/reports/[id]/decision`, `GET /admin/conversation-reports`, `GET /admin/conversation-reports/[id]/messages`, `POST /admin/conversation-reports/[id]/decision`, `GET /admin/food-reviews`, `GET /admin/incidents`, `GET /admin/pickup-points`, `GET /admin/audit-events`, `PATCH /admin/allocation-policy` |

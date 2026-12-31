# Features & Workflows

## Actor Roles (Multi-Role per Account, Server-Enforced)

| Role | Capabilities |
| --- | --- |
| **Guest** | Browse public listings (`/explore`), needs (`/needs`), verified partners (`/partners`), active campaigns (`/campaigns`), aggregate impact (`/impact`), `/safety`, and `/docs`. No claims or private data. |
| **Individual** | List non-food items and eligible household food (with verification), post needs, claim resources, message task/claim participants, confirm handover receipt. |
| **Verified Food Business (`FOOD_BUSINESS`)** | Publish food/non-food surplus, approve/reject claims, join partnerships/campaigns, manage recurring donations & templates, view waste analytics. |
| **Verified NGO / Community (`NGO`, `COMMUNITY`)** | Declare receiving capacity, post needs and privacy-preserving assisted needs, create collaborative campaigns, form partnerships, confirm deliveries. |
| **Volunteer (`VOLUNTEER`)** | Manage availability slots & capacity, accept eligible non-conflicting delivery tasks, confirm pickup/delivery, report failures. |
| **Sponsor (`SPONSOR`)** | Offer **in-kind support only** (transport, storage, packaging, venue, equipment) — no money, payments, or financial ledger. |
| **Admin / Qualified Food Reviewer (`ADMIN`, `FOOD_REVIEW`)** | Review verifications, moderate reports & conversations, approve public pickup points, configure fair-allocation rules, suspend accounts, issue batch recalls, inspect audit events. Trained food-review permission is explicitly granted separately from general admin status. |

## Core End-to-End Workflows

### 1. Accounts, Organizations & Verification
- Cookie-based registration (`/register`), login (`/login`), logout, and email callback (`/auth/callback`).
- In demo mode (`ORPON_DEMO_MODE=true`), registration requires a synthetic `.test` email and a 12–128 character password.
- Users apply for roles and `FOOD_DONOR` verification (`/portal/verification`) using minimal fictional text (no real identity documents accepted).
- Organization owners invite staff via explicit consent acceptance and can revoke access (`/portal/team`).

### 2. Food Donation, Safety & Batch Recall
1. Food donors must hold an **approved `food_donor_reviews` record** for their exact `(user, organization, donor_class)`.
2. Prohibited sources (e.g., `CUSTOMER_PLATE_LEFTOVERS`), missing ingredients/allergens, expired `bestBefore`, `historyKnown: false`, or decimal quantities on counted units (`UNIT`/`PACK`/`PORTION`) are rejected server-side.
3. Saving a food donation always creates a **`DRAFT`**. Direct `PUBLISH` is blocked; donors must `SUBMIT` to **`PENDING_REVIEW`**.
4. An independent qualified reviewer (`FOOD_REVIEW`) approves or rejects the batch on `/portal/moderation`. Only approved batches transition to **`PUBLISHED`**.
5. **Whole-Batch Recall:** Authorized reviewers/admins can recall an entire batch (`food-batches/[id]/recall`), immediately setting the listing to `RECALLED`, moving pending claims to `QUARANTINED`, blocking further claims, and tracking disposition (`DISPOSE`, `RETURN_TO_DONOR`, `RETAIN_QUARANTINE`).

### 3. Non-Food Donations & Resource Photos
- Individuals and organizations list non-food items (`CLOTHING`, `BOOKS`, `FURNITURE`, `HOUSEHOLD`, `WORKING_ELECTRONICS`) with condition (`NEW`, `GOOD`, `FAIR`), quantity, coarse area, and an approved pickup point.
- Up to 3 still JPEG/PNG/WebP photos per draft (`≤ 4 MiB`, `≤ 16 MP`). Server validates magic bytes, strips EXIF/location metadata, resizes to max `1200×1200`, and stores bounded WebP output.

### 4. Need Board, Receiving Capacity & Explainable Matching
- Organizations declare per-category receiving capacity on `/portal/capacity` before claiming or matching as an organization.
- Rule-based matching (`/api/v1/matches`) ranks compatible listings against needs using resource/unit compatibility, urgency, straight-line distance estimate, pickup viability, capacity, and recent fulfillment history — with human-readable reasons (no AI dependency).
- Individual non-owners viewing public `/needs/[id]` see a privacy notice instead of owner-only recommendations.

### 5. Claims, Partial Reservations & Backup Reassignment
- Requesting a claim (`POST /api/v1/claims`) creates a `REQUESTED` record; it **never** reserves stock until the donor approves.
- Donors can approve partial quantities (`allocatedQuantity ≤ requestedQuantity`), atomically reserving inventory and preventing over-allocation.
- Pre-pickup cancellation releases uncollected reserved stock back to `availableQuantity`.
- `Find eligible alternatives` ranks eligible backup claims with fairness/capacity rationale for authorized reassignment.

### 6. Logistics, QR/PIN Handover & Custody
- Approved claims auto-create a pickup/delivery task (`SELF_PICKUP` or `VOLUNTEER`).
- Scheduling enforces collection windows inside `pickupWindow.start` and before `reservationExpiresAt`.
- **Two-stage independent confirmation (`/portal/handover/[id]`):**
  1. `PICKUP` stage: 8-digit short-lived single-use PIN + QR code issued and redeemed with explicit safety check confirmation.
  2. `RECEIPT` stage: separate independent PIN/QR issuance and receiver confirmation.
- Reusing a redeemed PIN returns `409 Conflict`. Early PIN issuance before the window opens returns `410`.
- Post-pickup failures keep stock quarantined/traceable and **never** auto-return stock to `availableQuantity`.

### 7. Partnerships & Collaborative Campaigns
- Formal mutual-consent partnerships (`requested` → `accepted`/`declined`/`paused`/`ended`) with full activity history.
- Multi-party campaigns (`/campaigns`, `/portal/campaigns`) keep **`Pledged`**, **`Reserved`**, and **`Confirmed`** totals strictly separated. Only independently confirmed handovers increment confirmed progress.

### 8. Messaging, Notifications & Moderation
- Participant-only conversations scoped to a claim, partnership, campaign, or task. Unrelated callers receive `404 Not Found`.
- Block/report controls feed `/portal/moderation` with restricted audit history.
- Deduplicated in-app notifications with persistent read state and prominent recall warnings.

### 9. Enhanced Features
- **Public pickup points (`/portal/pickup-points`):** Admin-approved points with hours, accessibility, contact alias, and food-allowed flag.
- **Volunteer availability (`/portal/availability`):** Time slots, area, and transport capacity with overlap checks.
- **Fair allocation (`/portal/moderation`):** Configurable active claim limits, daily confirmation caps, and recent fulfillment window.
- **Recurring donations & partnerships (`/portal/recurrences`):** Generates **fresh drafts** requiring new quantities, timestamps, and safety review (never auto-publishes food).
- **Listing templates (`/portal/templates`):** Reuses safe static fields; time-sensitive safety fields must be re-entered.
- **Restaurant waste analytics & CSV export (`/portal/analytics`):** Dated production/surplus/rescued/discarded records, weekly trends, and formula-neutralized CSV export (`GET /api/v1/reports/impact-export`).
- **Donation receipts (`/portal/receipts`):** Confirmation records with allocation/batch IDs and authorized parties (no tax/financial certification).
- **Sponsor in-kind dashboard (`/portal/sponsor`):** Practical support offers with recipient confirmation; zero currency/payment controls.
- **Optional AI listing helper:** Server-side Groq categorical style selector (`1` or `2`). Manual description writing always works when unconfigured or unavailable (`503`).

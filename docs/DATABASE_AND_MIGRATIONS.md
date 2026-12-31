# Database & Migrations

Orpon uses **PostgreSQL 17** with **27 ordered SQL migrations** under `supabase/migrations/`. Applied migrations are immutable — every schema evolution adds a forward migration.

## Schema Isolation Model

- **`public` (35 tables):** Row-Level Security (RLS) enabled and direct table privileges revoked from `public`, `anon`, and `authenticated`. All client access routes through reviewed `security definer` RPCs (`set search_path=''`).
- **`orpon_private` (3 internal tables + helpers):** Never exposed to PostgREST or client roles (`allocation_policy`, `handover_tokens`, `idempotency`, plus internal helper functions such as `orpon_private.campaign_discovery` and `orpon_private.orpon_photos_before_delivery_url`).

## Core Tables by Domain

| Domain | Tables |
| --- | --- |
| **Identity & Orgs** | `profiles`, `role_grants`, `reviewer_permissions`, `organizations`, `organization_memberships`, `verification_requests`, `food_donor_reviews`, `audit_events` |
| **Rescue & Needs** | `listings`, `listing_photos`, `needs`, `receiving_capacity`, `claims`, `delivery_tasks`, `pickup_points`, `incidents`, `custody_dispositions`, `reports` |
| **Partnerships & Impact** | `partnerships`, `partnership_events`, `campaigns`, `campaign_targets`, `campaign_participants`, `contributions`, `impact_events` |
| **Coordination** | `conversations`, `messages`, `conversation_preferences`, `conversation_reports`, `notifications`, `volunteer_availability`, `recurrences` |
| **Enhancements** | `waste_records`, `sponsor_offers`, `listing_templates` |
| **Internal (`orpon_private`)** | `allocation_policy`, `handover_tokens`, `idempotency` |

## Key Indexes (22 Explicit)

- **Discovery & Listing:** `listings_explore(status,category,cutoff,id)`, `listings_donor(donor_user_id,id)`, `needs_discovery(status,category,deadline,id)`, `organizations_directory(verification_state,type,id)`, `listing_photos_listing(listing_id,state,id)`
- **Integrity (Unique):** `claims_one_open(listing_id,requester_user_id)`, `incident_active(batch_id)`, `partnership_active_pair(least(requester_org_id,recipient_org_id), ...)`, `verification_one_pending(requester_user_id,target)`
- **Workflows & Queues:** `claims_inventory(listing_id,state,reserved_until)`, `claims_need(need_id,state)`, `contributions_target(target_id,id)`, `messages_context_time(conversation_id,created_at,id)`, `notifications_recipient(recipient_id,id)`, `tasks_assignee(assignee,schedule_start,schedule_end)`, `volunteer_slots(volunteer_id,starts_at,ends_at)`, `audit_entity(entity_id,created_at)`

## Public RPC Entrypoints

| RPC | Purpose |
| --- | --- |
| `public.orpon_foundation` | Auth profile, organizations, verifications, admin user actions |
| `public.orpon_rescue` | Donations, needs, matches, claims, tasks, handover tokens, recall, reports |
| `public.orpon_partnerships` | Partnerships, campaigns, contributions, aggregate impact |
| `public.orpon_coordination` | Messaging, notifications, availability, pickup points, recurrences, backups |
| `public.orpon_enhancements` | Waste analytics, sponsor offers, templates, team invites, receipts, `authorizeAi` |
| `public.orpon_completion` | Activity history, audits, food review queues, campaign discovery, moderation |
| `public.orpon_photos` | Photo upload authorization, reservation, completion, read & delete |

## Running Database Tests (pgTAP)

`tests/db/` holds **22 pgTAP SQL assertion files (286 assertions)**. Run against a clean disposable local stack:

```sh
npm run db:reset:local
npm run test:db
```

> **Note:** `tests/db/002_foundation.test.sql` and several sibling tests assume an unseeded database. Always run `npm run db:reset:local` before `npm run test:db`, then re-seed with `ORPON_ALLOW_DEMO_SEED=true npm run seed:demo` for manual UI testing.

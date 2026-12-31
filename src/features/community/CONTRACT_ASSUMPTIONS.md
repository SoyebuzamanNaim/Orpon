# Executable contracts and integration boundaries

All presentation adapters consume the shared Zod contracts in `src/contracts/`.
The P5 proposals have been removed. Successful responses are validated before the
UI announces a saved change. Missing services produce a visible error; no
production fixture or successful fallback is substituted.

- Foundation uses cookie sessions, scoped profile reads, approved capabilities,
  owner/staff membership and explicit invitation consent.
- Rescue uses atomic claims, current server eligibility, separate pickup/receipt,
  inventory buckets and participant-only records. Owner edit projections preserve
  organization, pickup-point and assisted-request settings.
- Partnerships and campaigns use mutual consent, server search, private draft
  discovery, a scoped organization roster and independently confirmed progress.
- Coordination uses participant-derived conversations, persistent notifications,
  approved pickup points with category allowlists, availability, qualified food
  handlers, recurrence reads/actions/history and ranked pre-pickup backups.
- Enhancements use the exact waste `from`/`to` and weekly-unit/basis projections,
  required report scope, confirmed receipts, recipient-confirmed in-kind offers,
  safe reusable templates and categorical optional AI suggestions.
- Photos use a bounded multipart route, private Storage policies and server-side
  re-encoding to remove metadata. Only completed photos appear publicly. Pending
  or interrupted uploads remain removable by an authorized donor.
- Activity history is participant-scoped. Global audit and reported-message
  access require administrator authority. Public DTOs do not expose beneficiary
  identities, private contact details or verification documents.

The server computes allowed recurrence and task actions. Other forms may offer
an attempted operation based on the actor's current membership; the server always
rechecks state, role, consent, expiry, quantity, capacity and custody. A conflict
requires refetching current data. Offline changes are rejected and never queued.

Browser response overrides live only in tests. Real journeys require an explicit
local opt-in, a loopback application/database and the matching private synthetic
seed manifest. Public hosting, live credentials, physical camera/device checks
and competition submission require separate evidence.

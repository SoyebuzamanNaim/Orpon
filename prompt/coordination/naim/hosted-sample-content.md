# Owner-authorized sample content and presentation

On 31 December 2026 the owner requested usable dummy content in the existing hosted database, then explicitly requested ordinary website labels with the synthetic-data disclosure kept in README. This supersedes the kit's repeated visible synthetic-badge requirement. Technical `synthetic: true` contracts, environment restrictions, food review, server-time expiry and authorization rules remain in force.

## Data preparation

The current hosted project received 13 donations (10 item offers, 3 food batches), 7 needs, 3 campaigns, 3 accepted partnerships, 3 sponsor offers, 12 authored resource-card illustrations, 2 conversations/4 messages, 2 availability slots, 2 templates, 2 weekly recurrences and 8 declared waste records. Five existing organization profiles and ten account display names were given ordinary fictional names. Organization profile changes used the normal owner update, new review request and independent administrator approval. Existing user IDs and passwords were retained. Two public pickup points were proposed and independently approved; the original seed point's name/area was updated as a narrowly scoped maintenance label change.

Records cover a private draft, a pending batch review, a pending claim, a scheduled volunteer collection, offered/accepted/fulfilled sponsorship and a completed campaign. The completed campaign used authenticated donor/recipient sessions and separate one-use pickup/receipt confirmations. Impact derives from those fictional operational records, never from inserted aggregate counters. All sample records, claims, confirmations and declared waste figures are fictional; no real goods or people are represented.

The append/resume script and credential-free operation journal are ignored under `supabase/.temp/`. The script validates the expected hosted project and ten existing `.test` personas, checkpoints each operation, uses idempotency keys and omits credentials/PINs from logs. It never resets the database, creates new accounts, changes passwords or modifies schema. Food availability still follows the short server cutoff; non-food offers, needs and campaigns have forward dates. No timer extends expired food.

## Presentation changes

README contains the explicit disclosure. Website badges, banners, forms, photo alternative text, metadata, public documentation and report headings use ordinary wording. Safety/privacy guidance and real-food restrictions remain. Server-authored report definitions omit their presentation-only `Synthetic` prefix when rendered; executable API flags remain unchanged. The offline cache advances to v2 so updated public wording replaces the old cached page.

Existing browser tests follow the renamed accessible photo/account fields and assert the homepage/docs have no synthetic label. The worker regression checks removal of v0/v1 while retaining v2 and unrelated caches. Lint ignores private generated `supabase/.temp` and `.vercel` output. Final CI, deployment revision and live content checks are recorded after verification.

The first candidate inadvertently included an unrelated AI route being edited concurrently in the shared workspace; its incomplete test pairing failed CI. A forward correction restores the already released AI route for this copy/content release. Further work uses an isolated checkout and explicit file staging, preserving the ongoing local AI edits without publishing them as part of this task. The corrected isolated lint and 98-unit-test pass does not substitute for the final full CI.

Later, the completed AI work reached `main` as `dcab178`; pulling integrated it normally. The copy-only candidate `727addd` passed full CI 52927727215 (98 unit / 276 SQL per path / 37 HTTP / 111 browser). The latest merged `dcab178` deployment passed ten live service/persona checks and four viewport checks with ordinary public labels. A stale prebuilt attempt following the source fast-forward was cancelled; the active canonical deployment was verified separately.

Populated screenshots exposed a pre-existing image-layout defect: an 800×500 photo overflowed the fixed preview row and covered the listing heading. New 390/1440px regressions reproduced the overflow before the fix. Constraining the photo to the positioned preview and clipping that preview fixes the overlap; both heading-navigation regressions and all five targeted quality regressions now pass, along with lint/typecheck. Final integrated/deployment evidence follows after this correction.

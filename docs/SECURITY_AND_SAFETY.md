# Security, Safety & Governance

## Application Security Controls

- **Authentication & Sessions:** Supabase cookie auth (`orpon-auth`) with `HttpOnly`, `SameSite=Lax`, and `Secure` (on HTTPS `APP_URL`). Unauthenticated requests to private routes return `401`; unauthorized role/resource requests return `403` or `404` (private messages).
- **Server-Side RBAC & RLS:** All authorization is enforced inside PostgreSQL `security definer` RPCs (`set search_path=''`). Direct table access is revoked from `public`, `anon`, and `authenticated`. Internal helpers/tables reside in `orpon_private`.
- **CSRF Protection:** `checkOrigin()` rejects mutations whose `Origin` does not match `APP_URL` or whose `Sec-Fetch-Site` is `cross-site`.
- **HTTP Security Headers (`next.config.ts`):**
  - `Content-Security-Policy: base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'`
  - `X-Frame-Options: DENY`
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(self), microphone=(), geolocation=()`
  - `Strict-Transport-Security` enabled when `APP_URL` starts with `https://`
- **Upload Safety (`src/server/photos.ts`):** Authorization checked prior to image decode. Enforces magic-byte validation, still JPEG/PNG/WebP only, `≤ 4 MiB`, `≤ 16 MP`, `5s` timeout, EXIF/location stripping, and WebP re-encoding (`≤ 800 KB`).
- **CSV Formula Injection Defense:** Exported cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` are prefixed with `'` before quoting.
- **Outbound Fetch Safety:** Groq AI endpoint enforces `redirect: "error"`, `8s` timeout, `no-store`, and strict Zod JSON schema parsing; Supabase client enforces `15s` timeout.
- **Rate Limiting:** Per-worker IP + SHA-256-hashed email throttling on login/register (`src/server/auth/rate-limit.ts`), plus PostgreSQL advisory-lock rate limit (`5 req/min/user`) on AI draft requests.
- **Dependencies & Secrets:** Zero `npm audit` vulnerabilities (production and dev). Only `.env.example` is tracked in Git. Zero `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `child_process` sinks in `src/`.

## Food Safety Governance

- **Prohibited items:** Customer plate leftovers, spoiled/expired/recalled food, unknown storage history, medicines, hazardous/illicit goods, age-restricted items, unusable electronics.
- **Real prepared food disabled:** `ORPON_REAL_PREPARED_FOOD_ENABLED=true` is rejected at startup in every environment until an approved operational SOP exists.
- **Two-step food approval:** Food donors require approved `food_donor_reviews` first; every food batch requires independent `FOOD_REVIEW` approval before becoming `PUBLISHED`.
- **Whole-batch recall:** Recalled/quarantined batches immediately stop claims/pickups, move pending claims to `QUARANTINED`, and require documented authorized disposition.
- **No false claims:** No software review certifies food safety. Pledges never count as deliveries. AI never invents ingredients, allergens, timestamps, or expiry dates.

## Privacy & Known Operational Limitations

- Public listings and maps expose only **coarse area names** (e.g. `Demo North`) and approximate pins — never private home addresses, emails, phones, or beneficiary identities.
- Private verification document uploads are not accepted; applications use minimal fictional text.
- Auth rate limiting inside the Next.js worker is in-memory per instance; a real multi-instance deployment requires a shared limiter (e.g. Redis/Upstash or Postgres table) in addition to provider limits.
- Recurring drafts and reminders are triggered by authorized user activity (no unattended background scheduler).
- Browser tests emulate mobile/tablet viewports; physical camera QR scanning and live multi-device checks require separate QA.

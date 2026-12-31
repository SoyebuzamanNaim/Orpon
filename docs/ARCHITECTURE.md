# Architecture Overview

## Verified Technology Stack

| Layer | Technology | Version |
| --- | --- | --- |
| Framework | Next.js (App Router, Turbopack, Cache Components, Partial Prefetching) | `16.5.3` |
| UI Runtime | React / React DOM | `19.3.1` |
| Language | TypeScript (`strict: true`, `noEmit`) | `5.9.3` |
| Styling | Tailwind CSS v4 + CSS Modules + global tokens | `4.3.3` |
| Validation | Zod (shared frozen contracts) | `4.6.7` |
| Database / Auth / Storage | PostgreSQL 17 + Supabase SSR/JS (`@supabase/ssr`, `@supabase/supabase-js`) | `0.12.7` / `2.121.0` |
| Media Processing | `sharp` (bounded WebP re-encoding, EXIF stripping) + optional Cloudinary sample URLs | `0.35.6` |
| Maps | Leaflet + OpenStreetMap tiles (with list & area fallback) | `1.9.4` |
| Optional AI | Groq Chat Completions API (categorical style choice only) | REST |
| Testing | Vitest (`+ @vitest/coverage-v8`), Playwright, pgTAP | `5.1.2` / `1.66.1` |
| Deployment Config | Vercel (`sin1` Singapore region), GitHub Actions CI | — |

## High-Level Architecture

```mermaid
flowchart LR
  Browser["Browser / PWA (React 19 Client & RSC)"] -->|"Same-origin HTTP + HttpOnly Cookies"| Next["Next.js 16 App Router"]
  Next -->|"src/server/* (server-only)"| Guard["Origin Check, Zod Parse, Rate Limit, Auth"]
  Guard -->|"User-scoped Supabase JWT"| RPC["PostgreSQL 17 Security-Definer RPCs"]
  RPC --> PublicTables["public.* (RLS enabled, revoke all)"]
  RPC --> PrivateTables["orpon_private.* (no direct client access)"]
  Next -->|"Bounded WebP upload/read"| Storage["Private Storage Bucket (orpon-resource-photos)"]
  Next -->|"Optional categorical prompt"| Groq["Groq API (manual fallback)"]
```

## Directory Layout

```text
src/
├── app/
│   ├── api/v1/              # 90 API route handlers (JSON + CSV export + photo upload/read)
│   ├── auth/callback/       # Email confirmation / auth callback handler
│   ├── portal/              # Protected role-aware workspace routes (guarded by PortalShell)
│   ├── explore/             # Public resource discovery (list + optional Leaflet map)
│   ├── donations/[id]/      # Public donation detail & authorized claim entry
│   ├── needs/               # Public Need Board + detail views
│   ├── partners/            # Public verified organization directory + detail
│   ├── campaigns/           # Public collaborative campaigns + detail
│   ├── impact/              # Public aggregate verified impact report
│   ├── safety/              # Food safety, privacy, prohibited items & limitations
│   ├── docs/                # Full public documentation hub
│   ├── login/ & register/   # Cookie-based auth forms
│   └── offline/             # Public-only offline fallback
├── components/              # Shared UI primitives, header, PWA controls, map, QR scanner/display
├── content/                 # Structured public docs content validated by Zod
├── contracts/               # Frozen Zod schemas shared between client & server
├── features/                # Domain-sliced UI modules:
│   ├── home/                # Editorial landing page & interactive story
│   ├── foundation/          # Auth, workspace shell, profile, verification, orgs, admin
│   ├── rescue/              # Listings, photos, discovery, needs, claims, tasks, handover, moderation
│   ├── community/           # Partnerships, campaigns, messaging, notifications, analytics, sponsor, AI
│   └── workspace/           # Scoped activity feed
├── lib/client/              # Typed same-origin fetch adapters, SessionProvider, QR/photo helpers
└── server/                  # 13 server-only modules: domain-handler, foundation, photos, auth, config
```

## Key Architectural Patterns

1. **Single Domain Handler Factory (`src/server/domain-handler.ts`)**
   - Every domain (`foundation`, `rescue`, `partnerships`, `coordination`, `enhancements`, `completion`) wraps Next.js routes with uniform:
     - HTTP method enforcement
     - `Origin` & `Sec-Fetch-Site` validation on all non-GET mutations
     - Duplicate query-parameter rejection
     - Strict `Idempotency-Key` validation (`[A-Za-z0-9_-]{8,128}`)
     - Zod input, query, and output validation
     - Standard `{ data, meta: { requestId } }` / `{ error: { code, message, fieldErrors?, requestId } }` envelopes
     - `Cache-Control: private, no-store`, `Vary: Cookie`, and `X-Content-Type-Options: nosniff` (anonymous `GET /api/v1/impact` opts into `public, s-maxage=15, stale-while-revalidate=30`)
2. **Database-First Authorization**
   - Client applications never query tables directly. All mutations and private reads execute through explicitly granted `security definer` RPCs with `set search_path=''`.
   - Every sensitive check (role, org membership, receiving capacity, food-donor review, batch review, handover stage, recall custody) is enforced inside PostgreSQL transactions.
3. **Frozen Shared Contracts (`src/contracts/`)**
   - Input/output Zod schemas drive both runtime server validation and typed frontend adapters, eliminating drift between UI and API.
4. **Offline-Safe PWA (`public/sw.js`)**
   - Caches only 4 static public assets (`/offline.html`, `/icons/orpon-192.png`, `/icons/orpon-512.png`, `/icons/orpon-maskable-512.png`).
   - Excludes `/api/*`, RSC payloads, auth responses, private pages, and map tiles. Offline mutations are blocked.
5. **Next.js 16 Cache Components Compatibility**
   - `src/app/portal/page.tsx` exports `export const instant = false;` because `PortalShell` intentionally omits `{children}` while `status === "loading"` or unauthenticated so private portal components never mount without a session.

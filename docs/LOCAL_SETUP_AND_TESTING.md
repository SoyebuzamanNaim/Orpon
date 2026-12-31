# Local Setup & Testing

## Prerequisites

- **Node.js:** `22.23.1` (from `.nvmrc`)
- **npm:** `12.2.2` (enforced by `.npmrc` `engine-strict=true`)
- **Docker:** Required for the disposable local PostgreSQL 17 + Auth/REST/Storage/Mailpit stack

## 1. Install Dependencies

```sh
nvm use
npm ci
```

## 2. Start Local Docker Database Stack

```sh
npm run db:start
```

This starts **7 local Docker containers** on loopback only (no hosted Supabase connection):
- Local API gateway: `http://127.0.0.1:54321`
- Local PostgreSQL 17: `127.0.0.1:54322`
- Local Mailpit: `http://127.0.0.1:54324`

Stop the stack without deleting data: `npm run db:stop`.  
Reset and reapply all migrations from scratch: `npm run db:reset:local`.

## 3. Configure `.env.local`

Copy `.env.example` to `.env.local` and populate the local Docker keys privately via `npx supabase status -o env` (never commit `.env.local` or print keys):

```env
APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<local-publishable-key>
SUPABASE_SERVICE_ROLE_KEY=<local-service-role-key-for-seeding-only>
ORPON_ALLOW_DEMO_SEED=true
ORPON_DEMO_SEED_NAMESPACE=local
ORPON_DEMO_MODE=true
ORPON_REAL_PREPARED_FOOD_ENABLED=false
NEXT_PUBLIC_ORPON_FIXTURE_MODE=false
```

Optional AI helper variables (app works completely without them):
```env
GROQ_API_KEY=<server-only-key>
GROQ_MODEL=<model-name>
```

## 4. Seed Synthetic Demo Accounts

```sh
ORPON_ALLOW_DEMO_SEED=true npm run seed:demo
```

Creates 10 synthetic personas (`businessA`, `businessB`, `ngo`, `donor`, `receiver`, `volunteer`, `admin`, `sponsor`, `community`, `handler`) and saves their random throwaway passwords privately under gitignored `supabase/.temp/demo-accounts-<hash>.json`.

## 5. Run the Application

```sh
npm run dev
# Open http://localhost:3000
```

## 6. Verification Commands

| Command | What It Checks |
| --- | --- |
| `npm run typecheck` | Generates Next.js route types & runs `tsc --noEmit` |
| `npm run lint` | ESLint (`--max-warnings=0`, ignores `.next/`, `coverage/`, `.agents/`, `audit/`) |
| `npm test` | Vitest unit tests (`tests/backend/*.test.ts`, `tests/ui/*.test.ts`) |
| `npm run test:coverage` | Vitest with v8 coverage report |
| `npm run build` | Production policy env check (`check:env`) + `next build` |
| `npm run test:db` | 22 pgTAP SQL assertion files (run after `npm run db:reset:local`) |
| `ORPON_RUN_BROWSER_TESTS=true npm run test:api` | Full local HTTP + Playwright browser acceptance suite |
| `npm audit --omit=dev` | Production dependency advisory scan |

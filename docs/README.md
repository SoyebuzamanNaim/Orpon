# Orpon Documentation

**Orpon** is a cross-sector resource coordination platform aligned with **SDG 17, Target 17.17** — enabling safe food rescue, non-food sharing, and in-kind support across individuals, food businesses, NGOs, community organizations, volunteers, and sponsors.

> **Synthetic demonstration only.** No real food distribution, beneficiary data, payments, or regulatory certification is enabled in this build.

## Documentation Index

| Document | Contents |
| --- | --- |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Tech stack, repository layout, request/data flow, server/client boundaries, contracts, PWA |
| [FEATURES_AND_WORKFLOWS.md](./FEATURES_AND_WORKFLOWS.md) | All actor roles, core & enhanced features, step-by-step end-to-end workflows |
| [API_REFERENCE.md](./API_REFERENCE.md) | Complete `/api/v1/*` route catalog, headers, auth/CSRF/idempotency rules, error envelope |
| [DATABASE_AND_MIGRATIONS.md](./DATABASE_AND_MIGRATIONS.md) | PostgreSQL 17 schema (38 tables), 27 ordered migrations, RLS/grants, indexes, pgTAP |
| [LOCAL_SETUP_AND_TESTING.md](./LOCAL_SETUP_AND_TESTING.md) | Local Docker DB setup, `.env.local` configuration, demo seeding, verification commands |
| [SECURITY_AND_SAFETY.md](./SECURITY_AND_SAFETY.md) | OWASP controls, food-safety governance, recall workflow, privacy model, operational limits |

## Quick Start (Local Docker Only)

```sh
nvm use            # Node 22.23.1, npm 12.2.2
npm ci
npm run db:start   # Starts disposable local Docker Postgres 17 + Auth/REST/Storage/Mailpit
npm run dev        # Starts Next.js dev server at http://localhost:3000
```

Visit the interactive web documentation hub at **`/docs`** (e.g., `http://localhost:3000/docs`).

## Related Repository References

- [README.md](../README.md) — Project overview and release status
- [AGENTS.md](../AGENTS.md) — Workspace rules and framework notes
- [prompt/coordination/GATES.md](../prompt/coordination/GATES.md) — Authoritative gate ledger
- [audit/ORPON_TECHNICAL_AUDIT_REPORT.md](../audit/ORPON_TECHNICAL_AUDIT_REPORT.md) — Strict technical evaluation report

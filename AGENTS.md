# Orpon workspace instructions

The user explicitly retired the Naim/Jihad work split on 31 December 2026 and authorized one completion agent to review and implement all remaining application work. Developer-identity selection, per-developer path restrictions and waiting for another developer do not apply to this completion work. Preserve existing changes and authorship. The authorization is recorded in `prompt/coordination/naim/completion.md`.

Read `prompt/AGENTS.md`, `prompt/START_HERE.md`, all seven files in `prompt/specs/`, `prompt/coordination/GATES.md`, and the relevant master/phase prompts under `prompt/prompts/`. Their product, safety, privacy, migration, testing and external-release rules still apply. The original kit retains its locations. Application paths are relative to this repository root; specifications, prompts, checklists and reference paths are under `prompt/`.

The authoritative gate ledger is `prompt/coordination/GATES.md`; completion evidence goes in `prompt/coordination/naim/`. Mark readiness only with actual integrated evidence. Preserve applied migrations and add forward migrations. Hosted DDL, public deployment and credential publication require the authorized release workflow.

Framework-specific generated guidance is preserved in `prompt/reference/NEXTJS_SCAFFOLD.md`. Read installed Next.js docs in `node_modules/next/dist/docs/` before changing framework code.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

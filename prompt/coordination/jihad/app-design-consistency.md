# Application-wide design consistency

Base: `af77b84` on `codex/product-story-redesign`. The user approved the homepage direction and requested that every remaining page match it, implemented and reviewed component by component. Existing local `AGENTS.md` additions and the skills backup remain untouched.

## Plan and design review

- Palette: warm paper `#fbf8f2`, ivory surface `#fffef9`, forest `#164b3a`, ink `#203b31`, sage `#e7eddd`, muted olive `#66755c`. Preserve distinct high-contrast error/recall and warning colors, always with text.
- Typography: existing self-hosted Noto Serif for page and editorial section headings; Cantarell for forms, record titles, tables, quantities and actions. Dense operational text keeps a readable sans-serif hierarchy.
- Shared components: one pill button system, rounded fields, contextual notices, textual status chips, usable empty/loading states and a page heading component. Preserve field associations, validation, live announcements and disabled states.
- App layout: the approved warm chrome on all routes; a compact page introduction; content and actions grouped by task. Workspace navigation gains consistent icons, grouping and location context. Native page/dialog controls remain keyboard usable.
- Public pages: coherent discovery, needs, partners, campaigns and impact layouts. Resource availability, confirmed outcomes and synthetic labels stay explicit. Docs/safety gain an accessible contents rail; offline content stays identity-free.
- Auth and forms: clearer introduction/primary action, a compact cooperation graphic and accessible password visibility. Long donation/need/organization forms use clear, original section hierarchy rather than decorative motion.
- Coordination and reporting: readable claims/task metadata, calm form panels, distinct thread bubbles, notification priorities, campaign progress and actual-data reporting tables.

```text
shared warm navigation
context icon / editorial page title / useful action
filters or primary form | supporting context where useful
actual resource / need / partner / campaign / task records
clear empty, error, permission and offline states
shared footer
```

Review rejected adding giant marketing headers to protected tools, fabricated populated dashboards or decorative counters. Consistency comes from shared type, surfaces, spacing and interaction rules while each page retains its own task hierarchy. No server contract, permission, safety check, dependency or persistence behavior is changed for styling.

Implementation sequence: shared primitives/chrome; auth; public directory and detail components; workspace and operational forms; community/coordination/reports; production browser, responsive, keyboard and visual review. Handoff records actual evidence and remaining real-environment limits after verification.

## Implementation and verification

Tested frontend commit: `84adecf8d910e7f067cc9f580fbf20e276599283` (`feat: unify remaining app pages with editorial design`). Latest `origin/main` was fetched before implementation and remained an ancestor of this branch; no remote merge was needed. Work stays on `codex/product-story-redesign` for review.

- Shared `PageHeading` and `DocumentLayout` now carry the approved type and surface hierarchy. Public discovery, needs, partners, campaigns and their detail layouts, account/organization/verification/admin tools, donation/need/receiving/handover forms, and community tools share the same application tokens and controls.
- Auth adds an original three-part offer/partner/handover illustration and an accessible password-visibility button. Labels, validation, autocomplete, authentication requests and verification-required behavior are preserved.
- Workspace navigation adds original icons, route context and a scrollable desktop sidebar. Mobile navigation, route indicators, organization selection and all existing role/capability gates remain active.
- Partner identities and capabilities come from returned records; campaign progress still uses confirmed quantities separately from pledged/reserved amounts. Notices, safety priorities, statuses, thread bubbles, reporting tables, numeric facts and long-form sections use consistent visual treatment.
- Docs/safety gain working keyboard-operable section links. The neutral offline page matches the palette while the service-worker asset allowlist is unchanged. No backend, database, contract, package, environment or gate-ledger changes.

Checks on the tested source:

- `npm run lint`, `npm run typecheck`, `git diff --check`: passed.
- `npm test`: 94 passed. UI Vitest configuration: 23 passed. Total unit checks: 117.
- `npm run build`: passed, all 93 static pages generated; dynamic route fallbacks compile correctly.
- Focused browser review with `ORPON_UI_REVIEW=1`: 9 passed; 11 screenshots captured under `/tmp/orpon-consistency-review/` for 390px/1440px auth, populated partner/campaign records, safety documentation and the desktop donation form. Screenshots were inspected locally. Fixtures exist only inside browser tests, never application fallbacks.
- Full production browser suite with `ORPON_PWA_TEST=true`: **88 passed, 6 skipped (94 total)**. Coverage includes public/mobile/768px/1440px routes, new password controls and document anchors, workspace context, messaging, sponsor/report flows, food declarations, claim conflicts, handover PIN lifecycle, quarantine/recall, keyboard menus and real service-worker privacy/offline behavior.
- The first full browser run lost its separately managed preview process (exit 143), producing connection-refused failures. Repeating with the production server and test runner managed together completed cleanly in 55.8s; the failures did not require an application change.

The six skipped journeys require authorized isolated real-database accounts. These frontend checks establish presentation and interaction behavior, not hosted deployment, physical-camera/device validation or P6 readiness. User `AGENTS.md` additions and `skills-lock.local-backup.json` were left untouched. The production preview is available at `http://localhost:3100/`; the user's existing dev server was not stopped.

# Product story and task flow redesign

Base: `dd095f1`. The user rejected the previous UI because it did not communicate the problem, product story or quality expected. This pass is on `codex/product-story-redesign`; original local guidance and skills backup are preserved.

Validated implementation: `398e866893786493adbb67dca2319bc62b246d8b`. The final documentation disclosure was rebuilt and its focused browser check passed; the image, license and `/docs` all returned HTTP 200. This handoff follow-up is documentation only. The local production preview is available on port 3100 for design review.

## Diagnosis and direction

The previous homepage led with a generic sharing slogan and a decorative box. It did not immediately connect surplus, unmet needs and coordinated delivery. Discovery gave every record a long undifferentiated stack. The workspace gave account setup the same prominence as actual coordination. These are information hierarchy and task flow problems, beyond surface styling.

- Color: forest `#164b3a`, deep green `#113d30`, off-white `#f8faf7`, white `#ffffff`, sage `#eaf1e8`, warm ochre `#e8be68`. Green represents coordination; ochre highlights a step or resource, never a safety clearance.
- Type: self-hosted Cantarell variable sans-serif, supplied under its bundled SIL Open Font License. A compact readable UI scale and a direct, sentence-case homepage headline. No browser font-service requests.
- Layout: problem and practical promise beside a generated editorial handover photograph; a role-based starting panel; a clearly labeled, interactive example showing who does what; and an invitation to form a partnership. Discovery uses scannable resource cards and a neighborhood search. The workspace puts resource actions and actual records ahead of account administration.

```text
brand | find resources / needs / partners / campaigns | sign in / share
surplus + need problem / useful actions | people handing over resources
I can donate / We need resources / I can volunteer -> relevant next steps
one illustrative rescue: donor -> partner -> pickup -> confirmed outcome
formal partnership + shared campaign -> participate
```

Review against the brief removed fabricated live activity, public counters, invented endorsements and decorative success badges. The example is explicitly illustrative, with no fictitious API result or claim that a delivery happened. Public discovery and private records continue to use the existing validated server contracts. Food safety is a checked process, never a visual guarantee.

## Asset disclosure

- `public/images/community-handover.png`: generated with the built-in imagegen tool. Prompt: editorial landscape photograph of two adult South Asian community volunteers handing over a reusable crate of whole produce and sealed pantry staples in a modest daylight pantry; forest-green/plain clothing, natural texture, no logos/text, no open cooked food, no children or actual beneficiary identities. The homepage labels it as an AI-generated illustrative scene.
- `public/fonts/Cantarell-VF.otf` and `public/fonts/Cantarell-LICENSE.txt`: copied from the workstation's installed Cantarell package, with the original license preserved. No package dependency added.

## Acceptance

M11/M15/M19: the purpose and next action are visible; homepage role controls and scenario steps work with keyboard; resource links carry real filters; discovery and role workspace remain responsive and usable when services fail. Existing authorization, expiry, custody and offline rules remain intact. Run lint, types, unit, production build and browser tests; record actual results and integration limits before handoff.

## Implemented and verified

- Direct surplus-to-need positioning; generated editorial handover image with visible AI disclosure; self-hosted Cantarell and original outline icons. The rejected vector box is removed.
- Three functional participation choices link to donation, need and volunteer workflows. Four interactive rescue stages distinguish donor offer, recipient request, pickup responsibility and independent confirmation; no live delivery or aggregate is invented.
- Food/item homepage paths carry their resource kind into the actual discovery query and initial form state. Public navigation uses task-based labels and a direct surplus-sharing action.
- Resource discovery uses actual server records, optional authorized resource photos with a failure fallback, quantity/location/pickup facts and a working map/list flow. Mobile keeps search visible and exposes advanced filters on request, preserving the selected resource type.
- Workspace actions and scoped activity records precede account setup. Records link directly to their detail pages. Empty collections provide a relevant action, without an invented count or recency claim. The desktop sidebar no longer shows the mobile-only menu button.
- `/docs` adds current visual-asset disclosure and a link to the original font license while retaining the supplied shared documentation content.

### Actual checks

| Check                                                                        | Result                                                                                       |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `npm run lint`                                                               | PASS, zero warnings                                                                          |
| `npm run typecheck`                                                          | PASS                                                                                         |
| `npm test`                                                                   | PASS, 94 tests                                                                               |
| `node node_modules/vitest/vitest.mjs --config tests/ui/vitest.config.ts run` | PASS, 23 tests                                                                               |
| `npm run build`                                                              | PASS, 93/93 generated pages with dynamic shells                                              |
| Final production browser suite                                               | PASS, 74 tests; 6 database-dependent journeys explicitly skipped                             |
| Visual checks                                                                | Home 320/390/768/1024/1440px; discovery/workspace 320/390/768/1440px; no horizontal overflow |
| Assets                                                                       | Actual optimized hero image decoded successfully; Cantarell loaded from this application     |
| `git diff --check`                                                           | PASS                                                                                         |

Browser command: `ORPON_PWA_TEST=true PLAYWRIGHT_BROWSERS_PATH=/tmp/orpon-playwright PLAYWRIGHT_BASE_URL=http://127.0.0.1:3100 npm run test:e2e -- --workers=2 --output=/tmp/orpon-story-final-browser`. The four new story tests cover role-to-action navigation, loaded imagery, step responsibilities/confirmed accounting, deep-linked server filters and compact mobile filters. Existing keyboard, security-state presentation, scanning, unavailable-service, responsive and real production PWA checks pass.

Visual-review responses are isolated inside Playwright only. They are not application fixtures or evidence of a persisted backend journey. Six real database journeys require the existing disposable integration environment; none was run against the hosted `.env` project. No backend, contract, database, package/lockfile, remote data, deployment or gate-ledger change is part of this pass. Node 22.23.1, existing pinned dependencies and `/tmp/orpon-playwright` Chromium were used. No specialist agent was spawned.

Desktop review screenshot: `/home/jihadmia/.codex/visualizations/2026/12/31/01a2ca14-e0a9-7111-88d7-0dbdcbfed72a/orpon-home-redesign.png`. Full-page review screenshots are under `/tmp/orpon-story-{home,explore,workspace}-final-<width>.png`.

### Final image prompt

Built-in imagegen tool, generate mode; final project asset `public/images/community-handover.png`:

> Use case: photorealistic-natural. Asset type: wide 3:2 editorial hero photograph for Orpon, a Bangladesh community food-rescue and resource-coordination web app. Primary request: show the practical moment that surplus food becomes a shared community resource. At a clean local community pantry, two adult South Asian volunteers in simple plain forest-green and off-white clothing work together across a wooden table, carefully packing fresh whole vegetables, a paper bag of dry pantry staples and sealed food packages into a sturdy reusable produce crate. One person is handing the crate to the other. Candid documentary feel, believable hands and people, dignity and mutual cooperation. Framing: medium close view centered on hands, crate and produce, torsos and partial faces visible near top, landscape with room around subjects so it crops well to 4:5. Background: softly out-of-focus pale plaster, open shelving, daylight through a window, a couple of additional empty crates; a modest real community space, no staged warehouse, no retail checkout. Lighting: soft natural morning light, rich forest greens, natural cream, tomato red and warm realistic skin tones, restrained contrast, subtle film texture, premium contemporary editorial photography. Constraints: no text, no logos, no numbers, no watermarks, no badges, no distress, no crowds or children, no plastic gloves, no open cooked food, no recognizable real organization, no UI or illustration. This is an illustrative generated scene, not documentation of actual beneficiaries.

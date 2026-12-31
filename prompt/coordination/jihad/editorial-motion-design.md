# Editorial motion design — component-by-component refinement

Base: `68cc239` on `codex/product-story-redesign`. The user supplied https://not-wasted-hacktn.netlify.app/ as a visual and motion reference and requested a more expressive, polished design built component by component.

Full browser-validated functional revision: `52dba7676068b83f3a730a4767de204150f43d39`. The following refinement changes only small text/link colors and this handoff. Its checked foreground/background pairs have contrast ratios from 4.65:1 to 5.86:1; formatting, diff checks and the final production build passed. No behavior changed after the 79-test browser result.

## Observed reference principles

Inspected the actual rendered site and scrolled its narrative. Useful principles: expressive serif display type with quiet sans-serif body; a restrained warm background with soft color depth; product concepts visualized through layered interface objects; a paced problem-to-resolution story whose illustration changes with scrolling; and a visual partnership metaphor. The reference's text, logo, claimed metrics, assets, app source and speculative AI safety behavior are not reused.

## Design system and sequence

- Palette: paper `#fbf8f2`, forest `#164b3a`, dark ink `#203b31`, apricot `#e7b37a`, sage `#dfeada`, muted gray `#667267`.
- Type: locally hosted Noto Serif for display, existing Cantarell for body and controls. Retain the original font licenses. Display headings stay one color; no decorative uppercase labels or false statistics.
- Layout: an editorial opening and an original connected-resource composition; a scroll-linked rescue journey; a useful role chooser; then a human partnership section and a focused joining action. Public forms and private tools retain their tested task flows.
- Motion: one orchestrated hero entrance; a resource moves through the rescue illustration as the reader advances; connector lines and state changes explain coordination. No looping page-wide decoration, scroll capture or animation dependency. Reduced motion shows stable, usable content and the manual scene controls remain available.

```text
quiet navigation
direct surplus story | original floating offer / need / pickup composition
resource entry paths
four narrative moments | sticky, scroll-linked resource journey
choose donor / receiver / volunteer -> actual workflow
people + partnership responsibilities -> shared campaign
join
```

Review: use the reference's editorial confidence and progressive visual explanation while keeping Orpon's own cooperation model. Replace dashboard-style invented counters with an explicitly illustrative resource connection. Keep all narrative content readable without motion and all essential links usable without scrolling through an animation.

Build and review each component in sequence: hero, rescue story, role chooser, partnership/footer; then verify the assembled desktop/mobile page, reduced motion and existing browser regressions. Preserve prior discovery/workspace improvements and local unrelated files.

## Implementation and component review

1. **Hero:** new isolated `hero.tsx` / `hero.module.css`. Original layered offer/need/pickup composition, authored produce vector, drawn connection, restrained entrance sequence, local serif typography and public task links. All example content is identified as illustrative; no public counts or fake server result.
2. **Rescue scene and narrative:** separate `rescue-scene.tsx`, `rescue-story.tsx` and scoped styles. An original neighborhood market/receiving-partner illustration moves a crate through four authored chapters. Scrolling updates the scene using one passive, frame-throttled handler. Manual controls remain available, with transient priority over programmatic scroll events and proper timer/listener cleanup. Reduced motion removes the animated interpolation while preserving all text and controls.
3. **Role entry:** retained the real donor/receiver/volunteer links and selection behavior; refined the typography, pill controls and connected next-step list. No contract or permission change.
4. **Partnership and closing:** moved the existing generated human-cooperation image into the partnership story, retaining its disclosure. Replaced repeated dashboard blocks with roles, responsibilities, campaign links and a focused joining action. Public resource headings share the new display identity; private operational screens retain their established task layout.

Reviewed each component in the actual browser. Verified hero, story entry, scroll-driven agreement, pickup movement, final receipt, receiver choice and partnership photo/copy. Phone review found a decorative orbit extending the viewport by four pixels; corrected the orbit geometry and added narrow-width regressions. Increased muted text contrast against the warm paper surface. No animation library, runtime dependency, reference asset or third-party source was added.

## Actual verification

| Check                                                                            | Result                                                                                                              |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `npm run lint`                                                                   | PASS, zero warnings                                                                                                 |
| `npm run typecheck`                                                              | PASS                                                                                                                |
| `npm test`                                                                       | PASS, 94 tests                                                                                                      |
| UI Vitest configuration                                                          | PASS, 23 tests                                                                                                      |
| `npm run build`                                                                  | PASS, 93/93 generated pages and dynamic shells                                                                      |
| Full production browser suite                                                    | PASS, 79 tests; 6 database-dependent journeys explicitly skipped                                                    |
| New motion/responsive tests                                                      | PASS, five tests: bidirectional scroll, reduced motion/manual controls, 320/390/1024px role and composition layouts |
| Existing keyboard, map fallback, offline/PWA, scanning and workflow presentation | PASS in the full browser suite                                                                                      |
| Browser visual review                                                            | Actual desktop and 390px phone scene, controls, hero, role choice and partnership composition verified              |
| `git diff --check`                                                               | PASS                                                                                                                |

Browser command: `ORPON_PWA_TEST=true PLAYWRIGHT_BROWSERS_PATH=/tmp/orpon-playwright PLAYWRIGHT_BASE_URL=http://127.0.0.1:3100 npm run test:e2e -- --workers=2 --output=/tmp/orpon-editorial-browser`. Node 22.23.1, installed pinned dependencies and the existing `/tmp` Chromium were reused. Read-only visual review used the browser tool; automated checks used the repository's Playwright suite.

The existing user-started development server on port 3000 was preserved. A separate production preview is running on port 3100. Tests use isolated browser response overrides; six real database journeys require the disposable integration environment. No hosted database, migration, server contract, package/lockfile, gate ledger, deployment or submission was changed. The generated local `AGENTS.md` additions and skills backup remain excluded from commits. No sub-agent was spawned.

## Font and reference provenance

`public/fonts/NotoSerif-Display.ttf` is the workstation's installed Noto Serif variable font. Its embedded name-table records identify copyright 2022 The Noto Project Authors and SIL Open Font License 1.1; the original copyright and full license are preserved in `NotoSerif-LICENSE.txt`. It is self-hosted with `next/font/local`, with automatic preload disabled for this display-only family. Existing Cantarell, generated-photo provenance and licenses remain intact. Current `/docs` discloses both fonts and the user-supplied visual reference.

Reference inspection supplied design principles only. Orpon does not claim the reference's partner counts, geographical scale, pre-event reminder service, AI food-quality assessment or matching percentages. Its own operational safety and confirmed-delivery accounting remain authoritative.

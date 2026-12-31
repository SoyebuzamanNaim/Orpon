# Groq listing assistant verification — 31 December 2026

Scope: S11, the existing optional categorical listing assistant. The owner's provided key is stored in ignored, owner-readable `.env.local` and, after the subsequent deployment request, Vercel's production Secret setting; no key or account password is recorded here. `GROQ_MODEL=openai/gpt-oss-20b` was selected from this key's live model list and verified with completions. The initial local checks and subsequent authorized production deployment are recorded separately below. P6 release readiness is not advanced.

## Changes

- Replace the five-token plain-digit request with bounded strict JSON-schema style selection. The previous request was reproduced returning `finish_reason=length` without a valid style. GPT-OSS uses a 256-token completion budget and low reasoning effort; reasoning is excluded from responses. Only the parsed style is used to construct wording from validated category, unit and condition. No provider prose, personal details, allergens or dates are accepted.
- Require explicit database authorization before contacting Groq. Preserve shared five-per-minute account limits, handle both RPC errors and returned error envelopes, and return retryable HTTP 429 responses for rate limits. Provider errors, invalid/truncated responses and the eight-second timeout retain the manual path without exposing provider details.
- Use current donation-form category, unit and condition in the embedded assistant. Applying text requires the user's reviewed-description action; it does not publish a donation. Changing source fields resets the draft. Ignore late failed requests after standalone assistant facts or manual text change. Immutable template descriptions no longer offer an ineffective replacement action.
- Document server-only configuration and explicitly clear Groq credentials in the disposable API test runner, so configuring a local key cannot turn fallback tests into paid/live provider calls.

## Verified

- Full lint and typecheck passed. Final changed-source ESLint check passed.
- All 117 unit tests passed, including 25 listing-assistant tests covering input privacy, origins, authentication, authorization, throttling, malformed and truncated output, transport failure and missing configuration.
- Browser checks passed for provider-failure manual preservation, stale-suggestion invalidation, ignoring late errors and applying a reviewed description from current donation facts. The new editor check initially used an unsupported test unit (`BOX`); corrected to `PACK` and its targeted rerun passed. Sixteen other selected browser tests passed in the preceding run.
- Live authenticated local API calls with an existing hosted synthetic donor account and real Groq returned HTTP 200 for ITEM/BOOKS and FOOD/PACKAGED_FOOD, each with `reviewRequired=true`, provider `GROQ` and private no-store headers. Signed-out requests returned HTTP 401. The account signed out afterward.
- A real Chromium session signed in through the app, requested a live Groq draft from the donation editor, preserved existing manual text until the reviewed-description action, applied the description, cleared the draft after changing category and signed out. No donation was created or published. Only the normal AI authorization audit events were written.
- Production policy check and `next build` passed with the pinned Node 22.23.1 runtime. The shell default Node 22.22.1 lacks this build's native TypeScript support; the existing cached pinned runtime resolved that environment mismatch.
- Secret checks verified the actual key is absent from tracked files and generated client assets; `.env.local` remains ignored with mode 0600.

The initial local pass needed no migrations, dependency changes or hosted DDL; it did not rerun the full disposable SQL/HTTP suite. The integration retains the existing bounded wording-style design described in public provider disclosures.

## Authorized production deployment

The user then explicitly requested Vercel deployment. The latest website-copy commits were pulled and preserved, including their separation from the initially overlapping AI route edit. The complete Groq change was committed as `dcab178b0643c0a7b038f71bbd7fe152ba11f6e1`, reviewed, tested and fast-forward integrated into public `main` after an actual pull. Existing authorship and history were preserved.

- [CI 52927884024](https://github.com/SoyebuzamanNaim/Orpon/actions/runs/52927884024) passed clean installation, lint, typecheck, **117 unit tests**, production build, **276 SQL assertions on each incremental/blank migration path**, repeated synthetic seeding, **37 HTTP tests** and **113 browser tests** (112 bulk plus one isolated all-persona check), with no skipped tests.
- A clean detached checkout of this exact commit passed fresh `npm ci` and the Vercel production platform build with Node 22.23.1/npm 12.2.2. The upload manifest excluded credentials, account manifests, database files and tests. All **594** platform artifact files were checked against **16** private values, with zero matches. The generated functions use `nodejs22.x`.
- Production `GROQ_API_KEY` is stored as a Vercel **Secret**, and `GROQ_MODEL` is configured for production. Maintenance credentials and demo passwords were not uploaded. No hosted schema or seed operation was performed.
- Deployment **`dpl_9ivSndgTeH59iX7K6kgxBy9PTymS`** is **READY**, production, region **`sin1`**. Both `gitCommitSha` and `orponReviewedCommit` equal the tested source above. [Canonical application](https://orpon-mocha.vercel.app), [deployment record](https://vercel.com/soyebuzamannaims-projects/orpon/9ivSndgTeH59iX7K6kgxBy9PTymS).
- Live Chromium with an existing hosted synthetic donor passed actual sign-in, Groq-backed ITEM draft generation from the donation form's current facts, manual-text preservation until explicit application, application of the reviewed description and stale-draft reset. A FOOD draft also returned HTTP 200. Signed-out requests returned 401, foreign-origin requests 403 and personal-text input 400. Both successful drafts required review and returned only bounded factual wording. The account signed out afterward; **zero donations were created or published**.
- All **10 live connected-service/persona tests** passed: seven real public API contracts, fourteen unauthenticated private reads, same-origin validation/foreign-origin rejection and independent sign-in/identity/role/logout for all ten existing synthetic personas. These used no response overrides, maintenance keys or seeding.

Ignored evidence is under `supabase/.temp/groq-*`: build and CI logs, upload manifest, deployment records and the live Groq smoke result. Physical-device/camera QA, matching video, eligibility and submission evidence remain the separate P6 limitations. This documentation follow-up does not change the deployed application source.

Provider references: [Groq structured outputs](https://console.groq.com/docs/structured-outputs), [Groq reasoning configuration](https://console.groq.com/docs/reasoning).

# Groq listing assistant verification — 31 December 2026

Scope: S11, the existing optional categorical listing assistant. The owner's provided key is stored only in ignored, owner-readable `.env.local`; no key or account password is recorded here. `GROQ_MODEL=openai/gpt-oss-20b` was selected from this key's live model list and verified with completions. This is local implementation and integration evidence; public hosting configuration and deployment were not changed, and no release gate is advanced.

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

No migrations, dependency changes, hosted DDL or public deployment were needed. The full disposable SQL/HTTP suite was not rerun; there are no schema changes. The integration retains the existing bounded wording-style design described in public provider disclosures.

Provider references: [Groq structured outputs](https://console.groq.com/docs/structured-outputs), [Groq reasoning configuration](https://console.groq.com/docs/reasoning).

# Vercel Singapore deployment

Latest verified release: `ab55cae087537488d68cd367bc1860c8b87a5b16`, READY production deployment `dpl_9a3KqCUaJmv5zobCzmrgs9J4R83A` in `sin1`. It includes the owner's hosted sample dataset, README disclosure, ordinary website copy, corrected listing-photo layout and the completed Groq integration. [Final CI 52929295550](https://github.com/SoyebuzamanNaim/Orpon/actions/runs/52929295550) passed 117 unit, 276 SQL assertions per path, 37 HTTP and 115 browser tests; ten live service/persona tests and four populated-page viewport checks pass. See [sample-content release evidence](hosted-sample-content.md). Earlier deployment records below are historical.

The user authorized Vercel deployment in Singapore and required a pull before every push. The owner's instruction to keep account passwords out of Git and public artifacts remains in force.

## Configuration

- Project: `orpon`, scope `soyebuzamannaims-projects`, existing Hobby plan; no paid resources added.
- Canonical production origin: [orpon-mocha.vercel.app](https://orpon-mocha.vercel.app), verified publicly accessible over HTTPS without a Vercel session.
- Node 22.x, compatible with the tested 22.23.1 minimum; npm 12.2.2 installs the unchanged dependency graph from the lockfile.
- Function region `sin1` in both `vercel.json` and the verified project default. Static assets remain CDN-delivered.
- Production configuration contains the exact canonical `APP_URL`, hosted Supabase URL/public publishable key, demo mode enabled, real prepared food/fixtures/seeding disabled. No maintenance database URL, service-role key, Cloudinary credential or demo password was uploaded.
- Groq listing assistance now uses a production Secret key and `openai/gpt-oss-20b`; manual listing creation remains available. See [Groq deployment verification](groq.md) for the later exact source and live checks.
- Photo uploads are bounded to 4 MiB with multipart headroom; client and server share the executable contract limit. Re-encoding and private Storage policies remain enabled.
- `.vercelignore` excludes local credentials, private account manifests, maintenance scripts and development material. The actual upload dry run was checked; the generated platform artifact was scanned against 13 private values with zero matches.

## Candidate checks

`a80938a7cc8db6a65c85e7996642be5bf0c0b29b` merged the newly pulled `05a4215` security commit without rewriting authorship. Local lint/typecheck, 98 unit tests, production build and the real Vercel platform build passed. The latter used a clean detached checkout, only approved deployment environment values and Node 22.23.1/npm 12.2.2; all three generated functions use `nodejs22.x`.

The first full CI attempt failed before SQL tests because a runner Docker port was occupied and an image registry returned a rate limit. Only the failed database job was rerun. The subsequent exact release candidate below passed the entire workflow.

## Verified production release — 31 December 2026

- Deployed source: `d9fc8aab283e5e86ef3c4188b24fb2484b273f95`, clean detached checkout, fast-forward merged to public `origin/main` after an actual pull. No history or author identity was rewritten. This later handoff commit changes repository documentation only.
- [CI 52924078890](https://github.com/SoyebuzamanNaim/Orpon/actions/runs/52924078890): clean install, lint, types, **98 unit tests**, production build, **276 SQL assertions on each incremental/blank migration path**, repeat seed, **37 HTTP tests**, **111 browser tests** (110 bulk plus one isolated all-persona test), zero skips/failures. The Vercel platform build of this exact revision also passed; the final 594-file artifact was checked against 13 private values with zero matches.
- Production deployment: `dpl_2mRqNwdTeqhZjwP2afkhmV21j9Rn`, [deployment record](https://vercel.com/soyebuzamannaims-projects/orpon/2mRqNwdTeqhZjwP2afkhmV21j9Rn). Vercel reports `READY`, target `production`, region **`sin1`**, and both `gitCommitSha` and `orponReviewedCommit` equal the tested source above. The canonical domain is assigned to this deployment.
- Anonymous HTTP checks: 12 public pages/assets return 200; HTTPS redirect, HSTS, CSP `form-action 'self'`, no-sniff and denied framing pass.
- Live connected Playwright checks: **10 tests pass**, including the seven real public API contracts, 14 private unauthenticated reads, same-origin validation/foreign-origin rejection and independent browser sign-in/expected identity/role/logout for **all ten** existing hosted personas. No response overrides, seeding or maintenance credentials were used.
- Live upload smoke: a newly created private synthetic Books draft accepted PNG upload, produced WebP without EXIF metadata, denied anonymous photo access, and rejected a 4 MiB + 1-byte input with application validation. Its photo was removed and that QA draft cancelled through normal owner actions. Nothing was published or dispatched.
- Live responsive Chromium checks: nine public routes at 320/390/768/1440px (36 route/viewport combinations), visible headings, no horizontal overflow and no uncaught browser exceptions. Homepage mobile/desktop screenshots were inspected. These are automated browser/screenshot checks, not interactive or physical-device testing.
- No new hosted migration was needed; the previously verified 25 migrations remain the deployment schema.

Ignored local evidence: `supabase/.temp/vercel-final-ci.log`, `vercel-final-platform-build.log`, `vercel-production-deployment.json`, `vercel-live-services-personas.log`, `vercel-upload-smoke-result.json` and `vercel-responsive.log`. Account manifests/passwords remain private and excluded from both Git and upload artifacts. This project is deliberately deployed through the exact-commit CLI workflow; automatic Git deployments are not enabled.

## Remaining release evidence

Interactive browser access remains unavailable in this environment. Physical-device/camera QA, a matching video, official eligibility and submission receipt remain unverified. The later [Groq deployment](groq.md) is configured and live-verified. Auth throttling is per worker with provider limits; AI authorization additionally uses the shared database account limit. Shared production auth throttling and real-food operations require separate operational work. P6 `RELEASE_READY` therefore remains pending even though the requested synthetic web deployment is live.

## Cloudinary sample-image follow-up

The owner-requested banner removal and Cloudinary resource images are released from main implementation `59b2e83` in Singapore. Full CI 52932698104, the 26th hosted migration, all 12 external image deliveries, private-read protection, all ten persona sign-ins and 40 public route/viewport combinations pass. Manual production deployment `dpl_84m4rCV3AtYvwoafdpDm2FPeoLAq` has matching source/review metadata and `sin1`; see [the detailed evidence](cloudinary-sample-images.md). Original image credits and CC0 terms are in README; credentials remain private.

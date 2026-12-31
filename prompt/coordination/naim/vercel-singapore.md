# Vercel Singapore deployment

The user authorized Vercel deployment in Singapore and required a pull before every push. The owner's instruction to keep account passwords out of Git and public artifacts remains in force.

## Configuration

- Project: `orpon`, scope `soyebuzamannaims-projects`, existing Hobby plan; no paid resources added.
- Canonical production origin: `https://orpon-mocha.vercel.app`. Configuration alone does not establish a live deployment.
- Node 22.x, compatible with the tested 22.23.1 minimum; npm 12.2.2 installs the unchanged dependency graph from the lockfile.
- Function region `sin1` in both `vercel.json` and the verified project default. Static assets remain CDN-delivered.
- Production configuration contains the exact canonical `APP_URL`, hosted Supabase URL/public publishable key, demo mode enabled, real prepared food/fixtures/seeding disabled. No maintenance database URL, service-role key, Cloudinary credential or demo password was uploaded.
- Optional Groq is unconfigured; manual listing creation remains available.
- Photo uploads are bounded to 4 MiB with multipart headroom; client and server share the executable contract limit. Re-encoding and private Storage policies remain enabled.
- `.vercelignore` excludes local credentials, private account manifests, maintenance scripts and development material. The actual upload dry run was checked; the generated platform artifact was scanned against 13 private values with zero matches.

## Candidate checks

`a80938a7cc8db6a65c85e7996642be5bf0c0b29b` merged the newly pulled `05a4215` security commit without rewriting authorship. Local lint/typecheck, 98 unit tests, production build and the real Vercel platform build passed. The latter used a clean detached checkout, only approved deployment environment values and Node 22.23.1/npm 12.2.2; all three generated functions use `nodejs22.x`.

The first full CI attempt failed before SQL tests because a runner Docker port was occupied and an image registry returned a rate limit. Only the failed database job was rerun; its final result and the deployed SHA must be recorded below when verified.

Interactive browser access remains unavailable in this environment. Automated Chromium checks are distinct from manual visual/device/camera QA. Public HTTPS/deployment, final full CI and live account checks remain pending at this documentation revision. Video, official eligibility and submission are separate human release work.

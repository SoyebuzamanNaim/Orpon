# Cloudinary sample images and banner follow-up

On 31 December 2026 the owner requested removal of the global “No real food distribution” website banner, use of freely reusable images for the existing dummy listings, original-source attribution in README, and then explicitly requested Cloudinary upload and delivery. This supplements the previously authorized hosted seed, migration and Singapore deployment workflow. The README synthetic-data disclosure and server-side food restrictions remain in effect.

The banner markup and its unused CSS are removed; the landing-page regression now asserts absence. Source pages were checked for CC0 terms. Ten distinct CC0 reference assets (nine photographs and one OpenClipart desk-fan illustration) were bounded, stripped of metadata, uploaded to the existing configured Cloudinary account and downloaded again to verify format, dimensions and size. No dependency was added. The private operation log/checkpoints are under ignored `supabase/.temp/cc0-photos/`; credentials are excluded from Git and deployment.

An additive forward migration introduces a nullable, restricted Cloudinary `delivery_url` for the explicitly provisioned sample records. The photo read RPC first executes the existing authorization/visibility logic. Only then may the server return a temporary, non-cacheable redirect to a versioned Cloudinary WebP in `orpon/sample-content`. Ordinary image uploads, Storage policies and all listing/food/allocation state machines retain their existing behavior. The prior RPC is revoked from direct client execution. README records every original source, license and reuse/transformation.

Validation and final hosted/deployment evidence will be appended after execution; this note makes no readiness claim.

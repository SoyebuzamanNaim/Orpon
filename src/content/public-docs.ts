import { z } from "zod";
import { RoleSchema } from "@/contracts";

export const PublicDocsSchema = z.strictObject({
  project: z.literal("Orpon"),
  phase: z.string(),
  overview: z.string(),
  syntheticDataNotice: z.string(),
  features: z.array(z.string()),
  setup: z.array(z.string()),
  testCommands: z.array(z.string()),
  demoAccounts: z.array(z.strictObject({ role: RoleSchema, email: z.email(), password: z.string() })),
  limitations: z.array(z.string()),
  disclosures: z.array(z.strictObject({ name: z.string(), contribution: z.string(), license: z.string() })),
});

// Jihad renders this adapter at /docs; no real account or secret belongs here.
export const publicDocs = PublicDocsSchema.parse({
  project: "Orpon",
  phase: "Integrated synthetic workflows; hosted schema verified",
  overview: "A cross-sector platform for safe food rescue and non-food redistribution, aligned with SDG 17 target 17.17.",
  syntheticDataNotice: "Synthetic demonstration only. No real food distribution or real personal data is permitted.",
  features: [
    "Accounts, approved roles, organizations, verification and consented staff invitations.",
    "Food and item listings, bounded photos, needs, receiving capacity and explainable matching.",
    "Atomic partial reservations, qualified volunteer availability, separate handover confirmations, recall and traced custody disposition.",
    "Mutually accepted partnerships, private campaign drafts, invitations, multi-donor contributions and confirmed impact.",
    "Participant-only messages, notifications, reported-conversation moderation and restricted audit history.",
    "Recurring draft templates, server-computed actions, approved pickup points and configurable fair allocation.",
    "Business waste trends, scoped CSV exports, confirmed receipts, recipient-confirmed in-kind support and optional editable AI wording.",
    "Responsive PWA, public-only offline fallback, map/list fallback and QR/PIN handover.",
  ],
  setup: ["Use Node from .nvmrc and npm 12.2.2", "npm ci", "Keep credentials in ignored .env or .env.local, avoiding conflicting copies", "Apply migrations to the authorized isolated Supabase database", "npm run dev"],
  testCommands: ["npm run lint", "npm run typecheck", "npm test", "npm run test:db", "npm run build", "npm run test:api", "npm run test:e2e"],
  demoAccounts: [],
  limitations: [
    "The configured hosted schema and all ten synthetic account roles were verified after the authorized migration upgrade. Demo credentials are shared privately with the owner and are not published. Video, physical-device QA and submission remain pending verification. Deployment evidence is recorded in the repository gate ledger.",
    "Real food distribution is disabled. Prepared-food qualifications, handling and results are synthetic; no software review is a food-safety certificate.",
    "Recurring drafts and recipient-scoped reminders run through authorized user activity. No unattended scheduler publishes food or confirms delivery.",
    "Optional AI requires a configured Groq key and model. Manual listing creation remains available without the provider.",
    "Browser tests emulate mobile and tablet sizes. Physical camera scanning, physical devices and a public hosted build require separate checks.",
    "Private verification-document uploads are not accepted; applications use minimal fictional text details.",
    "Application sign-in throttling is per worker, alongside provider limits. A real multi-instance service needs a shared application limiter.",
  ],
  disclosures: [
    { name: "OpenAI Codex, Ponytail and Caveman skills", contribution: "AI-assisted scaffold, contracts, configuration, tests and documentation under Naim's direction.", license: "Provider terms; Ponytail and Caveman MIT" },
    { name: "Codex frontend assistance", contribution: "Jihad directed specialist agents, the local frontend-design skill and cached Prettier during earlier UI work. Later editorial components, illustrations and motion were authored for Orpon.", license: "Provider and local tool terms" },
    { name: "Cantarell and Noto Serif", contribution: "Self-hosted body and display fonts. License files are included under public/fonts; no external font service is contacted.", license: "SIL Open Font License 1.1" },
    { name: "OpenAI image generation", contribution: "Jihad directed the generated community-handover illustration used on the homepage. It depicts fictional cooperation, not an actual distribution or beneficiary.", license: "Provider terms" },
    { name: "Next.js / React / Tailwind CSS", contribution: "Standard framework scaffold, rendering and styling.", license: "MIT" },
    { name: "TypeScript", contribution: "Static type checking.", license: "Apache-2.0" },
    { name: "Supabase SDK / SSR / CLI", contribution: "User-scoped cookie auth, database RPCs and isolated synthetic test tooling.", license: "MIT" },
    { name: "Zod / Vitest / ESLint / server-only", contribution: "Contract validation, unit tests, lint and server import boundary.", license: "MIT" },
    { name: "Playwright", contribution: "Isolated browser checks and real cross-role partnership, rescue, coordination and enhancement journeys.", license: "Apache-2.0" },
    { name: "Sharp / libvips", contribution: "Bounded image decoding, resizing and WebP re-encoding with metadata removal.", license: "Apache-2.0 / LGPL-2.1-or-later; bundled notices apply" },
    { name: "Groq (optional)", contribution: "Chooses a bounded description style from categorical inputs when configured. No private free text or safety facts are generated.", license: "Provider terms" },
    { name: "Leaflet and OpenStreetMap", contribution: "Optional map with a list fallback; tile availability and provider policy apply.", license: "Leaflet BSD-2-Clause; OpenStreetMap attribution and tile policy" },
  ],
});

export type PublicDocs = z.infer<typeof PublicDocsSchema>;

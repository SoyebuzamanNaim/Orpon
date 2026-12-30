import { z } from "zod";
import { RoleSchema } from "@/contracts";

export const PublicDocsSchema = z.strictObject({
  project: z.literal("Orpon"),
  phase: z.string(),
  overview: z.string(),
  syntheticDataNotice: z.string(),
  setup: z.array(z.string()),
  testCommands: z.array(z.string()),
  demoAccounts: z.array(z.strictObject({ role: RoleSchema, email: z.email(), password: z.string() })),
  limitations: z.array(z.string()),
  disclosures: z.array(z.strictObject({ name: z.string(), contribution: z.string(), license: z.string() })),
});

// Jihad renders this adapter at /docs; no real account or secret belongs here.
export const publicDocs = PublicDocsSchema.parse({
  project: "Orpon",
  phase: "P2–P5 integration and release validation in progress",
  overview: "A cross-sector platform for safe food rescue and non-food redistribution, aligned with SDG 17 target 17.17.",
  syntheticDataNotice: "Synthetic demonstration only. No real food distribution or real personal data is permitted.",
  setup: ["Use Node from .nvmrc and npm 12.2.2", "npm ci", "Keep credentials in ignored .env or .env.local, avoiding conflicting copies", "Apply migrations to the authorized isolated Supabase database", "npm run dev"],
  testCommands: ["npm run lint", "npm run typecheck", "npm test", "npm run test:db", "npm run build", "npm run test:api", "npm run test:e2e"],
  demoAccounts: [],
  limitations: [
    "Foundation, rescue, partnership and coordination APIs and frontend screens are present; full real-browser integration is still being verified.",
    "Seven synthetic role accounts passed hosted Singapore login/session/logout checks; credentials remain private pending an authorized public demo release.",
    "P5 frontend and backend contract alignment, real workflows, and hosted migrations remain pending verification. Some enhancements are incomplete.",
    "Real prepared-food operations are disabled pending validated local policy and authorization.",
    "No public deployment or completed partnership, allocation, delivery, or impact workflow is claimed.",
  ],
  disclosures: [
    { name: "OpenAI Codex, Ponytail and Caveman skills", contribution: "AI-assisted scaffold, contracts, configuration, tests and documentation under Naim's direction.", license: "Provider terms; Ponytail and Caveman MIT" },
    { name: "Codex frontend assistance", contribution: "Jihad directed specialist agents, the local frontend-design skill and cached Prettier; original UI and system fonts, no external assets.", license: "Provider and local tool terms" },
    { name: "Next.js / React / Tailwind CSS", contribution: "Standard framework scaffold, rendering and styling.", license: "MIT" },
    { name: "TypeScript", contribution: "Static type checking.", license: "Apache-2.0" },
    { name: "Supabase SDK / SSR / CLI", contribution: "User-scoped cookie auth, database RPCs and isolated synthetic test tooling.", license: "MIT" },
    { name: "Zod / Vitest / ESLint / server-only", contribution: "Contract validation, unit tests, lint and server import boundary.", license: "MIT" },
    { name: "Playwright", contribution: "Browser runner for foundation UI and real API journeys.", license: "Apache-2.0" },
    { name: "Leaflet and OpenStreetMap", contribution: "Optional map with a list fallback; tile availability and provider policy apply.", license: "Leaflet BSD-2-Clause; OpenStreetMap attribution and tile policy" },
  ],
});

export type PublicDocs = z.infer<typeof PublicDocsSchema>;

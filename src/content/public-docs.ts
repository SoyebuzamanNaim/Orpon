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
  phase: "P0 bootstrap",
  overview: "A cross-sector platform for safe food rescue and non-food redistribution, aligned with SDG 17 target 17.17.",
  syntheticDataNotice: "Synthetic demonstration only. No real food distribution or real personal data is permitted.",
  setup: ["Use Node from .nvmrc and npm 12.2.2", "npm ci", "Copy .env.example to .env.local and configure local Supabase", "npm run dev"],
  testCommands: ["npm run lint", "npm run typecheck", "npm test", "npm run test:db", "npm run test:e2e", "npm run build"],
  demoAccounts: [],
  limitations: [
    "P0 contains the scaffold and P1 contracts; authentication and domain APIs are not implemented.",
    "No demo login exists until the P1 synthetic seed and authentication are verified.",
    "The /docs page and browser tests await Jihad's implementation.",
    "Real prepared-food operations are disabled pending validated local policy and authorization.",
    "No public deployment or completed partnership, allocation, delivery, or impact workflow is claimed.",
  ],
  disclosures: [
    { name: "OpenAI Codex, Ponytail and Caveman skills", contribution: "AI-assisted scaffold, contracts, configuration, tests and documentation under Naim's direction.", license: "Provider terms; Ponytail and Caveman MIT" },
    { name: "Next.js / React / Tailwind CSS", contribution: "Standard framework scaffold, rendering and styling.", license: "MIT" },
    { name: "TypeScript", contribution: "Static type checking.", license: "Apache-2.0" },
    { name: "Supabase SDK / SSR / CLI", contribution: "Database/auth tooling; account workflow follows in P1.", license: "MIT" },
    { name: "Zod / Vitest / ESLint / server-only", contribution: "Contract validation, unit tests, lint and server import boundary.", license: "MIT" },
    { name: "Playwright", contribution: "Browser test runner for Jihad's subsequent real API journeys.", license: "Apache-2.0" },
    { name: "Leaflet", contribution: "Installed map dependency for P2; no map or tile service active in P0.", license: "BSD-2-Clause" },
  ],
});

export type PublicDocs = z.infer<typeof PublicDocsSchema>;

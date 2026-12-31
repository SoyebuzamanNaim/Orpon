import type { Metadata } from "next";
import Link from "next/link";
import { DocumentLayout } from "@/components/document-layout";
import { PageHeading } from "@/components/page-heading";
import { publicDocs } from "@/content/public-docs";
import { Notice } from "@/components/ui";

export const metadata: Metadata = { title: "Project documentation" };

const roles = [
  {
    name: "Guest",
    scope:
      "Browse public listings, community needs, verified partners, active campaigns, aggregate impact, safety policy and docs. No claims or private data.",
  },
  {
    name: "Individual",
    scope:
      "List non-food items and eligible household food (after verification), post needs, claim eligible resources, message participants and confirm handover receipt.",
  },
  {
    name: "Verified Food Business",
    scope:
      "Publish food/non-food surplus, approve partial/full claims, join partnerships and campaigns, manage templates/recurrences and track waste analytics.",
  },
  {
    name: "Verified NGO / Community",
    scope:
      "Declare per-category receiving capacity, post needs and assisted needs, create collaborative campaigns, form partnerships and confirm deliveries.",
  },
  {
    name: "Volunteer",
    scope:
      "Set availability slots and capacity, accept eligible non-conflicting delivery tasks, confirm pickup/delivery and report failures.",
  },
  {
    name: "Sponsor",
    scope:
      "Publish in-kind support only (transport, packaging, storage, venue, equipment). No currency, payments or financial ledger.",
  },
  {
    name: "Admin / Food Reviewer",
    scope:
      "Review verifications, moderate reports and conversations, approve pickup points, manage fair-allocation rules, issue batch recalls and inspect audits. Qualified food-review authority is granted separately from general admin status.",
  },
];

const apiGroups = [
  {
    group: "Auth & Session",
    routes:
      "/api/v1/auth/register, /login, /logout, /auth/callback, /me, /me/profile, /dashboard, /activity",
  },
  {
    group: "Organizations & Verification",
    routes:
      "/api/v1/organizations, /[id], /[id]/capacity, /[id]/reliability, /[id]/members, /verification-requests",
  },
  {
    group: "Donations, Photos & Needs",
    routes:
      "/api/v1/donations, /me/donations, /[id], /[id]/actions, /[id]/food-review, /[id]/photos, /needs, /matches",
  },
  {
    group: "Claims, Tasks & Handover",
    routes:
      "/api/v1/claims, /[id]/actions, /[id]/alternatives, /[id]/reassign, /tasks, /[id]/handover-token, /[id]/redeem-handover, /allocations/[id]/receipt",
  },
  {
    group: "Partnerships, Campaigns & Impact",
    routes:
      "/api/v1/partnerships, /campaigns, /[id]/participants, /[id]/contributions, /impact, /me/impact, /reports/impact-export",
  },
  {
    group: "Coordination & Enhancements",
    routes:
      "/api/v1/conversations, /notifications, /pickup-points, /availability, /recurrences, /listing-templates, /sponsor-offers, /organizations/[id]/waste-records, /ai/listing-draft",
  },
  {
    group: "Admin & Safety",
    routes:
      "/api/v1/reports, /food-batches/[id]/recall, /food-batches/[id]/incident, /allocation-policy, /admin/*",
  },
];

const repoDocFiles = [
  { file: "docs/README.md", desc: "Documentation index and quick start" },
  { file: "docs/ARCHITECTURE.md", desc: "Tech stack, Mermaid flow diagram, folder map and patterns" },
  { file: "docs/FEATURES_AND_WORKFLOWS.md", desc: "All roles, core workflows and enhancements" },
  { file: "docs/API_REFERENCE.md", desc: "Full catalog of 90 /api/v1/* handlers and contracts" },
  { file: "docs/DATABASE_AND_MIGRATIONS.md", desc: "38-table schema, 27 migrations, RLS, indexes and pgTAP" },
  { file: "docs/LOCAL_SETUP_AND_TESTING.md", desc: "Docker setup, env config, demo seed and test commands" },
  { file: "docs/SECURITY_AND_SAFETY.md", desc: "OWASP controls, food-safety governance and privacy limits" },
];

export default function DocsPage() {
  return (
    <DocumentLayout
      sections={[
        { id: "workflows", title: "Implemented workflows" },
        { id: "roles", title: "Roles and permissions" },
        { id: "architecture", title: "Architecture and stack" },
        { id: "workspace", title: "Using the workspace" },
        { id: "api-overview", title: "API and error contract" },
        { id: "database", title: "Database and migrations" },
        { id: "security-safety", title: "Security and food safety" },
        { id: "offline-support", title: "Offline and device support" },
        { id: "setup", title: "Setup" },
        { id: "tests", title: "Test commands" },
        { id: "accounts", title: "Account access" },
        { id: "limitations", title: "Limitations" },
        { id: "repo-docs", title: "Repository docs folder" },
        { id: "assets", title: "Current visual assets" },
        { id: "contributions", title: "Tools and contributions" },
      ]}
    >
      <PageHeading icon="info" title="Project documentation">
        <p>{publicDocs.overview}</p>
        <p className="muted">Current phase · {publicDocs.phase}</p>
      </PageHeading>
      <Notice>{publicDocs.syntheticDataNotice}</Notice>

      <section id="workflows" className="panel stack">
        <h2>Implemented workflows</h2>
        <ul className="readable-list">
          {publicDocs.features.map((feature) => (
            <li key={feature}>{feature}</li>
          ))}
        </ul>
      </section>

      <section id="roles" className="panel stack">
        <h2>Roles and permissions</h2>
        <p>
          Accounts may hold multiple approved roles, validated server-side on
          every request. Users cannot self-assign privileged reviewer or admin
          authority.
        </p>
        <ul className="readable-list">
          {roles.map((role) => (
            <li key={role.name}>
              <strong>{role.name}:</strong> {role.scope}
            </li>
          ))}
        </ul>
      </section>

      <section id="architecture" className="panel stack">
        <h2>Architecture and stack</h2>
        <ul className="readable-list">
          <li>
            <strong>Frontend & routing:</strong> Next.js 16.5.3 (App Router,
            Turbopack, Cache Components), React 19.3.1, TypeScript (strict),
            Tailwind CSS v4, Leaflet/OpenStreetMap with list fallback.
          </li>
          <li>
            <strong>Shared contracts:</strong> Frozen Zod schemas in{" "}
            <code>src/contracts/</code> validate both API inputs/outputs and
            typed client requests.
          </li>
          <li>
            <strong>Server boundary:</strong> 13 <code>server-only</code>{" "}
            modules enforce Origin/CSRF checks, duplicate-query rejection,
            bounded JSON/image parsing, <code>Idempotency-Key</code> support and
            standard error envelopes across 90 route handlers.
          </li>
          <li>
            <strong>Database & auth:</strong> PostgreSQL 17 with cookie-based
            Supabase Auth (<code>HttpOnly</code>, <code>SameSite=Lax</code>,{" "}
            <code>Secure</code> on HTTPS) and user-scoped{" "}
            <code>security definer</code> RPCs.
          </li>
          <li>
            <strong>Media pipeline:</strong> <code>sharp</code> re-encodes
            uploaded JPEG/PNG/WebP images (max 4 MiB, 16 MP) to bounded WebP
            with EXIF metadata stripped.
          </li>
        </ul>
      </section>

      <section id="workspace" className="panel stack">
        <h2>Using the workspace</h2>
        <p>
          Browse <Link href="/explore">resources</Link>,{" "}
          <Link href="/needs">community needs</Link> and{" "}
          <Link href="/campaigns">campaigns</Link>. Sign in to use donations,
          claims, handovers and organization tools.
        </p>
        <p>
          A request is not a reservation. Pledged contributions do not count as
          delivered resources. Only the connected service can approve
          quantities, authorize a pickup or confirm receipt.
        </p>
        <p>
          If a service is unavailable, the screen reports it and keeps your form
          entries. A lost connection may occur after a request is received;
          refresh current status before retrying. The app does not replace
          missing services with simulated successes or sample impact totals.
        </p>
      </section>

      <section id="api-overview" className="panel stack">
        <h2>API and error contract</h2>
        <p>
          All mutating requests require matching <code>Origin</code>, reject{" "}
          <code>Sec-Fetch-Site: cross-site</code> and accept{" "}
          <code>Idempotency-Key</code>. Responses use{" "}
          <code>{"{ data, meta: { requestId } }"}</code> or{" "}
          <code>{"{ error: { code, message, fieldErrors?, requestId } }"}</code>.
        </p>
        <ul className="readable-list">
          {apiGroups.map((item) => (
            <li key={item.group}>
              <strong>{item.group}:</strong> <code>{item.routes}</code>
            </li>
          ))}
        </ul>
        <p className="muted">
          Anonymous <code>GET /api/v1/impact</code> uses{" "}
          <code>public, s-maxage=15, stale-while-revalidate=30</code> with{" "}
          <code>Vary: Cookie</code>; private and authenticated responses use{" "}
          <code>private, no-store</code>.
        </p>
      </section>

      <section id="database" className="panel stack">
        <h2>Database and migrations</h2>
        <p>
          The schema comprises <strong>38 tables</strong> (35 in{" "}
          <code>public</code> with RLS enabled and direct access revoked, plus 3
          internal tables in <code>orpon_private</code>),{" "}
          <strong>27 ordered immutable migrations</strong>,{" "}
          <strong>22 explicit indexes</strong> and{" "}
          <strong>7 public RPC entrypoints</strong> (<code>orpon_foundation</code>,{" "}
          <code>orpon_rescue</code>, <code>orpon_partnerships</code>,{" "}
          <code>orpon_coordination</code>, <code>orpon_enhancements</code>,{" "}
          <code>orpon_completion</code>, <code>orpon_photos</code>).
        </p>
        <p className="muted">
          Database permissions and invariants are verified by 22 pgTAP test
          files (286 assertions) under <code>tests/db/</code>.
        </p>
      </section>

      <section id="security-safety" className="panel stack">
        <h2>Security and food safety</h2>
        <ul className="readable-list">
          <li>
            <strong>Food approval:</strong> Donors require approved{" "}
            <code>food_donor_reviews</code>; every food batch enters{" "}
            <code>PENDING_REVIEW</code> and requires independent{" "}
            <code>FOOD_REVIEW</code> approval before publication.
          </li>
          <li>
            <strong>Prohibited items:</strong> Customer plate leftovers,
            expired/recalled food, unknown storage history, medicines and
            hazardous items are rejected.
          </li>
          <li>
            <strong>Whole-batch recall:</strong> Recalled batches immediately
            block claims/pickups, quarantine pending claims and require
            documented disposition.
          </li>
          <li>
            <strong>Privacy & headers:</strong> Only coarse community areas
            appear publicly. Responses enforce CSP (<code>form-action &apos;self&apos;</code>),{" "}
            <code>X-Frame-Options: DENY</code>, <code>nosniff</code>, formula-neutralized
            CSV exports and <code>redirect: &quot;error&quot;</code> on optional AI calls.
          </li>
        </ul>
        <p>
          See full policy details on <Link href="/safety">Safety & privacy</Link>.
        </p>
      </section>

      <section id="offline-support" className="panel stack">
        <h2>Offline and device support</h2>
        <p>
          Installation is offered by supporting browsers. The offline cache
          contains only a public fallback page and application icons; private
          pages, messages, stock, authentication and map tiles are excluded. No
          changes are queued while offline.
        </p>
        <p>
          Maps have a list and area-filter fallback. QR scanning starts only
          after you choose it and requires browser support and camera
          permission. The eight-digit handover PIN remains available without a
          camera.
        </p>
      </section>

      <section id="setup" className="panel stack">
        <h2>Setup</h2>
        <ol className="readable-list">
          {publicDocs.setup.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>

      <section id="tests" className="panel stack">
        <h2>Test commands</h2>
        <ul className="command-list">
          {publicDocs.testCommands.map((command) => (
            <li key={command}>
              <code>{command}</code>
            </li>
          ))}
        </ul>
        <p className="muted">
          Commands requiring a database or running application need the
          authorized isolated environment. Run <code>npm run db:reset:local</code>{" "}
          before <code>npm run test:db</code>.
        </p>
      </section>

      <section id="accounts" className="panel stack">
        <h2>Account access</h2>
        {publicDocs.demoAccounts.length === 0 ? (
          <p className="muted">
            The local seed creates private throwaway accounts under ignored{" "}
            <code>supabase/.temp/demo-accounts-*.json</code>. Hosted credentials
            are provided privately by the project owner.
          </p>
        ) : (
          <ul className="readable-list">
            {publicDocs.demoAccounts.map((account) => (
              <li key={account.email}>
                <strong>{account.role}</strong>
                <div>
                  Email <code>{account.email}</code>
                </div>
                <div>
                  Password <code>{account.password}</code>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="limitations" className="panel stack">
        <h2>Limitations</h2>
        <ul className="readable-list">
          {publicDocs.limitations.map((limitation) => (
            <li key={limitation}>{limitation}</li>
          ))}
        </ul>
      </section>

      <section id="repo-docs" className="panel stack">
        <h2>Repository docs folder</h2>
        <p>Complete Markdown documentation lives under <code>docs/</code> in the repository:</p>
        <ul className="readable-list">
          {repoDocFiles.map((item) => (
            <li key={item.file}>
              <code>{item.file}</code> — {item.desc}
            </li>
          ))}
        </ul>
      </section>

      <section id="assets" className="panel stack">
        <h2>Current visual assets</h2>
        <p>
          The interface uses self-hosted Cantarell for body text and controls,
          with Noto Serif for the editorial display headings. Both fonts use the
          SIL Open Font License 1.1:{" "}
          <a href="/fonts/Cantarell-LICENSE.txt">Cantarell license</a> and{" "}
          <a href="/fonts/NotoSerif-LICENSE.txt">Noto Serif license</a>.
          Browsers do not contact an external font service.
        </p>
        <p>
          The{" "}
          <a href="/images/community-handover.png">homepage handover image</a>{" "}
          was generated with OpenAI image generation under Jihad’s direction. It
          illustrates cooperation and does not document an actual distribution
          or beneficiary. The interactive rescue story is an illustrative
          workflow, not a live listing or delivery result.
        </p>
        <p>
          The editorial and motion refinement uses{" "}
          <a
            href="https://not-wasted-hacktn.netlify.app/"
            target="_blank"
            rel="noreferrer"
          >
            Not Wasted
          </a>{" "}
          as a visual reference supplied by the user. Orpon’s components,
          resource illustrations, copy and application flows were authored for
          this project.
        </p>
        <p className="muted">
          Contribution entries below also preserve the tools and visual choices
          used in earlier implementation phases.
        </p>
      </section>

      <section id="contributions" className="panel stack">
        <h2>Tools and contributions</h2>
        <div className="disclosures">
          {publicDocs.disclosures.map((disclosure) => (
            <article key={disclosure.name}>
              <h3>{disclosure.name}</h3>
              <p>{disclosure.contribution}</p>
              <p className="muted">License · {disclosure.license}</p>
            </article>
          ))}
        </div>
      </section>
    </DocumentLayout>
  );
}

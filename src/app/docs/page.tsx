import type { Metadata } from "next";
import { DocumentLayout } from "@/components/document-layout";
import { PageHeading } from "@/components/page-heading";
import { publicDocs } from "@/content/public-docs";
import { Notice } from "@/components/ui";
import Link from "next/link";

export const metadata: Metadata = { title: "Project documentation" };

export default function DocsPage() {
  return (
    <DocumentLayout
      sections={[
        { id: "workflows", title: "Implemented workflows" },
        { id: "workspace", title: "Using the workspace" },
        { id: "offline-support", title: "Offline and device support" },
        { id: "setup", title: "Setup" },
        { id: "tests", title: "Test commands" },
        { id: "accounts", title: "Demo accounts" },
        { id: "limitations", title: "Limitations" },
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
          authorized isolated environment.
        </p>
      </section>
      <section id="accounts" className="panel stack">
        <h2>Demo accounts</h2>
        {publicDocs.demoAccounts.length === 0 ? (
          <p className="muted">
            The local seed creates private throwaway accounts. Hosted
            credentials are published after the exact public build is verified.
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

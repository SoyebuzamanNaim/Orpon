import type { Metadata } from "next";
import { publicDocs } from "@/content/public-docs";
import { Notice } from "@/components/ui";

export const metadata: Metadata = { title: "Project documentation" };

export default function DocsPage() {
  return (
    <div className="content-page stack">
      <header className="page-heading">
        <h1>Project documentation</h1>
        <p>{publicDocs.overview}</p>
        <p className="muted">Current phase · {publicDocs.phase}</p>
      </header>
      <Notice>{publicDocs.syntheticDataNotice}</Notice>
      <section className="panel stack">
        <h2>Setup</h2>
        <ol className="readable-list">
          {publicDocs.setup.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>
      <section className="panel stack">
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
      <section className="panel stack">
        <h2>Demo accounts</h2>
        {publicDocs.demoAccounts.length === 0 ? (
          <p className="muted">
            Verified hosted demo accounts will appear here when available.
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
      <section className="panel stack">
        <h2>Limitations</h2>
        <ul className="readable-list">
          {publicDocs.limitations.map((limitation) => (
            <li key={limitation}>{limitation}</li>
          ))}
        </ul>
      </section>
      <section className="panel stack">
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
    </div>
  );
}

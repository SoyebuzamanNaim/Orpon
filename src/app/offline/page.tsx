import Link from "next/link";

export default function OfflinePage() {
  return (
    <section className="content-page stack">
      <header className="page-heading">
        <h1>Reconnect to continue</h1>
        <p>
          Orpon needs a live connection to check quantities, expiry, permissions
          and handover status.
        </p>
      </header>
      <div className="panel stack">
        <h2>Your next step</h2>
        <p>
          Connect to the internet, then reopen your workspace to get the current
          status. A request is only reserved after server approval, and a
          delivery is only complete after the authorized recipient confirms it.
        </p>
        <Link className="button" href="/portal">
          Open your workspace
        </Link>
      </div>
      <p className="muted">
        Private pages, messages, maps and available stock are never saved in the
        offline cache. No changes are queued for later submission.
      </p>
    </section>
  );
}

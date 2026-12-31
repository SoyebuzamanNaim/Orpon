import type { Metadata } from "next";
import Link from "next/link";
import { PageHeading } from "@/components/page-heading";

export const metadata: Metadata = {
  title: "Offline",
};

export default function OfflinePage() {
  return (
    <section className="content-page stack">
      <PageHeading icon="clock" title="Reconnect to continue">
        Orpon needs a live connection to check quantities, expiry, permissions
        and handover status.
      </PageHeading>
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

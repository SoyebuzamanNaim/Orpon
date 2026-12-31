import type { Metadata } from "next";
import { DocumentLayout } from "@/components/document-layout";
import { PageHeading } from "@/components/page-heading";
import Link from "next/link";
import { Notice } from "@/components/ui";

export const metadata: Metadata = { title: "Safety and privacy" };

export default function SafetyPage() {
  return (
    <DocumentLayout
      sections={[
        { id: "food-eligibility", title: "Food eligibility" },
        { id: "privacy", title: "Privacy and verification" },
        { id: "accountability", title: "Clear handover and accountability" },
        { id: "preview", title: "Understand this preview" },
      ]}
    >
      <PageHeading icon="shield" title="Care comes first.">
        Sharing resources starts with clear responsibilities, careful handling
        and respect for people’s privacy.
      </PageHeading>
      <Notice>
        Synthetic demonstration only. Real food distribution is disabled. Real
        prepared-food operations require validated local policy and
        authorization.
      </Notice>
      <section id="food-eligibility" className="panel stack">
        <h2>Food eligibility</h2>
        <p>
          Food rescue workflows require source-specific handling information,
          appropriate storage, packaging and qualified review. Every batch needs
          its own checks.
        </p>
        <p>
          Plate leftovers, expired or recalled food, suspected contamination and
          food with uncertain storage history are prohibited. Household
          prepared-food operations require an approved donor and validated
          operating procedures.
        </p>
        <p>
          Account verification records an application decision. A food-check
          pass is not a food safety certificate.
        </p>
      </section>
      <section id="privacy" className="panel stack">
        <h2>Privacy and verification</h2>
        <p>
          Use synthetic details in this demonstration. Verification applications
          should contain the minimum supporting information. Keep real identity
          documents, private messages, addresses and personal contact details
          out of demo evidence.
        </p>
        <p>
          Public profiles show organization capabilities and service areas.
          Exact private locations and beneficiary identities must stay within
          authorized operational contexts.
        </p>
      </section>
      <section id="accountability" className="panel stack">
        <h2>Clear handover and accountability</h2>
        <p>
          Resource-sharing workflows include server-validated availability,
          authorized claims, separate handover confirmations and recall
          handling. Requests and pledges must be distinguished from confirmed
          deliveries.
        </p>
        <p>
          Safety concerns and changes in handling conditions require review
          before further action.
        </p>
      </section>
      <section id="preview" className="panel stack">
        <h2>Understand this preview</h2>
        <p>
          Read the project documentation for the current workflows, limitations,
          setup and contribution disclosures. Hosted deployment and real-world
          operations require their own verification.
        </p>
        <p>
          <Link href="/docs" className="text-link">
            Open project documentation
          </Link>
        </p>
      </section>
    </DocumentLayout>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { z } from "zod";
import { PublicOrganizationSchema, pageSchema } from "@/contracts";
import { CreatePartnershipSchema } from "@/contracts/partnerships";
import { Field, Notice, Status } from "@/components/ui";
import { communityPages, partnershipSchema } from "@/lib/client/community-api";
import { useSession } from "@/lib/client/session";
import {
  EntityActions,
  EntityForm,
  Heading,
  NoRecords,
  Pager,
  ResourceState,
  dateText,
  encoded,
  readable,
  useResource,
} from "./shared";

const organizationsSchema = pageSchema(PublicOrganizationSchema);
const requestSchema = CreatePartnershipSchema;

export function Partnerships() {
  const { activeOrganizationId } = useSession();
  const searchParams = useSearchParams();
  const [state, setState] = useState("");
  const [cursor, setCursor] = useState<string>();
  const resource = useResource(
    "/partnerships",
    communityPages.partnerships,
    { cursor },
    !!activeOrganizationId,
  );
  const directory = useResource("/organizations", organizationsSchema, {
    limit: 100,
  });
  const partners =
    directory.data?.data.filter(
      (org) =>
        org.id !== activeOrganizationId && org.verificationState === "APPROVED",
    ) ?? [];
  const proposedPartner = searchParams.get("partner");
  const selectedPartner = partners.some(
    (partner) => partner.id === proposedPartner,
  )
    ? proposedPartner!
    : "";
  const visible =
    resource.data?.data.filter(
      (partner) =>
        (partner.requesterOrgId === activeOrganizationId ||
          partner.recipientOrgId === activeOrganizationId) &&
        (!state || partner.state === state),
    ) ?? [];
  function requestedActions(partner: z.output<typeof partnershipSchema>) {
    if (
      partner.requesterOrgId !== activeOrganizationId &&
      partner.recipientOrgId !== activeOrganizationId
    )
      return [];
    if (partner.state === "REQUESTED")
      return partner.requesterOrgId === activeOrganizationId
        ? ["WITHDRAW"]
        : ["ACCEPT", "DECLINE"];
    if (partner.state === "ACCEPTED") return ["PAUSE", "END"];
    if (partner.state === "PAUSED")
      return partner.resumeRequestedBy === activeOrganizationId
        ? ["END"]
        : ["RESUME", "END"];
    return [];
  }
  return (
    <section className="stack">
      <Heading
        icon="partners"
        title="Partnerships"
        actions={
          <Link href="/partners" className="button secondary">
            Find partners
          </Link>
        }
      >
        Agree on a shared purpose and clear responsibilities before working
        together.
      </Heading>
      {!activeOrganizationId ? (
        <Notice>
          Choose or create an organization before requesting a partnership.
        </Notice>
      ) : (
        <>
          <Field label="Filter this page by partnership status">
            <select
              value={state}
              onChange={(event) => {
                setState(event.target.value);
              }}
            >
              <option value="">All statuses</option>
              {[
                "REQUESTED",
                "ACCEPTED",
                "PAUSED",
                "ENDED",
                "DECLINED",
                "WITHDRAWN",
              ].map((value) => (
                <option key={value} value={value}>
                  {readable(value)}
                </option>
              ))}
            </select>
          </Field>
          <ResourceState {...resource} retry={resource.reload} />
          {resource.data && !visible.length && (
            <NoRecords title="No partnerships on this page">
              Try a different status, continue to the next page, or send a
              request to an approved organization.
            </NoRecords>
          )}
          <div className="stack">
            {visible.map((partner) => (
              <article className="panel community-record" key={partner.id}>
                <header>
                  <h2>
                    {partner.recipientOrgId === activeOrganizationId
                      ? "Incoming partnership"
                      : "Outgoing partnership"}
                  </h2>
                  <Status>{readable(partner.state)}</Status>
                </header>
                <p>{partner.purpose}</p>
                <div>
                  <h3>Responsibilities</h3>
                  <p>{partner.responsibilities}</p>
                </div>
                <Link
                  href={`/partners/${encoded(partner.requesterOrgId === activeOrganizationId ? partner.recipientOrgId : partner.requesterOrgId)}`}
                >
                  {partners.find(
                    (org) =>
                      org.id ===
                      (partner.requesterOrgId === activeOrganizationId
                        ? partner.recipientOrgId
                        : partner.requesterOrgId),
                  )?.name ?? "View partner profile"}
                </Link>
                {partner.history.length > 0 && (
                  <details>
                    <summary>Activity history</summary>
                    <ol>
                      {partner.history.map((event, index) => (
                        <li key={`${event.at}-${index}`}>
                          {readable(event.action)} — {dateText(event.at)}
                          {event.reason ? `: ${event.reason}` : ""}
                        </li>
                      ))}
                    </ol>
                  </details>
                )}
                {partner.state === "PAUSED" && partner.resumeRequestedBy && (
                  <Notice>
                    {partner.resumeRequestedBy === activeOrganizationId
                      ? "Your resume request is awaiting the partner’s consent."
                      : "The partner has requested resumption. Review the agreement before consenting."}
                  </Notice>
                )}
                <p className="muted">
                  Status changes are requests. The server verifies your
                  organization authority and both partners’ consent.
                </p>
                <EntityActions
                  title="Request a status change"
                  actions={requestedActions(partner)}
                  allowed={[
                    "ACCEPT",
                    "DECLINE",
                    "WITHDRAW",
                    "PAUSE",
                    "RESUME",
                    "END",
                  ]}
                  path={`/partnerships/${encoded(partner.id)}/actions`}
                  output={partnershipSchema}
                  refresh={resource.reload}
                />
              </article>
            ))}
          </div>
          <Pager
            nextCursor={resource.data?.meta.nextCursor}
            cursor={cursor}
            setCursor={setCursor}
          />
          <ResourceState {...directory} retry={directory.reload} />
          <EntityForm
            key={`${activeOrganizationId}:${selectedPartner}`}
            initial={{ recipientOrgId: selectedPartner }}
            title="Request a partnership"
            path="/partnerships"
            input={requestSchema}
            output={partnershipSchema}
            fields={[
              {
                name: "recipientOrgId",
                label: "Partner organization",
                type: "select",
                required: true,
                options: partners.map((org) => ({
                  value: org.id,
                  label: `${org.name} — ${org.area}`,
                })),
              },
              {
                name: "purpose",
                label: "What will you achieve together?",
                type: "textarea",
                required: true,
              },
              {
                name: "responsibilities",
                label: "Responsibilities for each partner",
                type: "textarea",
                required: true,
                hint: "Describe what your organization offers and what you are asking the partner to do.",
              },
            ]}
            build={(values) => ({
              ...values,
              requesterOrgId: activeOrganizationId,
            })}
            label="Send partnership request"
            disabled={!partners.length}
            onSaved={resource.reload}
          >
            <p className="muted">
              The partnership becomes active only after the other organization
              accepts. This is not a donation or payment.
            </p>
          </EntityForm>
        </>
      )}
    </section>
  );
}

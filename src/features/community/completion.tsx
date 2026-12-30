"use client";

import Link from "next/link";
import { useState } from "react";
import { pageSchema, successSchema } from "@/contracts/common";
import { DonationSchema } from "@/contracts/rescue";
import { MessageSchema } from "@/contracts/coordination";
import { CampaignParticipantSchema, ConversationDecisionSchema, ConversationReportSchema, ReliabilitySchema } from "@/contracts/completion";
import { EntityForm, Pager, ResourceState, dateText, encoded, readable, useResource } from "./shared";

export function Reliability({ organizationId }: { organizationId: string }) {
  const resource = useResource(`/organizations/${encoded(organizationId)}/reliability`, successSchema(ReliabilitySchema));
  const history = resource.data?.data;
  return <section className="panel stack">
    <h2>Recorded fulfillment history</h2>
    <ResourceState {...resource} retry={resource.reload} />
    {history && <>
      <p className="demo-label">Synthetic demonstration history</p>
      <dl className="operation-meta">
        <div><dt>Confirmed handovers</dt><dd>{history.confirmed}</dd></div>
        <div><dt>Failed deliveries</dt><dd>{history.failed}</dd></div>
        <div><dt>Cancelled or expired before pickup</dt><dd>{history.cancelledBeforePickup}</dd></div>
        <div><dt>On-time scheduled pickups</dt><dd>{history.onTimePickups} of {history.scheduledPickups}</dd></div>
      </dl>
      {history.confirmed + history.failed === 0 && <p>No completed delivery history yet. New partners start without a rating.</p>}
      {history.definitions.map((text) => <p className="muted" key={text}>{text}</p>)}
    </>}
  </section>;
}

export function FoodReviewQueue() {
  const [cursor, setCursor] = useState<string>();
  const resource = useResource("/admin/food-reviews", pageSchema(DonationSchema), { cursor });
  return <section className="panel stack"><h2>Food batches awaiting qualified review</h2>
    <ResourceState {...resource} retry={resource.reload} />
    {resource.data?.data.length === 0 && <p>No unexpired batches await review.</p>}
    <ul className="record-list">{resource.data?.data.map((listing) => <li key={listing.id}>
      <Link href={`/donations/${listing.id}`}>{listing.title}</Link>
      <p>{listing.offeredQuantity} {listing.unit} · {listing.area} · Cutoff {dateText(listing.cutoff)}</p>
      <p>Listing reference: <code>{listing.id}</code></p>
    </li>)}</ul>
    <Pager cursor={cursor} nextCursor={resource.data?.meta.nextCursor} setCursor={setCursor} />
  </section>;
}

export function CampaignRoster({ campaignId }: { campaignId: string }) {
  const [cursor, setCursor] = useState<string>();
  const resource = useResource(`/campaigns/${encoded(campaignId)}/participants`, pageSchema(CampaignParticipantSchema), { cursor });
  return <section className="panel stack"><h2>Participating organizations</h2>
    <ResourceState {...resource} retry={resource.reload} />
    <ul className="record-list">{resource.data?.data.map((participant) => <li key={participant.organizationId}>
      <Link href={`/partners/${participant.organizationId}`}>{participant.name}</Link> · {readable(participant.state)}
    </li>)}</ul>
    <Pager cursor={cursor} nextCursor={resource.data?.meta.nextCursor} setCursor={setCursor} />
  </section>;
}

export function ConversationReports() {
  const [cursor, setCursor] = useState<string>();
  const resource = useResource("/admin/conversation-reports", pageSchema(ConversationReportSchema), { cursor });
  return <section className="stack"><h2>Reported conversations</h2>
    <ResourceState {...resource} retry={resource.reload} />
    {resource.data?.data.length === 0 && <p>No reported conversations.</p>}
    {resource.data?.data.map((report) => <article className="panel stack" key={`${report.id}:${report.state}`}>
      <h3>{readable(report.state)} conversation report</h3><p>{report.reason}</p>
      <p>{dateText(report.createdAt)} · <code>{report.conversationId}</code></p>
      <details><summary>Review reported messages</summary><ReportedMessages reportId={report.id} /></details>
      {report.decisionReason && <p>Decision: {report.decisionReason}</p>}
      {report.state !== "CLOSED" && <EntityForm title="Record conversation moderation" path={`/admin/conversation-reports/${encoded(report.id)}/decision`} input={ConversationDecisionSchema} output={ConversationReportSchema}
        fields={[{ name: "action", label: "Conversation report action", type: "select", options: ["MODERATE", "CLOSE"], required: true }, { name: "reason", label: "Conversation decision reason", type: "textarea", required: true }]}
        build={(values) => values} label="Save conversation decision" onSaved={resource.reload} />}
    </article>)}
    <Pager cursor={cursor} nextCursor={resource.data?.meta.nextCursor} setCursor={setCursor} />
  </section>;
}
function ReportedMessages({ reportId }: { reportId: string }) {
  const [cursor, setCursor] = useState<string>();
  const resource = useResource(`/admin/conversation-reports/${encoded(reportId)}/messages`, pageSchema(MessageSchema), { cursor });
  return <div className="stack"><p>Restricted to administrators reviewing this report. Access is audited.</p>
    <ResourceState {...resource} retry={resource.reload} />
    <ol className="record-list">{resource.data?.data.map((message) => <li key={message.id}><p>{message.body}</p><small>{dateText(message.createdAt)} · Sender <code>{message.senderUserId}</code></small></li>)}</ol>
    <Pager cursor={cursor} nextCursor={resource.data?.meta.nextCursor} setCursor={setCursor} />
  </div>;
}

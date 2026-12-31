"use client";

import Link from "next/link";
import { useState } from "react";
import { pageSchema, successSchema } from "@/contracts/common";
import { DonationSchema } from "@/contracts/rescue";
import { Button } from "@/components/ui";
import { PickupPointSchema, coordinationEndpoints } from "@/contracts/coordination";
import { ActivitySchema, AllocationPolicySchema, AllocationPolicyInputSchema } from "@/contracts/completion";
import { MessageSchema } from "@/contracts/coordination";
import { CampaignParticipantSchema, ConversationDecisionSchema, ConversationReportSchema, ReliabilitySchema } from "@/contracts/completion";
import { EntityForm, Pager, ResourceState, dateText, encoded, readable, useResource } from "./shared";

const reliabilityEnvelope = successSchema(ReliabilitySchema);
const donationPage = pageSchema(DonationSchema);
const participantPage = pageSchema(CampaignParticipantSchema);
const reportPage = pageSchema(ConversationReportSchema);
const messagePage = pageSchema(MessageSchema);
const pickupPage = pageSchema(PickupPointSchema);
const policyEnvelope = successSchema(AllocationPolicySchema);
const activityPage = pageSchema(ActivitySchema);

export function Reliability({ organizationId }: { organizationId: string }) {
  const resource = useResource(`/organizations/${encoded(organizationId)}/reliability`, reliabilityEnvelope);
  const history = resource.data?.data;
  return <section className="panel stack">
    <h2>Recorded fulfillment history</h2>
    <ResourceState {...resource} retry={resource.reload} />
    {history && <>
      <dl className="operation-meta">
        <div><dt>Confirmed handovers</dt><dd>{history.confirmed}</dd></div>
        <div><dt>Failed deliveries</dt><dd>{history.failed}</dd></div>
        <div><dt>Cancelled or expired before pickup</dt><dd>{history.cancelledBeforePickup}</dd></div>
        <div><dt>On-time scheduled pickups</dt><dd>{history.onTimePickups} of {history.scheduledPickups}</dd></div>
      </dl>
      {history.confirmed + history.failed === 0 && <p>No completed delivery history yet. New partners start without a rating.</p>}
      {history.definitions.map((text) => <p className="muted" key={text}>{text.replace(/^Synthetic /, "")}</p>)}
    </>}
  </section>;
}

export function FoodReviewQueue() {
  const [cursor, setCursor] = useState<string>();
  const resource = useResource("/admin/food-reviews", donationPage, { cursor });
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
  const resource = useResource(`/campaigns/${encoded(campaignId)}/participants`, participantPage, { cursor });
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
  const resource = useResource("/admin/conversation-reports", reportPage, { cursor });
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
  const resource = useResource(`/admin/conversation-reports/${encoded(reportId)}/messages`, messagePage, { cursor });
  return <div className="stack"><p>Restricted to administrators reviewing this report. Access is audited.</p>
    <ResourceState {...resource} retry={resource.reload} />
    <ol className="record-list">{resource.data?.data.map((message) => <li key={message.id}><p>{message.body}</p><small>{dateText(message.createdAt)} · Sender <code>{message.senderUserId}</code></small></li>)}</ol>
    <Pager cursor={cursor} nextCursor={resource.data?.meta.nextCursor} setCursor={setCursor} />
  </div>;
}

export function PickupProposals({ admin = false }: { admin?: boolean }) {
  const [cursor, setCursor] = useState<string>();
  const resource = useResource(admin ? "/admin/pickup-points" : "/me/pickup-points", pickupPage, { cursor });
  return <section className="stack"><h2>{admin ? "Pickup points awaiting review" : "Your pickup point proposals"}</h2>
    <Button variant="secondary" onClick={resource.reload}>Refresh proposals</Button>
    <ResourceState {...resource} retry={resource.reload} />
    {resource.data?.data.map((point) => <article className="panel stack" key={point.id}>
      <h3>{point.name} · {readable(point.reviewState ?? (point.approved ? "APPROVED" : "PENDING"))}</h3>
      <p>{point.area}</p>
      <details className="field-hint"><summary>Reference ID</summary><code>{point.id}</code></details>
      <p>Hours: {point.openingHours}</p><p>Contact: {point.contactAlias}</p><p>Access: {point.accessibility}</p>
      <p>Resources: {point.allowedCategories.map(readable).join(", ")}</p>
      {admin && <EntityForm title="Decide pickup proposal" path={`/pickup-points/${point.id}/decision`} input={coordinationEndpoints.decidePickupPoint.input} output={PickupPointSchema}
        fields={[{ name: "decision", label: "Queue proposal decision", type: "select", options: ["APPROVE", "REJECT"], required: true }, { name: "reason", label: "Queue review reason", required: true }]}
        build={(values) => ({ approve: values.decision === "APPROVE", reason: values.reason })} label="Save proposal review" onSaved={resource.reload} />}
    </article>)}
    <Pager cursor={cursor} nextCursor={resource.data?.meta.nextCursor} setCursor={setCursor} />
  </section>;
}

export function AllocationPolicy({ editable = false }: { editable?: boolean }) {
  const resource = useResource("/allocation-policy", policyEnvelope);
  const policy = resource.data?.data;
  return <section className="panel stack"><h2>Fair allocation rules</h2>
    <ResourceState {...resource} retry={resource.reload} />
    {policy && <>
      <p>Up to {policy.maxActiveClaims} active requests per person and {policy.maxDailyConfirmations} confirmed handovers in a rolling day. Expired offers do not occupy a pending-request slot.</p>
      <p>{policy.urgencyFirst ? "Urgent needs are ranked first. " : "Urgency does not change rank. "}Ranking then favors fewer confirmed handovers in the past {policy.recentDays} days, a larger unmet share and a shorter estimated distance. Safety and capacity remain mandatory.</p>
      {editable && <EntityForm key={JSON.stringify(policy)} title="Update allocation rules" path="/admin/allocation-policy" method="PATCH" input={AllocationPolicyInputSchema} output={AllocationPolicySchema}
        initial={{ maxActiveClaims: String(policy.maxActiveClaims), maxDailyConfirmations: String(policy.maxDailyConfirmations), recentDays: String(policy.recentDays), urgencyFirst: String(policy.urgencyFirst) }}
        fields={[{ name: "maxActiveClaims", label: "Maximum active claims per person", type: "number", min: 1, max: 100, step: 1, required: true }, { name: "maxDailyConfirmations", label: "Maximum daily confirmations", type: "number", min: 1, max: 1000, step: 1, required: true }, { name: "recentDays", label: "Recent fulfillment period in days", type: "number", min: 1, max: 30, step: 1, required: true }, { name: "urgencyFirst", label: "Rank urgent needs first", type: "checkbox" }, { name: "reason", label: "Allocation policy reason", type: "textarea", required: true }]}
        build={(values) => ({ maxActiveClaims: Number(values.maxActiveClaims), maxDailyConfirmations: Number(values.maxDailyConfirmations), recentDays: Number(values.recentDays), urgencyFirst: values.urgencyFirst === "true", reason: values.reason })} label="Save allocation policy" onSaved={resource.reload} />}
    </>}
  </section>;
}

export function ActivityHistory({ entityType, entityId, admin = false }: { entityType?: "DONATION" | "CLAIM" | "TASK"; entityId?: string; admin?: boolean }) {
  const [opened, setOpened] = useState(false);
  const [cursor, setCursor] = useState<string>();
  const resource = useResource(admin ? "/admin/audit-events" : "/activity", activityPage, admin ? { cursor } : { cursor, entityType, entityId }, opened);
  return <details className="panel stack" onToggle={(event) => setOpened(event.currentTarget.open)}><summary>{admin ? "Restricted audit history" : "Activity history"}</summary>
    {opened && <>
      <p className="muted">Most recent events first. Records describe actions and decisions; they do not certify food safety.</p>
      <ResourceState {...resource} retry={resource.reload} />
      {resource.data?.data.length === 0 && <p>No recorded activity yet.</p>}
      <ol className="record-list">{resource.data?.data.map((event) => <li key={event.id}>
        <strong>{readable(event.event.replaceAll(":", " "))}</strong><p>{dateText(event.createdAt)}</p>
        {event.reason && <p>{event.reason}</p>}
        {admin && event.actorUserId && <p>Actor <code>{event.actorUserId}</code></p>}
      </li>)}</ol>
      <Pager cursor={cursor} nextCursor={resource.data?.meta.nextCursor} setCursor={setCursor} />
    </>}
  </details>;
}

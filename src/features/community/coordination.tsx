"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { z } from "zod";
import { IdSchema, pageSchema } from "@/contracts";
import {
  AvailabilityInputSchema,
  AvailabilitySchema,
  ConversationInputSchema,
  ConversationSchema,
  MessageInputSchema,
  MessageSchema,
  NotificationSchema,
  PickupPointInputSchema,
  PickupPointSchema,
  RecurrenceActionSchema,
  RecurrenceInputSchema,
  RecurrenceResultSchema,
  RecurrenceSchema,
  coordinationEndpoints,
} from "@/contracts/coordination";
import { Button, Field, Notice, Status } from "@/components/ui";
import { ApiRequestError } from "@/lib/client/api";
import { useSession } from "@/lib/client/session";
import {
  EntityForm,
  Heading,
  NoRecords,
  Pager,
  ResourceState,
  categories,
  dateText,
  encoded,
  readable,
  toUtc,
  units,
  useResource,
  type InputDefinition,
} from "./shared";

import { PickupProposals } from "./completion";

const notificationPage = pageSchema(NotificationSchema);
const conversationPage = pageSchema(ConversationSchema);
const messagePage = pageSchema(MessageSchema);
const availabilityPage = pageSchema(AvailabilitySchema);
const pickupPointPage = pageSchema(PickupPointSchema);
const recurrencePage = pageSchema(RecurrenceSchema);

function notificationHref(eventType: string, entityId: string) {
  if (!IdSchema.safeParse(entityId).success) return undefined;
  if (/^(CLAIM_|ALLOCATION_|HANDOVER_|DELIVERY_)/.test(eventType))
    return `/portal/claims/${encoded(entityId)}`;
  if (/^CAMPAIGN_/.test(eventType)) return `/campaigns/${encoded(entityId)}`;
  if (/^PARTNERSHIP_/.test(eventType)) return "/portal/partnerships";
  if (/^(RESERVATION_EXPIRED|PICKUP_REMINDER)$/.test(eventType))
    return `/portal/claims/${encoded(entityId)}`;
  if (eventType === "LISTING_EXPIRED") return `/donations/${encoded(entityId)}`;
  if (eventType === "RECURRENCE_DUE") return "/portal/recurrences";
  if (eventType === "TEAM_INVITED") return "/portal/team";
  if (/^FOOD_/.test(eventType)) return "/portal/tasks";
  return undefined;
}

export function Notifications() {
  const [cursor, setCursor] = useState<string>();
  const resource = useResource("/notifications", notificationPage, { cursor });
  return (
    <section className="stack">
      <Heading
        icon="bell"
        title="Notifications"
        actions={
          <Button variant="secondary" onClick={resource.reload}>
            Refresh inbox
          </Button>
        }
      >
        Updates for your claims, partnerships and handovers. Reading a safety
        notice does not resolve the incident.
      </Heading>
      <ResourceState {...resource} retry={resource.reload} />
      {resource.data && !resource.data.data.length && (
        <NoRecords title="You are up to date">
          New updates will appear here when your activity changes.
        </NoRecords>
      )}
      <ul className="record-list">
        {resource.data?.data.map((item) => {
          const href = notificationHref(item.eventType, item.entityId);
          return (
            <li
              key={item.id}
              className={`panel community-record notification-record ${!item.readAt ? "notification-unread" : ""} ${item.critical ? "community-recall" : ""}`}
            >
              <header>
                <h2>{readable(item.eventType)}</h2>
                <Status>{item.readAt ? "Read" : "Unread"}</Status>
              </header>
              {item.critical && (
                <strong>
                  Safety action required — do not collect or distribute affected
                  resources until you have checked the current authorized
                  instructions.
                </strong>
              )}
              {item.resolvedAt && (
                <p>
                  Resolution recorded {dateText(item.resolvedAt)}. This does not
                  automatically make affected stock available again.
                </p>
              )}
              <p className="muted">{dateText(item.createdAt)}</p>
              {href && (
                <div className="actions">
                  <Link href={href}>View related activity</Link>
                </div>
              )}
              <details className="field-hint">
                <summary>Reference ID</summary>
                <code>{item.entityId}</code>
              </details>
              {!item.readAt && (
                <EntityForm
                  title="Acknowledge this notification"
                  path={`/notifications/${encoded(item.id)}/read`}
                  input={coordinationEndpoints.readNotification.input}
                  output={NotificationSchema}
                  fields={[]}
                  build={() => ({})}
                  label="Mark as read"
                  onSaved={resource.reload}
                >
                  {item.critical && (
                    <p>
                      Marking as read acknowledges this notice. It does not
                      resolve the safety incident.
                    </p>
                  )}
                </EntityForm>
              )}
            </li>
          );
        })}
      </ul>
      <Pager
        cursor={cursor}
        nextCursor={resource.data?.meta.nextCursor}
        setCursor={setCursor}
      />
    </section>
  );
}

export function Messages() {
  const { session } = useSession();
  const [selectedId, setSelectedId] = useState("");
  const [created, setCreated] = useState<z.output<
    typeof ConversationSchema
  > | null>(null);
  const [cursor, setCursor] = useState<string>();
  const [messageCursor, setMessageCursor] = useState<string>();
  const conversations = useResource("/conversations", conversationPage, {
    cursor,
  });
  const selected =
    conversations.data?.data.find((item) => item.id === selectedId) ??
    (created?.id === selectedId ? created : undefined);
  const messages = useResource(
    `/conversations/${encoded(selectedId || "unselected")}/messages`,
    messagePage,
    { cursor: messageCursor },
    !!selected,
  );
  useEffect(() => {
    if (!selected) return;
    const timer = window.setInterval(messages.reload, 15000);
    return () => window.clearInterval(timer);
  }, [selected, messages.reload]);
  return (
    <section className="stack">
      <Heading
        icon="message"
        title="Messages"
        actions={
          <Button
            variant="secondary"
            onClick={() => {
              conversations.reload();
              messages.reload();
            }}
          >
            Refresh messages
          </Button>
        }
      >
        Private conversations with the participants in an existing claim,
        partnership, campaign or task.
      </Heading>
      <Notice>
        Share only what this activity needs; do not
        post identity documents or private home addresses.
      </Notice>
      <ResourceState {...conversations} retry={conversations.reload} />
      {conversations.data && !conversations.data.data.length && (
        <NoRecords title="No conversations yet">
          Open a conversation for an activity you already participate in.
        </NoRecords>
      )}
      {conversations.data && conversations.data.data.length > 0 && (
        <Field label="Conversation">
          <select
            value={selectedId}
            onChange={(event) => {
              setSelectedId(event.target.value);
              setCreated(null);
              setMessageCursor(undefined);
            }}
          >
            <option value="">Choose a conversation</option>
            {conversations.data.data.map((item) => (
              <option key={item.id} value={item.id}>
                {readable(item.contextType)} {item.contextId.slice(0, 8)} (
                {item.unreadCount} unread)
              </option>
            ))}
          </select>
        </Field>
      )}
      <Pager
        cursor={cursor}
        nextCursor={conversations.data?.meta.nextCursor}
        setCursor={setCursor}
      />
      {selected && (
        <article className="panel stack conversation-panel">
          <h2>{readable(selected.contextType)} conversation</h2>
          <details className="field-hint">
            <summary>Reference ID</summary>
            <code>{selected.contextId}</code>
          </details>
          <ResourceState {...messages} retry={messages.reload} />
          {messages.data && !messages.data.data.length && (
            <p>No messages yet.</p>
          )}
          <ol
            className="community-thread"
            role="log"
            aria-live="polite"
            aria-label="Conversation messages"
          >
            {messages.data?.data.map((message) => (
              <li
                key={message.id}
                className={
                  message.senderUserId === session?.userId ? "own" : ""
                }
              >
                <strong>
                  {message.senderUserId === session?.userId
                    ? "You"
                    : "Participant"}
                </strong>
                <p>{message.body}</p>
                <time dateTime={message.createdAt}>
                  {dateText(message.createdAt)}
                </time>
              </li>
            ))}
          </ol>
          <Pager
            cursor={messageCursor}
            nextCursor={messages.data?.meta.nextCursor}
            setCursor={setMessageCursor}
          />
          {!messages.error && (
            <EntityForm
              key={`${selected.id}:${session?.userId}`}
              title="Write a message"
              path={`/conversations/${encoded(selected.id)}/messages`}
              input={MessageInputSchema}
              output={MessageSchema}
              fields={[
                {
                  name: "body",
                  label: "Message",
                  type: "textarea",
                  required: true,
                },
              ]}
              build={(values) => ({ body: values.body })}
              label="Send message"
              resetOnSaved
              onSaved={() => {
                messages.reload();
                conversations.reload();
              }}
            />
          )}
          <EntityForm
            title="Conversation preferences"
            path={`/conversations/${encoded(selected.id)}/actions`}
            input={coordinationEndpoints.conversationAction.input}
            output={ConversationSchema}
            fields={[
              {
                name: "action",
                label: "Conversation preference",
                type: "select",
                options: ["MUTE", "BLOCK", "UNMUTE", "UNBLOCK"],
                required: true,
              },
            ]}
            build={(values) => ({ action: values.action })}
            label="Update conversation preference"
            onSaved={() => {
              conversations.reload();
              messages.reload();
            }}
          >
            <p>
              Changes require server authorization. Muting or blocking does not
              resolve an incident or disable critical safety notices.
            </p>
          </EntityForm>
          <details>
            <summary>Report a concern</summary>
            <EntityForm
              title="Report this conversation"
              path={`/conversations/${encoded(selected.id)}/report`}
              input={coordinationEndpoints.reportConversation.input}
              output={
                coordinationEndpoints.reportConversation.output.shape.data
              }
              fields={[
                {
                  name: "reason",
                  label: "What happened?",
                  type: "textarea",
                  required: true,
                },
              ]}
              build={(values) => ({ reason: values.reason })}
              label="Send report"
            />
          </details>
        </article>
      )}
      <EntityForm
        title="Open an activity conversation"
        path="/conversations"
        input={ConversationInputSchema}
        output={ConversationSchema}
        fields={[
          {
            name: "contextType",
            label: "Activity type",
            type: "select",
            required: true,
            options: ["CLAIM", "PARTNERSHIP", "CAMPAIGN", "TASK"],
          },
          {
            name: "contextId",
            label: "Activity ID",
            required: true,
            hint: "The server verifies your participation and chooses the permitted recipients.",
          },
        ]}
        build={(values) => ({
          contextType: values.contextType,
          contextId: values.contextId,
        })}
        label="Open conversation"
        onSaved={(conversation) => {
          setCreated(conversation);
          conversations.reload();
          setSelectedId(conversation.id);
          setMessageCursor(undefined);
        }}
      />
    </section>
  );
}

const availabilityFields: InputDefinition[] = [
  {
    name: "start",
    label: "Start time",
    type: "datetime-local",
    required: true,
  },
  { name: "end", label: "End time", type: "datetime-local", required: true },
  { name: "area", label: "Service area", required: true },
  {
    name: "category",
    label: "Resource category",
    type: "select",
    options: categories,
    required: true,
  },
  {
    name: "quantity",
    label: "Carrying quantity",
    type: "number",
    min: 0.001,
    max: 1000000,
    step: 0.001,
    required: true,
  },
  {
    name: "unit",
    label: "Capacity unit",
    type: "select",
    options: units,
    required: true,
  },
];
function availabilityBody(values: Record<string, string>) {
  const body = {
    start: toUtc(values.start),
    end: toUtc(values.end),
    area: values.area,
    category: values.category,
    unit: values.unit,
    quantity: Number(values.quantity),
  };
  if (Date.parse(body.end) <= Date.now())
    throw new ApiRequestError(
      "Choose an availability end in the future.",
      "VALIDATION_ERROR",
      { end: ["Choose a future end."] },
    );
  if (!["KG", "L"].includes(body.unit) && !Number.isInteger(body.quantity))
    throw new ApiRequestError(
      "Counted units require a whole number.",
      "VALIDATION_ERROR",
      { quantity: ["Use a whole number for counted units."] },
    );
  return body;
}
export function Availability() {
  const { session } = useSession();
  const [cursor, setCursor] = useState<string>();
  const resource = useResource("/availability", availabilityPage, { cursor });
  const volunteer = session?.roles.includes("VOLUNTEER") ?? false;
  return (
    <section className="stack">
      <Heading icon="calendar" title="Volunteer availability">
        Share the time, area and carrying quantity you can offer. Server checks
        still enforce scheduling conflicts and food-handling qualifications.
      </Heading>
      <ResourceState {...resource} retry={resource.reload} />
      {resource.data && !resource.data.data.length && (
        <NoRecords title="No availability slots">
          Add a slot before accepting work that needs scheduled volunteer
          capacity.
        </NoRecords>
      )}
      <ul className="record-list">
        {resource.data?.data.map((slot) => (
          <li key={slot.id} className="panel stack">
            <h2>{slot.area}</h2>
            <p>
              {dateText(slot.start)} – {dateText(slot.end)}
            </p>
            <p>
              Capacity: {slot.quantity} {slot.unit} {readable(slot.category)}
            </p>
            {volunteer && (
              <>
                <EntityForm
                  title="Update this slot"
                  path={`/availability/${encoded(slot.id)}`}
                  method="PATCH"
                  input={AvailabilityInputSchema}
                  output={AvailabilitySchema}
                  initial={{
                    area: slot.area,
                    quantity: String(slot.quantity),
                    unit: slot.unit,
                    category: slot.category,
                  }}
                  fields={availabilityFields}
                  build={availabilityBody}
                  label="Update slot"
                  onSaved={resource.reload}
                />
                <EntityForm
                  title="Remove availability"
                  path={`/availability/${encoded(slot.id)}`}
                  method="DELETE"
                  input={coordinationEndpoints.deleteAvailability.input}
                  output={
                    coordinationEndpoints.deleteAvailability.output.shape.data
                  }
                  fields={[]}
                  build={() => ({})}
                  label="Remove this slot"
                  onSaved={resource.reload}
                >
                  <p>Active assignments may prevent removal.</p>
                </EntityForm>
              </>
            )}
          </li>
        ))}
      </ul>
      <Pager
        cursor={cursor}
        nextCursor={resource.data?.meta.nextCursor}
        setCursor={setCursor}
      />
      <EntityForm
        title="Add an availability slot"
        path="/availability"
        input={AvailabilityInputSchema}
        output={AvailabilitySchema}
        fields={availabilityFields}
        build={availabilityBody}
        label="Add availability"
        onSaved={resource.reload}
        disabled={!volunteer}
      >
        {!volunteer && (
          <Notice>
            An approved volunteer role is required to publish availability.
          </Notice>
        )}
      </EntityForm>
    </section>
  );
}

export function PickupPoints() {
  const { activeOrganizationId, session } = useSession();
  const [cursor, setCursor] = useState<string>();
  const [proposed, setProposed] = useState<z.output<
    typeof PickupPointSchema
  > | null>(null);
  const [reviewEntry, setReviewEntry] = useState("");
  const [reviewId, setReviewId] = useState("");
  const [reviewError, setReviewError] = useState("");
  const resource = useResource("/pickup-points", pickupPointPage, { cursor });
  return (
    <section className="stack">
      <Heading icon="need" title="Public pickup points">
        Use approved public or partner-managed locations. Never propose a
        private home or beneficiary address.
      </Heading>
      <ResourceState {...resource} retry={resource.reload} />
      {resource.data && !resource.data.data.length && (
        <NoRecords title="No pickup points available">
          An authorized organization can propose a location for review.
        </NoRecords>
      )}
      <ul className="record-list">
        {resource.data?.data.map((point) => (
          <li key={point.id} className="panel stack">
            <div className="actions">
              <h2>{point.name}</h2>
              <Status>
                {point.approved ? "Approved" : "Awaiting approval"}
              </Status>
            </div>
            <p>{point.area}</p>
            <p>Hours: {point.openingHours}</p>
            <p>Contact: {point.contactAlias}</p>
            <p>Accessibility: {point.accessibility}</p>
            <p>
              Allowed resources:{" "}
              {point.allowedCategories.map(readable).join(", ")}
            </p>
            <p>
              {point.foodAllowed
                ? "Food handling permitted subject to batch and task checks."
                : "Non-food resources only."}
            </p>
            {point.approved && (
              <a
                href={`https://www.openstreetmap.org/?mlat=${point.latitude}&mlon=${point.longitude}#map=16/${point.latitude}/${point.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                View approved public point on OpenStreetMap
              </a>
            )}
            {session?.roles.includes("ADMIN") && (
              <EntityForm
                title="Review pickup point"
                path={`/pickup-points/${encoded(point.id)}/decision`}
                input={coordinationEndpoints.decidePickupPoint.input}
                output={PickupPointSchema}
                fields={[
                  {
                    name: "decision",
                    label: "Pickup point decision",
                    type: "select",
                    required: true,
                    options: [
                      { value: "APPROVE", label: "Approve" },
                      { value: "REJECT", label: "Reject or revoke approval" },
                    ],
                  },
                  {
                    name: "reason",
                    label: "Review reason",
                    type: "textarea",
                    required: true,
                  },
                ]}
                build={(values) => ({
                  approve: values.decision === "APPROVE",
                  reason: values.reason,
                })}
                label="Record point decision"
                onSaved={resource.reload}
              />
            )}
          </li>
        ))}
      </ul>
      <Pager
        cursor={cursor}
        nextCursor={resource.data?.meta.nextCursor}
        setCursor={setCursor}
      />
      {session && <PickupProposals />}
      {session?.roles.includes("ADMIN") && <PickupProposals admin />}
      {session?.roles.includes("ADMIN") && (
        <section className="stack">
          <h2>Review a proposal by reference</h2>
          <p>
            Pending proposals are not shown in the public approved-point list.
            Use the reference returned to the proposer.
          </p>
          <form
            className="inline-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (!IdSchema.safeParse(reviewEntry).success) {
                setReviewError(
                  "Enter a valid pickup-point proposal reference.",
                );
                return;
              }
              setReviewError("");
              setReviewId(reviewEntry);
            }}
          >
            <Field label="Pickup-point proposal reference">
              <input
                value={reviewEntry}
                required
                onChange={(event) => setReviewEntry(event.target.value)}
              />
            </Field>
            <Button type="submit" variant="secondary">
              Choose proposal for review
            </Button>
          </form>
          {reviewError && <Notice tone="error">{reviewError}</Notice>}
          {reviewId && (
            <EntityForm
              title="Review referenced public point"
              path={`/pickup-points/${encoded(reviewId)}/decision`}
              input={coordinationEndpoints.decidePickupPoint.input}
              output={PickupPointSchema}
              fields={[
                {
                  name: "decision",
                  label: "Proposal decision",
                  type: "select",
                  required: true,
                  options: [
                    { value: "APPROVE", label: "Approve" },
                    { value: "REJECT", label: "Reject" },
                  ],
                },
                {
                  name: "reason",
                  label: "Proposal review reason",
                  type: "textarea",
                  required: true,
                },
              ]}
              build={(values) => ({
                approve: values.decision === "APPROVE",
                reason: values.reason,
              })}
              label="Record proposal decision"
              onSaved={(point) => {
                setProposed(point);
                resource.reload();
              }}
            >
              <p>
                Verify the public place and handling arrangements before
                approval. Food points require trained review authority.
              </p>
            </EntityForm>
          )}
        </section>
      )}
      {proposed && (
        <Notice>
          Point reference: <code>{proposed.id}</code>.{" "}
          {proposed.approved
            ? "Approved by the server."
            : "Not approved for handover."}
        </Notice>
      )}
      <EntityForm
        title="Propose a public pickup point"
        initial={{ categoryPolicy: "ALL_ELIGIBLE" }}
        path="/pickup-points"
        input={PickupPointInputSchema}
        output={PickupPointSchema}
        fields={[
          {
            name: "openingHours",
            label: "Public opening hours",
            required: true,
          },
          {
            name: "contactAlias",
            label: "Public contact alias",
            required: true,
          },
          {
            name: "accessibility",
            label: "Accessibility arrangements",
            type: "textarea",
            required: true,
          },
          {
            name: "categoryPolicy",
            label: "Permitted resource categories",
            type: "select",
            options: [
              { value: "ALL_ELIGIBLE", label: "All eligible categories" },
              ...categories.map((category) => ({
                value: category,
                label: readable(category),
              })),
            ],
            required: true,
          },
          { name: "name", label: "Public location name", required: true },
          { name: "area", label: "Area", required: true },
          {
            name: "latitude",
            label: "Public point latitude",
            type: "number",
            min: -90,
            max: 90,
            step: 0.000001,
            required: true,
          },
          {
            name: "longitude",
            label: "Public point longitude",
            type: "number",
            min: -180,
            max: 180,
            step: 0.000001,
            required: true,
          },
          {
            name: "foodAllowed",
            label: "Request permission for food handling",
            type: "checkbox",
          },
          {
            name: "publicManaged",
            label:
              "This is an authorized public or partner-managed place, not a private home.",
            type: "checkbox",
            required: true,
          },
        ]}
        build={(values) => ({
          openingHours: values.openingHours,
          contactAlias: values.contactAlias,
          accessibility: values.accessibility,
          allowedCategories: (values.categoryPolicy === "ALL_ELIGIBLE"
            ? [...categories]
            : [values.categoryPolicy]
          ).filter(
            (category) =>
              values.foodAllowed === "true" ||
              !["PACKAGED_FOOD", "PRODUCE", "PREPARED_FOOD"].includes(category),
          ),
          name: values.name,
          area: values.area,
          latitude: Number(values.latitude),
          longitude: Number(values.longitude),
          foodAllowed: values.foodAllowed === "true",
          publicManaged: values.publicManaged === "true",
        })}
        label="Submit for review"
        onSaved={(point) => {
          setProposed(point);
          resource.reload();
        }}
        disabled={!activeOrganizationId}
      >
        <p>
          Review is required before handover. Food eligibility still requires
          approved operational arrangements.
        </p>
      </EntityForm>
    </section>
  );
}

function recurrenceBody(
  values: Record<string, string>,
  organizationId: string,
) {
  const food = values.resourceKind === "FOOD";
  const foodCategory = ["PACKAGED_FOOD", "PRODUCE", "PREPARED_FOOD"].includes(
    values.category,
  );
  if (food !== foodCategory)
    throw new ApiRequestError(
      "Choose a category that matches the resource type.",
      "VALIDATION_ERROR",
      { category: ["Category must match food or item."] },
    );
  if (!food && !values.condition)
    throw new ApiRequestError(
      "Choose an item condition for the reusable template.",
      "VALIDATION_ERROR",
      { condition: ["Choose a condition."] },
    );
  if (Date.parse(toUtc(values.nextDue)) <= Date.now())
    throw new ApiRequestError(
      "Choose a next due time in the future.",
      "VALIDATION_ERROR",
      { nextDue: ["Choose a future time."] },
    );
  return {
    kind: values.kind,
    organizationId: organizationId || undefined,
    partnershipId:
      values.kind === "PARTNERSHIP"
        ? values.partnershipId || undefined
        : undefined,
    frequency: values.frequency,
    nextDue: toUtc(values.nextDue),
    template: {
      kind: values.resourceKind,
      title: values.title,
      description: values.description,
      category: values.category,
      unit: values.unit,
      ...(!food && { condition: values.condition }),
    },
  };
}
export function Recurrences() {
  const { activeOrganizationId } = useSession();
  const [cursor, setCursor] = useState<string>();
  const resource = useResource("/recurrences", recurrencePage, { cursor });
  return (
    <section className="stack">
      <Heading icon="clock" title="Recurring commitments">
        Plan repeated cooperation. Each donation occurrence needs fresh
        quantity, timestamps and safety review.
      </Heading>
      <Notice>
        Schedules never publish or approve a food batch automatically.
        Partnership changes require both organizations’ consent and server
        authorization.
      </Notice>
      <ResourceState {...resource} retry={resource.reload} />
      {resource.data && !resource.data.data.length && (
        <NoRecords title="No recurring commitments">
          Save a reusable resource description and agree on a schedule.
        </NoRecords>
      )}
      <ul className="record-list">
        {resource.data?.data.map((item) => (
          <li className="panel stack" key={item.id}>
            <div className="actions">
              <h2>{item.template.title}</h2>
              <Status>{readable(item.state)}</Status>
            </div>
            <p>
              {readable(item.kind)} · {readable(item.frequency)}
            </p>
            <p>Next due: {dateText(item.nextDue)}</p>
            {item.overduePeriods > 0 && (
              <Notice>
                {item.overduePeriods} complete calendar periods have elapsed
                since the due time. Review this schedule with your partner; this
                is not a failed-delivery score.
              </Notice>
            )}
            {item.history.length > 0 && (
              <details>
                <summary>Recent schedule history</summary>
                <ol>
                  {item.history.map((event, index) => (
                    <li key={`${event.at}:${index}`}>
                      {readable(event.event)} · {dateText(event.at)}
                      {event.reason ? `: ${event.reason}` : ""}
                    </li>
                  ))}
                </ol>
              </details>
            )}
            <p>{item.template.description}</p>
            <p className="muted">
              {readable(item.template.category)} · {item.template.unit}.
              Quantity, food history, pickup windows and safety checks are
              entered again for each occurrence.
            </p>
            {item.eligibleActions.includes("CREATE_DRAFT") && (
              <Link
                className="button secondary"
                href={`/portal/donations/new?recurrenceId=${encoded(item.id)}`}
              >
                Prepare a fresh donation occurrence
              </Link>
            )}
            {item.state !== "ENDED" && (
              <EntityForm
                title="Manage recurring commitment"
                path={`/recurrences/${encoded(item.id)}/actions`}
                input={RecurrenceActionSchema}
                output={RecurrenceResultSchema}
                fields={[
                  {
                    name: "action",
                    label: "Recurring commitment action",
                    type: "select",
                    required: true,
                    options: item.eligibleActions.filter((action) =>
                      ["PAUSE", "END", "RESUME"].includes(action),
                    ),
                  },
                  {
                    name: "reason",
                    label: "Schedule change reason",
                    type: "textarea",
                    required: true,
                  },
                ]}
                build={(values) => ({
                  action: values.action,
                  reason: values.reason,
                })}
                label="Request schedule change"
                onSaved={resource.reload}
              >
                {item.kind === "PARTNERSHIP" && (
                  <p>
                    Resume first proposes a paused schedule. For a proposed
                    schedule, an authorized member of the other organization
                    must consent. The proposer cannot approve their own request.
                  </p>
                )}
              </EntityForm>
            )}
          </li>
        ))}
      </ul>
      <Pager
        cursor={cursor}
        nextCursor={resource.data?.meta.nextCursor}
        setCursor={setCursor}
      />
      <EntityForm
        title="Plan a recurring commitment"
        path="/recurrences"
        input={RecurrenceInputSchema}
        output={RecurrenceSchema}
        fields={[
          {
            name: "kind",
            label: "Commitment type",
            type: "select",
            options: ["DONATION", "PARTNERSHIP"],
            required: true,
          },
          {
            name: "partnershipId",
            label: "Accepted partnership ID",
            hint: "Required only for a partnership schedule. Both organizations must consent.",
          },
          {
            name: "frequency",
            label: "Frequency",
            type: "select",
            options: ["DAILY", "WEEKLY"],
            required: true,
          },
          {
            name: "nextDue",
            label: "Next due",
            type: "datetime-local",
            required: true,
          },
          {
            name: "resourceKind",
            label: "Template resource type",
            type: "select",
            options: ["FOOD", "ITEM"],
            required: true,
          },
          { name: "title", label: "Reusable title", required: true },
          {
            name: "description",
            label: "Reusable description",
            type: "textarea",
            required: true,
          },
          {
            name: "category",
            label: "Template category",
            type: "select",
            options: categories,
            required: true,
          },
          {
            name: "unit",
            label: "Template unit",
            type: "select",
            options: units,
            required: true,
          },
          {
            name: "condition",
            label: "Reusable item condition",
            type: "select",
            options: ["NEW", "GOOD", "FAIR"],
            hint: "Required for an item; not used for food.",
          },
        ]}
        build={(values) => recurrenceBody(values, activeOrganizationId)}
        label="Request recurring schedule"
        onSaved={resource.reload}
      />
    </section>
  );
}

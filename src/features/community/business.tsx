"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { IdSchema, successSchema } from "@/contracts";
import {
  AiListingInputSchema,
  ListingTemplateInputSchema,
  SponsorOfferInputSchema,
  WasteInputSchema,
  enhancementEndpoints,
} from "@/contracts/enhancements";
import { Button, Field, Notice, Status } from "@/components/ui";
import {
  aiDraftSchema,
  communityPages,
  communityWrite,
  memberSchema,
  receiptSchema,
  sponsorSchema,
  templateSchema,
  wasteAnalyticsSchema,
  wasteRecordSchema,
} from "@/lib/client/community-api";
import { useSession } from "@/lib/client/session";
import { api, fetchImpactCsv } from "@/lib/client/api";
import {
  EntityActions,
  EntityForm,
  Heading,
  NoRecords,
  Pager,
  ResourceState,
  categories,
  dateText,
  encoded,
  endOfUtcDate,
  readable,
  serviceError,
  toUtc,
  units,
  useResource,
} from "./shared";
import { ImpactPage } from "./impact";

const analyticsEnvelope = successSchema(wasteAnalyticsSchema);
const wasteInput = WasteInputSchema;
const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
const defaultPeriod = () => ({
  from: `${today().slice(0, 4)}-01-01`,
  to: today(),
});

export function Analytics() {
  const { activeOrganizationId, session } = useSession();
  const [start, setStart] = useState(defaultPeriod().from);
  const [end, setEnd] = useState(defaultPeriod().to);
  const [period, setPeriod] = useState(defaultPeriod);
  const [cursor, setCursor] = useState<string>();
  const records = useResource(
    `/organizations/${encoded(activeOrganizationId || "unselected")}/waste-records`,
    communityPages.waste,
    { ...period, cursor },
    !!activeOrganizationId,
  );
  const analytics = useResource(
    `/organizations/${encoded(activeOrganizationId || "unselected")}/waste-analytics`,
    analyticsEnvelope,
    period,
    !!activeOrganizationId,
  );
  const business = session?.roles.includes("FOOD_BUSINESS") ?? false;
  return (
    <section className="stack">
      <Heading icon="chart" title="Analytics and impact">
        Review confirmed outcomes and dated records, with explicit units and
        calculation basis.
      </Heading>
      <ImpactPage personal embedded />
      <Heading level={2} title="Waste records and trends">
        Compare dated quantities in the same category and unit. Measured and
        declared records stay clearly identified.
      </Heading>
      {!activeOrganizationId ? (
        <Notice>
          Select an organization to see its private records and authorized
          report exports.
        </Notice>
      ) : (
        <>
          <form
            className="inline-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (start && end && start > end) return;
              setPeriod({ from: start, to: end });
              setCursor(undefined);
            }}
          >
            <Field label="Records from">
              <input
                type="date"
                required
                max={end || undefined}
                value={start}
                onChange={(event) => setStart(event.target.value)}
              />
            </Field>
            <Field label="Records to">
              <input
                type="date"
                required
                min={start || undefined}
                value={end}
                onChange={(event) => setEnd(event.target.value)}
              />
            </Field>
            <Button type="submit" variant="secondary">
              Filter records
            </Button>
          </form>
          <ResourceState {...analytics} retry={analytics.reload} />
          {analytics.data && (
            <article className="panel stack">
              <h2>
                {analytics.data.data.from} – {analytics.data.data.to}
              </h2>
              <WasteTable
                rows={analytics.data.data.weeks.map((week) => ({
                  ...week,
                  date: week.week,
                }))}
              />
              {analytics.data.data.definitions.map((definition) => (
                <p className="muted" key={definition}>
                  {definition}
                </p>
              ))}
            </article>
          )}
          <ResourceState {...records} retry={records.reload} />
          {records.data && (
            <article className="panel stack">
              <h2>Dated records</h2>
              {records.data.data.length ? (
                <WasteTable rows={records.data.data} />
              ) : (
                <p>No waste records in this period.</p>
              )}
            </article>
          )}
          <Pager
            cursor={cursor}
            nextCursor={records.data?.meta.nextCursor}
            setCursor={setCursor}
          />
          <ImpactCsvExport
            key={`${activeOrganizationId}:${period.from}:${period.to}`}
            organizationId={activeOrganizationId}
            from={period.from ? `${period.from}T00:00:00.000Z` : undefined}
            to={period.to ? endOfUtcDate(period.to) : undefined}
          />
          <EntityForm
            key={activeOrganizationId}
            title="Record production and surplus"
            path={`/organizations/${encoded(activeOrganizationId)}/waste-records`}
            input={wasteInput}
            output={wasteRecordSchema}
            fields={[
              {
                name: "date",
                label: "Record date",
                type: "date",
                required: true,
              },
              {
                name: "category",
                label: "Resource category",
                type: "select",
                options: categories.filter((category) =>
                  ["PACKAGED_FOOD", "PRODUCE", "PREPARED_FOOD"].includes(
                    category,
                  ),
                ),
                required: true,
              },
              {
                name: "unit",
                label: "Unit",
                type: "select",
                options: units,
                required: true,
              },
              {
                name: "basis",
                label: "Measurement basis",
                type: "select",
                options: ["MEASURED", "DECLARED"],
                required: true,
              },
              ...["produced", "surplus", "rescued", "discarded"].map(
                (name) => ({
                  name,
                  label: `${readable(name)} quantity`,
                  type: "number" as const,
                  min: 0,
                  step: 0.001,
                  required: true,
                }),
              ),
            ]}
            build={(values) => ({
              date: values.date,
              category: values.category,
              unit: values.unit,
              basis: values.basis,
              produced: Number(values.produced),
              surplus: Number(values.surplus),
              rescued: Number(values.rescued),
              discarded: Number(values.discarded),
            })}
            label="Save waste record"
            disabled={!business}
            onSaved={() => {
              records.reload();
              analytics.reload();
            }}
          >
            {!business && (
              <Notice>
                An approved food-business role is required to add waste records.
              </Notice>
            )}
            <p className="muted">
              This record does not create a handover or increase verified
              impact. Enter measured values or label them declared.
            </p>
          </EntityForm>
        </>
      )}
    </section>
  );
}
function ImpactCsvExport({
  organizationId,
  from,
  to,
}: {
  organizationId: string;
  from?: string;
  to?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  async function download() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const file = await fetchImpactCsv({ organizationId, from, to });
      if (!alive.current) return;
      const objectUrl = URL.createObjectURL(file);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = "orpon-confirmed-impact.csv";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (failure) {
      if (alive.current) setError(serviceError(failure));
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  return (
    <div className="panel stack">
      <h2>Authorized impact export</h2>
      <p>
        Download the server’s CSV report for the selected organization and
        period. Pledges stay separate from confirmed outcomes.
      </p>
      {error && <Notice tone="error">{error}</Notice>}
      <div>
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => void download()}
        >
          {busy ? "Preparing export…" : "Download CSV export"}
        </Button>
      </div>
      <p className="muted">
        The server verifies access. A download starts only after a successful
        CSV response.
      </p>
    </div>
  );
}
function WasteTable({
  rows,
}: {
  rows: {
    date: string;
    category: string;
    unit: string;
    produced: number;
    surplus: number;
    rescued: number;
    discarded: number;
    basis: string;
  }[];
}) {
  return (
    <div className="community-table">
      <table>
        <caption>
          Quantities by date, category, unit and measurement basis
        </caption>
        <thead>
          <tr>
            {[
              "Date",
              "Resource",
              "Unit",
              "Produced",
              "Surplus",
              "Rescued",
              "Discarded",
              "Basis",
            ].map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={`${row.date}-${row.category}-${row.unit}-${index}`}>
              <th scope="row">{row.date}</th>
              <td>{readable(row.category)}</td>
              <td>{row.unit}</td>
              <td>{row.produced}</td>
              <td>{row.surplus}</td>
              <td>{row.rescued}</td>
              <td>{row.discarded}</td>
              <td>{readable(row.basis)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const sponsorTypes = [
  "TRANSPORT",
  "PACKAGING",
  "EQUIPMENT",
  "STORAGE",
  "VENUE",
] as const;
const sponsorInput = SponsorOfferInputSchema;
export function Sponsor() {
  const { session, activeOrganizationId } = useSession();
  const [cursor, setCursor] = useState<string>();
  const resource = useResource("/sponsor-offers", communityPages.sponsors, {
    cursor,
  });
  const [orgList, setOrgList] = useState<
    Array<{ id: string; name: string; area: string }>
  >([]);
  useEffect(() => {
    let alive = true;
    void api
      .listOrganizations({ limit: 50 })
      .then((result) => {
        if (alive) setOrgList(result.data);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const campaigns = useResource("/campaigns", communityPages.campaigns, {
    limit: 50,
  });
  const orgNames = new Map(
    orgList.map((org) => [org.id, `${org.name} — ${org.area}`]),
  );
  const orgOptions = orgList.map((org) => ({
    value: org.id,
    label: `${org.name} — ${org.area}`,
  }));
  const campaignOptions = (campaigns.data?.data ?? []).filter(campaign => campaign.status === "ACTIVE").map((campaign) => ({
    value: campaign.id,
    label: campaign.title,
  }));
  const sponsor =
    !!activeOrganizationId && !!session?.roles.includes("SPONSOR");
  return (
    <section className="stack">
      <Heading icon="items" title="In-kind support">
        Offer transport, storage, packaging, equipment or venues. Orpon does not
        collect money or process payments.
      </Heading>
      <ResourceState {...resource} retry={resource.reload} />
      {resource.data && !resource.data.data.length && (
        <NoRecords title="No in-kind offers found">
          A verified sponsor organization can offer practical capacity to
          partner campaigns.
        </NoRecords>
      )}
      <ul className="record-list">
        {resource.data?.data.map((offer) => (
          <li className="panel" key={offer.id}>
            <div className="actions">
              <h2>{readable(offer.category)}</h2>
              <Status>{readable(offer.state)}</Status>
            </div>
            <p className="muted">
              Offer reference: <code>{offer.id}</code>
            </p>
            <p>
              Recipient organization:{" "}
              {orgNames.get(offer.targetOrganizationId) ?? (
                <code>{offer.targetOrganizationId}</code>
              )}
            </p>
            <p>
              {offer.quantity} {offer.unit}
            </p>
            <p className="muted">
              {dateText(offer.availableFrom)} – {dateText(offer.availableUntil)}
            </p>
            <EntityActions
              actions={[
                ...(session?.memberships.some(
                  (m) =>
                    m.organizationId === offer.targetOrganizationId &&
                    m.state === "ACTIVE",
                ) && offer.state === "OFFERED"
                  ? ["ACCEPT"]
                  : []),
                ...(session?.memberships.some(
                  (m) =>
                    m.organizationId === offer.organizationId &&
                    m.state === "ACTIVE",
                ) && offer.state === "ACCEPTED"
                  ? ["REPORT_FULFILMENT"]
                  : []),
                ...(session?.memberships.some(
                  (m) =>
                    m.organizationId === offer.targetOrganizationId &&
                    m.state === "ACTIVE",
                ) && offer.state === "FULFILMENT_REPORTED"
                  ? ["CONFIRM_FULFILMENT"]
                  : []),
                ...(["OFFERED", "ACCEPTED"].includes(offer.state)
                  ? ["CANCEL"]
                  : []),
              ]}
              path={`/sponsor-offers/${encoded(offer.id)}/actions`}
              output={sponsorSchema}
              refresh={resource.reload}
            />
            <p className="muted">
              A pledge is not fulfillment. Only a server-confirmed fulfilled
              offer is displayed as fulfilled.
            </p>
          </li>
        ))}
      </ul>
      <Pager
        cursor={cursor}
        nextCursor={resource.data?.meta.nextCursor}
        setCursor={setCursor}
      />
      <EntityForm
        key={activeOrganizationId}
        title="Offer practical support"
        path="/sponsor-offers"
        input={sponsorInput}
        output={sponsorSchema}
        fields={[
          {
            name: "category",
            label: "Support type",
            type: "select",
            options: sponsorTypes,
            required: true,
          },
          {
            name: "targetOrganizationId",
            label: "Recipient organization",
            suggestions: orgOptions,
            hint: "Choose a suggested organization, or enter an approved organization reference from the partner directory. Suggestions show up to 50 organizations.",
            required: true,
          },
          {
            name: "quantity",
            label: "Available quantity or capacity",
            type: "number",
            min: 0.001,
            step: 0.001,
            required: true,
          },
          {
            name: "unit",
            label: "Unit",
            type: "select",
            options: ["TRIP", "BOX", "KG", "L", "HOUR", "UNIT"],
            required: true,
          },
          {
            name: "campaignId",
            label: "Campaign (optional)",
            suggestions: campaignOptions,
            hint: "Choose a suggested campaign or enter another active campaign reference. The recipient must participate; the server checks eligibility.",
          },
          {
            name: "availableFrom",
            label: "Available from",
            type: "datetime-local",
            required: true,
          },
          {
            name: "availableUntil",
            label: "Available until",
            type: "datetime-local",
            required: true,
          },
        ]}
        build={(values) => ({
          organizationId: activeOrganizationId,
          category: values.category,
          targetOrganizationId: values.targetOrganizationId,
          ...(values.campaignId ? { campaignId: values.campaignId } : {}),
          quantity: Number(values.quantity),
          unit: values.unit,
          availableFrom: toUtc(values.availableFrom),
          availableUntil: toUtc(values.availableUntil),
        })}
        label="Publish in-kind offer"
        disabled={!sponsor}
        onSaved={resource.reload}
      >
        {!sponsor && (
          <Notice>
            Select a verified sponsor organization to publish an offer.
          </Notice>
        )}
      </EntityForm>
    </section>
  );
}

const templateInput = ListingTemplateInputSchema;
export function Templates() {
  const { activeOrganizationId } = useSession();
  const [cursor, setCursor] = useState<string>();
  const resource = useResource("/listing-templates", communityPages.templates, {
    cursor,
  });
  return (
    <section className="stack">
      <Heading icon="items" title="Listing templates">
        Save reusable descriptions and categories. Each new batch still needs
        fresh quantities, dates, storage history and review.
      </Heading>
      <ResourceState {...resource} retry={resource.reload} />
      {resource.data && !resource.data.data.length && (
        <NoRecords title="No listing templates yet">
          Save the reusable parts of a listing to reduce repeated typing.
        </NoRecords>
      )}
      <ul className="record-list">
        {resource.data?.data.map((template) => (
          <li className="panel" key={template.id}>
            <h2>{template.name}</h2>
            <p>{template.template.description}</p>
            <p className="muted">
              {readable(template.template.category)} · {template.template.unit}
            </p>
            <Link
              className="button"
              href={`/portal/donations/new?templateId=${encoded(template.id)}`}
            >
              Start a fresh donation
            </Link>
            <p>
              Enter fresh quantity, pickup times and any food safety information
              before saving.
            </p>
          </li>
        ))}
      </ul>
      <Pager
        cursor={cursor}
        nextCursor={resource.data?.meta.nextCursor}
        setCursor={setCursor}
      />
      <EntityForm
        title="Save a reusable template"
        path="/listing-templates"
        input={templateInput}
        output={templateSchema}
        fields={[
          { name: "name", label: "Template name", required: true },
          { name: "title", label: "Listing title", required: true },
          {
            name: "description",
            label: "Reusable description",
            type: "textarea",
            required: true,
          },
          {
            name: "category",
            label: "Resource category",
            type: "select",
            options: categories,
            required: true,
          },
          {
            name: "unit",
            label: "Unit",
            type: "select",
            options: units,
            required: true,
          },
        ]}
        build={(values) => ({
          name: values.name,
          ...(activeOrganizationId
            ? { organizationId: activeOrganizationId }
            : {}),
          template: {
            kind: ["PACKAGED_FOOD", "PRODUCE", "PREPARED_FOOD"].includes(
              values.category,
            )
              ? "FOOD"
              : "ITEM",
            title: values.title,
            description: values.description,
            category: values.category,
            unit: values.unit,
            ...(["PACKAGED_FOOD", "PRODUCE", "PREPARED_FOOD"].includes(
              values.category,
            )
              ? {}
              : { condition: "GOOD" }),
          },
        })}
        label="Save template"
        onSaved={resource.reload}
      >
        <p>
          No quantity, pickup slot, preparation time, expiry or safety clearance
          is copied into a new batch.
        </p>
      </EntityForm>
      <AiListingAssistant />
    </section>
  );
}

const aiInput = AiListingInputSchema;
export function AiListingAssistant({
  onSuggestion,
  facts,
}: {
  facts?: { category: string; unit: string; condition?: string };
  onSuggestion?: (suggestion: {
    description: string;
    category: string;
  }) => void;
}) {
  const [category, setCategory] = useState(facts?.category ?? "");
  const [unit, setUnit] = useState(facts?.unit ?? "UNIT");
  const [condition, setCondition] = useState(facts?.condition ?? "GOOD");
  const [description, setDescription] = useState("");
  const [descriptionSource, setDescriptionSource] = useState<
    "manual" | "suggested"
  >("manual");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const generation = useRef(0);
  function invalidateSuggestion() {
    generation.current += 1;
    if (descriptionSource === "suggested") setDescription("");
    setDescriptionSource("manual");
    setMessage("");
    setError("");
  }
  async function suggest(event: FormEvent) {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    const requestGeneration = generation.current;
    try {
      const food = ["PACKAGED_FOOD", "PRODUCE", "PREPARED_FOOD"].includes(
        category,
      );
      const parsed = aiInput.safeParse({
        kind: food ? "FOOD" : "ITEM",
        category,
        unit,
        ...(food ? {} : { condition }),
      });
      if (!parsed.success) {
        setError(
          parsed.error.issues[0]?.message ??
            "Choose a category, unit and condition.",
        );
        return;
      }
      const result = await communityWrite(
        "/ai/listing-draft",
        aiInput,
        aiDraftSchema,
        parsed.data,
      );
      if (requestGeneration !== generation.current) return;
      if (
        !categories.includes(
          result.data.category as (typeof categories)[number],
        )
      ) {
        setError(
          "The suggested category is unavailable. Keep your manual category.",
        );
        return;
      }
      setDescription(result.data.description);
      setDescriptionSource("suggested");
      setCategory(result.data.category);
      setMessage(
        "AI-generated draft. Check every statement and edit it before using it.",
      );
    } catch (failure) {
      if (requestGeneration !== generation.current) return;
      setError(
        `${serviceError(failure)} You can continue writing the description manually.`,
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <article className="panel stack">
      <h2>Optional listing writing assistant</h2>
      <p>
        Write manually at any time. If you request a suggestion, only the
        category, unit and item condition are sent to the server-side AI
        service. Never include personal details, ingredients, allergens or
        safety dates.
      </p>
      <form className="stack" onSubmit={suggest}>
        {facts ? (
          <p>Using {readable(category)}, {readable(unit)}{facts.condition ? `, ${readable(condition)}` : ""} from your donation form. Change those fields in the form to update the draft.</p>
        ) : (
          <>
            <div className="form-grid">
              <Field label="Draft category">
                <select
                  value={category}
                  required
                  onChange={(event) => {
                    setCategory(event.target.value);
                    invalidateSuggestion();
                  }}
                >
                  <option value="">Choose…</option>
                  {categories.map((value) => (
                    <option key={value} value={value}>
                      {readable(value)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Draft unit">
              <select
                value={unit}
                onChange={(event) => {
                  setUnit(event.target.value);
                  invalidateSuggestion();
                }}
              >
                {units.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </Field>
            {!["PACKAGED_FOOD", "PRODUCE", "PREPARED_FOOD"].includes(category) && (
              <Field label="Draft item condition">
                <select
                  value={condition}
                  onChange={(event) => {
                    setCondition(event.target.value);
                    invalidateSuggestion();
                  }}
                >
                  {["NEW", "GOOD", "FAIR"].map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </Field>
            )}
          </>
        )}
        <div>
          <Button type="submit" variant="secondary" disabled={busy}>
            {busy ? "Requesting suggestion…" : "Request AI writing suggestion"}
          </Button>
        </div>
      </form>
      {error && <Notice tone="error">{error}</Notice>}
      {message && <Notice>{message}</Notice>}
      <Field
        label="Editable description"
        hint="Review all wording. This never sets allergens, preparation times, expiry, quantities or safety approval."
      >
        <textarea
          value={description}
          maxLength={3000}
          onChange={(event) => {
            generation.current += 1;
            setDescriptionSource("manual");
            setDescription(event.target.value);
          }}
        />
      </Field>
      {onSuggestion && (
        <div>
          <Button
            disabled={!description.trim() || !category || busy}
            onClick={() => onSuggestion({ description, category })}
          >
            Use this reviewed description
          </Button>
        </div>
      )}
    </article>
  );
}

const inviteInput = enhancementEndpoints.inviteMember.input;
const memberActionInput = enhancementEndpoints.memberAction.input;
export function Team() {
  const { activeOrganizationId, session, refresh } = useSession();
  const [cursor, setCursor] = useState<string>();
  const owner =
    session?.memberships.some(
      (member) =>
        member.organizationId === activeOrganizationId &&
        member.role === "OWNER" &&
        member.state === "ACTIVE",
    ) ?? false;
  const resource = useResource(
    `/organizations/${encoded(activeOrganizationId || "unselected")}/members`,
    communityPages.members,
    { cursor },
    !!activeOrganizationId,
  );
  return (
    <section className="stack">
      <Heading icon="partners" title="Organization team">
        Manage reviewed organization access. Team membership never grants an
        admin or food-reviewer role.
      </Heading>
      {session?.memberships
        .filter((membership) => membership.state === "PENDING")
        .map((membership) => (
          <EntityForm
            key={membership.organizationId}
            title="Review team invitation"
            path={`/organizations/${encoded(membership.organizationId)}/members/${encoded(session.userId)}/actions`}
            input={memberActionInput}
            output={memberSchema}
            fields={[
              {
                name: "action",
                label: "Invitation decision",
                type: "select",
                options: ["ACCEPT", "REVOKE"],
                required: true,
              },
              { name: "reason", label: "Decision reason", required: true },
            ]}
            build={(values) => ({
              action: values.action,
              reason: values.reason,
            })}
            label="Confirm invitation decision"
            onSaved={() => {
              void refresh();
              resource.reload();
            }}
          >
            <p>
              Organization reference: <code>{membership.organizationId}</code>.
              Accept only an invitation you recognize. Revoke declines the
              invitation.
            </p>
          </EntityForm>
        ))}
      {!activeOrganizationId ? (
        <Notice>Select an organization to manage its team.</Notice>
      ) : (
        <>
          <ResourceState {...resource} retry={resource.reload} />
          {resource.data && !resource.data.data.length && (
            <NoRecords title="No team records available">
              The organization owner can invite another account.
            </NoRecords>
          )}
          <ul className="record-list">
            {resource.data?.data.map((member) => (
              <li className="panel" key={member.userId}>
                <div className="actions">
                  <h2>{member.userId}</h2>
                  <Status>{readable(member.role)}</Status>
                  <Status>{readable(member.state)}</Status>
                </div>
                {owner &&
                  member.role === "STAFF" &&
                  member.state !== "REVOKED" && (
                    <EntityForm
                      title="Revoke team access"
                      path={`/organizations/${encoded(activeOrganizationId)}/members/${encoded(member.userId)}/actions`}
                      input={memberActionInput}
                      output={memberSchema}
                      fields={[
                        {
                          name: "reason",
                          label: "Revocation reason",
                          type: "textarea",
                          required: true,
                        },
                      ]}
                      build={(values) => ({
                        action: "REVOKE",
                        reason: values.reason,
                      })}
                      label="Revoke member access"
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
          <EntityForm
            key={activeOrganizationId}
            title="Invite a team member"
            path={`/organizations/${encoded(activeOrganizationId)}/members`}
            input={inviteInput}
            output={memberSchema}
            fields={[
              {
                name: "userId",
                label: "Account user ID",
                required: true,
              },
            ]}
            build={(values) => ({ userId: values.userId, role: "STAFF" })}
            label="Invite staff member"
            disabled={!owner}
            onSaved={resource.reload}
          >
            <p>
              Only the organization owner can invite staff. The server validates
              membership, permissions and audit rules.
            </p>
          </EntityForm>
        </>
      )}
    </section>
  );
}

const receiptEnvelope = successSchema(receiptSchema);
export function Receipts() {
  const searchParams = useSearchParams();
  const raw = searchParams.get("allocationId");
  const parsed = IdSchema.safeParse(raw);
  return (
    <ReceiptLookup
      key={raw ?? "empty"}
      initialId={parsed.success ? parsed.data : ""}
      initialError={
        raw && !parsed.success
          ? "The linked allocation identifier is invalid. Enter the identifier from your confirmed claim."
          : ""
      }
    />
  );
}
function ReceiptLookup({
  initialId,
  initialError,
}: {
  initialId: string;
  initialError: string;
}) {
  const [entry, setEntry] = useState(initialId);
  const [allocationId, setAllocationId] = useState(initialId);
  const [error, setError] = useState(initialError);
  const resource = useResource(
    `/allocations/${encoded(allocationId || "unselected")}/receipt`,
    receiptEnvelope,
    {},
    !!allocationId,
  );
  return (
    <section className="stack">
      <Heading icon="check" title="Confirmed handover receipts">
        A factual record for authorized participants, issued only after
        independent receipt confirmation.
      </Heading>
      <form
        className="inline-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!IdSchema.safeParse(entry).success) {
            setError("Enter a valid allocation ID from your confirmed claim.");
            return;
          }
          setError("");
          setAllocationId(entry);
        }}
      >
        <Field
          label="Allocation ID"
          hint="Use the allocation identifier shown in your confirmed claim."
        >
          <input
            required
            value={entry}
            onChange={(event) => setEntry(event.target.value)}
          />
        </Field>
        <Button type="submit" variant="secondary">
          Find receipt
        </Button>
      </form>
      {error && <Notice tone="error">{error}</Notice>}
      {allocationId && <ResourceState {...resource} retry={resource.reload} />}
      {resource.data && (
        <article className="panel stack">
          <h2>Confirmed resource handover</h2>
          <Status>Confirmed</Status>
          <dl>
            <dt>Allocation</dt>
            <dd>
              <code>{resource.data.data.allocationId}</code>
            </dd>
            {resource.data.data.batchId && (
              <>
                <dt>Batch</dt>
                <dd>
                  <code>{resource.data.data.batchId}</code>
                </dd>
              </>
            )}
            <dt>Quantity</dt>
            <dd>
              {resource.data.data.quantity} {resource.data.data.unit}
            </dd>
            <dt>Confirmed at</dt>
            <dd>{dateText(resource.data.data.confirmedAt)}</dd>
          </dl>
          <p>This is not a financial or tax certificate.</p>
          <div>
            <Button variant="secondary" onClick={() => window.print()}>
              Print receipt
            </Button>
          </div>
        </article>
      )}
      <Link href="/portal/claims">View your claims</Link>
    </section>
  );
}

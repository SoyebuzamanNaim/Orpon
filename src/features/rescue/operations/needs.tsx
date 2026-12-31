"use client";

import { PageHeading } from "@/components/page-heading";

import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import {
  CategorySchema,
  CreateNeedInputSchema,
  NeedActionInputSchema,
  UnitSchema,
  type NeedDTO,
} from "@/contracts";
import { Button, EmptyState, Field, Notice, Status } from "@/components/ui";
import { AllocationPolicy } from "@/features/community/completion";
import { rescueApi } from "@/lib/client/rescue-api";
import { useSession } from "@/lib/client/session";
import {
  dateLabel,
  FetchState,
  inputError,
  label,
  localTime,
  OperationFeedback,
  useOperation,
  useResource,
  utc,
} from "./common";

const foodCategories = new Set(["PACKAGED_FOOD", "PRODUCE", "PREPARED_FOOD"]);
type ResourceQuery = z.input<typeof import("@/contracts").ResourceQuerySchema>;

function NeedSummary({ need, own = false }: { need: NeedDTO; own?: boolean }) {
  return (
    <article className="panel stack need-card">
      <div className="actions">
        <Status>{label(need.category)}</Status>
        <Status>{label(need.status)}</Status>
        {need.urgency === "URGENT" && <Status>Urgent</Status>}
      </div>
      <h2>
        <Link href={`/needs/${need.id}`}>
          {label(need.category)} in {need.area}
        </Link>
      </h2>
      <p className="need-confirmed">
        {need.fulfilledQuantity} of {need.targetQuantity} {need.unit} confirmed
        received
      </p>
      <progress
        className="operation-progress"
        max={Math.max(need.targetQuantity, 1)}
        value={Math.min(need.fulfilledQuantity, need.targetQuantity)}
        aria-label="Confirmed fulfilment"
      />
      <p className="muted">
        {need.committedQuantity} {need.unit} committed in total, including
        confirmed receipts. Required by {dateLabel(need.deadline)}.
      </p>
      <div className="actions">
        <Link href={`/needs/${need.id}`}>View need and matches</Link>
        {own && need.status === "OPEN" && (
          <Link href={`/portal/needs/${need.id}/edit`}>Manage need</Link>
        )}
      </div>
    </article>
  );
}

export function NeedBoard({ own = false }: { own?: boolean }) {
  const [query, setQuery] = useState<ResourceQuery>({ limit: 20 });
  const loader = useCallback(
    () => (own ? rescueApi.myNeeds(query) : rescueApi.listNeeds(query)),
    [own, query],
  );
  const resource = useResource(loader);
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setQuery({
      limit: 20,
      kind:
        values.get("kind") === "FOOD"
          ? "FOOD"
          : values.get("kind") === "ITEM"
            ? "ITEM"
            : undefined,
      category: CategorySchema.safeParse(values.get("category")).data,
      area: String(values.get("area") ?? "").trim() || undefined,
    });
    resource.reload();
  }
  return (
    <section className="stack">
      <PageHeading
        icon="need"
        title={own ? "Your needs" : "What communities need"}
      >
        Share a resource requirement. Confirmed receipts count toward
        fulfilment; promises and reservations are shown separately.
      </PageHeading>
      <details className="panel allocation-explainer">
        <summary>How fair allocation works</summary>
        <AllocationPolicy />
      </details>
      <div className="actions">
        <Link className="button" href="/portal/needs/new">
          Post a need
        </Link>
        <Link href={own ? "/needs" : "/portal/needs"}>
          {own ? "Browse the Need Board" : "Manage your needs"}
        </Link>
      </div>
      <form
        className="panel stack need-filter"
        onSubmit={search}
        role="search"
        aria-label="Filter needs"
      >
        <div className="form-grid">
          <Field label="Resource type">
            <select name="kind">
              <option value="">Food and items</option>
              <option value="FOOD">Food</option>
              <option value="ITEM">Items</option>
            </select>
          </Field>
          <Field label="Category">
            <select name="category">
              <option value="">All categories</option>
              {CategorySchema.options.map((category) => (
                <option key={category} value={category}>
                  {label(category)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Community area">
            <input
              name="area"
              minLength={2}
              maxLength={120}
              placeholder="Neighborhood or community"
            />
          </Field>
        </div>
        <Button type="submit">Find needs</Button>
      </form>
      <FetchState {...resource} retry={resource.reload}>
        {resource.data?.data.length ? (
          <div className="card-grid">
            {resource.data.data.map((need) => (
              <NeedSummary key={need.id} need={need} own={own} />
            ))}
          </div>
        ) : (
          <EmptyState title="No needs to show">
            <p>Try another category or area, or post a new requirement.</p>
          </EmptyState>
        )}
        <div className="actions">
          {query.cursor && (
            <Button
              variant="secondary"
              onClick={() => {
                setQuery({ ...query, cursor: undefined });
                resource.reload();
              }}
            >
              First page
            </Button>
          )}
          {resource.data?.meta.nextCursor && (
            <Button
              variant="secondary"
              onClick={() => {
                setQuery({
                  ...query,
                  cursor: resource.data?.meta.nextCursor ?? undefined,
                });
                resource.reload();
              }}
            >
              Next page
            </Button>
          )}
        </div>
      </FetchState>
    </section>
  );
}

export function NeedDetail({ id }: { id: string }) {
  const { session } = useSession();
  const loader = useCallback(() => rescueApi.getNeed(id), [id]);
  const resource = useResource(loader);
  const need = resource.data?.data;
  const canViewMatches = Boolean(session && need?.editDetails);
  const matchLoader = useCallback(
    () =>
      canViewMatches
        ? rescueApi.matches({ needId: id, limit: 20 })
        : Promise.resolve(null),
    [id, canViewMatches],
  );
  const matches = useResource(matchLoader);
  return (
    <section className="stack">
      <Link href="/needs">Back to the Need Board</Link>
      <FetchState {...resource} retry={resource.reload}>
        {need && (
          <>
            <PageHeading
              icon="need"
              title={
                <>
                  {label(need.category)} in {need.area}
                </>
              }
            >
              <div className="actions">
                <Status>{label(need.status)}</Status>
                <Status>{label(need.urgency)}</Status>
              </div>
            </PageHeading>
            <dl className="panel operation-meta">
              <div>
                <dt>Required</dt>
                <dd>
                  {need.targetQuantity} {need.unit}
                </dd>
              </div>
              <div>
                <dt>Confirmed received</dt>
                <dd>
                  {need.fulfilledQuantity} {need.unit}
                </dd>
              </div>
              <div>
                <dt>Committed, including receipts</dt>
                <dd>
                  {need.committedQuantity} {need.unit}
                </dd>
              </div>
              <div>
                <dt>Deadline</dt>
                <dd>{dateLabel(need.deadline)}</dd>
              </div>
            </dl>
            <Notice>
              Public locations show the community area only. Never post a
              beneficiary’s name, private address or identity document.
            </Notice>
            {need.status === "OPEN" ? (
              <section className="stack">
                <h2>Recommended resources</h2>
                {canViewMatches ? (
                  <>
                    <p className="muted">
                      Recommendations explain eligibility and use straight-line
                      distance estimates. Availability and receiving capacity are
                      checked again when a claim is requested.
                    </p>
                    <FetchState {...matches} retry={matches.reload}>
                      {matches.data?.data.length ? (
                        matches.data.data.map((match) => (
                          <article
                            className="panel stack operation-match"
                            key={`${match.listing.id}-${match.need.id}`}
                          >
                            <h3>
                              <Link
                                href={`/donations/${match.listing.id}?needId=${encodeURIComponent(id)}`}
                              >
                                {match.listing.title}
                              </Link>
                            </h3>
                            <p>
                              {match.listing.availableQuantity}{" "}
                              {match.listing.unit} available in{" "}
                              {match.listing.area}
                            </p>
                            <p>
                              {match.distanceKm.toLocaleString(undefined, {
                                maximumFractionDigits: 1,
                              })}{" "}
                              km straight-line estimate
                            </p>
                            <ul className="readable-list">
                              {match.reasons.map((reason) => (
                                <li key={reason}>{reason}</li>
                              ))}
                            </ul>
                            <p className="muted">{match.timingAssumption}</p>
                            <Link
                              className="button secondary"
                              href={`/donations/${match.listing.id}?needId=${encodeURIComponent(id)}`}
                            >
                              Review resource
                            </Link>
                          </article>
                        ))
                      ) : (
                        <EmptyState title="No eligible matches yet">
                          <p>
                            Check again later. Matching never overrides safety,
                            capacity or availability rules.
                          </p>
                        </EmptyState>
                      )}
                    </FetchState>
                  </>
                ) : (
                  <Notice>
                    Personalized resource recommendations are visible to the
                    need owner or authorized organization members.
                  </Notice>
                )}
              </section>
            ) : (
              <Notice>
                This need is {label(need.status).toLowerCase()}. It is not
                accepting new fulfilment requests.
              </Notice>
            )}
          </>
        )}
      </FetchState>
    </section>
  );
}

export function NeedEditor({ id }: { id?: string }) {
  const loader = useCallback(async () => {
    if (!id) return null;
    // Ownership is established through the authenticated actor's own list,
    // rather than inferring ownership from a public NeedDTO.
    let cursor: string | undefined;
    for (let page = 0; page < 20; page++) {
      const result = await rescueApi.myNeeds({ limit: 100, cursor });
      const found = result.data.find((need) => need.id === id);
      if (found) return found;
      cursor = result.meta.nextCursor ?? undefined;
      if (!cursor) break;
    }
    throw new Error(
      "This need is not in your current account's manageable needs.",
    );
  }, [id]);
  const resource = useResource(loader);
  return (
    <section className="stack">
      <PageHeading icon="need" title={id ? "Manage need" : "Post a need"}>
        <p>
          Use a general community area and describe the resources needed.
        </p>
      </PageHeading>
      <Link href="/portal/needs">Back to your needs</Link>
      <FetchState {...resource} retry={resource.reload}>
        {(!id || resource.data) && (
          <NeedEditorForm
            key={resource.data?.id ?? "new"}
            need={resource.data ?? undefined}
            reload={resource.reload}
          />
        )}
      </FetchState>
    </section>
  );
}

function NeedEditorForm({
  need,
  reload,
}: {
  need?: NeedDTO;
  reload: () => void;
}) {
  const { session, activeOrganizationId } = useSession();
  const router = useRouter();
  const [kind, setKind] = useState<"FOOD" | "ITEM">(need?.kind ?? "ITEM");
  const [assisted, setAssisted] = useState(
    need?.editDetails?.assisted ?? false,
  );
  const [organization, setOrganization] = useState(
    need?.editDetails?.organizationId ?? "",
  );
  const operation = useOperation();
  const canAssist =
    session?.roles.some((role) => ["NGO", "COMMUNITY"].includes(role)) &&
    Boolean(activeOrganizationId);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const parsed = CreateNeedInputSchema.safeParse({
      kind,
      category: values.get("category"),
      unit: values.get("unit"),
      quantity: Number(values.get("quantity")),
      urgency: values.get("urgency"),
      deadline: utc(values.get("deadline")),
      area: values.get("area"),
      publicPin: {
        latitude: Number(values.get("latitude")),
        longitude: Number(values.get("longitude")),
      },
      organizationId: organization || undefined,
      assisted,
      authorityConfirmed: assisted && values.get("authorityConfirmed") === "on",
    });
    if (!parsed.success) {
      operation.setError(inputError(parsed));
      return;
    }
    if (Date.parse(parsed.data.deadline) <= Date.now()) {
      operation.setError("Choose a deadline in the future.");
      return;
    }
    const result = await operation.run(
      () =>
        need
          ? rescueApi.updateNeed(need.id, parsed.data)
          : rescueApi.createNeed(parsed.data),
      need ? "Need updated." : "Need posted.",
      reload,
    );
    if (result) router.push(`/needs/${result.data.id}`);
  }
  async function close(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!need) return;
    const values = new FormData(event.currentTarget);
    const parsed = NeedActionInputSchema.safeParse({
      action: values.get("action"),
      reason: values.get("reason"),
    });
    if (!parsed.success) {
      operation.setError(inputError(parsed));
      return;
    }
    if (
      await operation.run(
        () => rescueApi.needAction(need.id, parsed.data),
        "Need status updated from the server.",
        reload,
      )
    )
      reload();
  }
  if (!session) return <Notice>Sign in to post or manage a need.</Notice>;
  return (
    <>
      <OperationFeedback {...operation} />
      {need && (
        <Notice>
          Review the saved organization and assisted-request settings. Reconfirm
          authority before saving an assisted request.
        </Notice>
      )}
      {(!need || need.status === "OPEN") && (
        <form onSubmit={save} className="panel stack">
          <Field label="Post on behalf of">
            <select
              value={organization}
              onChange={(event) => setOrganization(event.target.value)}
            >
              <option value="">Myself</option>
              {session.memberships
                .filter((member) => member.state === "ACTIVE")
                .map((member) => (
                  <option
                    value={member.organizationId}
                    key={member.organizationId}
                  >
                    Organization {member.organizationId.slice(0, 8)}
                  </option>
                ))}
            </select>
          </Field>
          <div className="form-grid">
            <Field label="Resource type">
              <select
                value={kind}
                onChange={(event) =>
                  setKind(event.target.value === "FOOD" ? "FOOD" : "ITEM")
                }
              >
                <option value="ITEM">Items</option>
                <option value="FOOD">Food</option>
              </select>
            </Field>
            <Field label="Category">
              <select
                name="category"
                key={kind}
                defaultValue={
                  need && need.kind === kind ? need.category : undefined
                }
              >
                {CategorySchema.options
                  .filter(
                    (category) =>
                      foodCategories.has(category) === (kind === "FOOD"),
                  )
                  .map((category) => (
                    <option value={category} key={category}>
                      {label(category)}
                    </option>
                  ))}
              </select>
            </Field>
            <Field
              label="Required quantity"
              hint="Whole numbers for packs, portions and units; up to three decimal places for kg or litres."
            >
              <input
                name="quantity"
                type="number"
                min="0.001"
                max="1000000"
                step="0.001"
                required
                defaultValue={need?.targetQuantity}
              />
            </Field>
            <Field label="Unit">
              <select name="unit" defaultValue={need?.unit ?? "UNIT"}>
                {UnitSchema.options.map((unit) => (
                  <option value={unit} key={unit}>
                    {unit}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Urgency">
              <select name="urgency" defaultValue={need?.urgency ?? "NORMAL"}>
                <option value="NORMAL">Normal</option>
                <option value="URGENT">Urgent</option>
              </select>
            </Field>
            <Field label="Required by" hint="Enter your local date and time.">
              <input
                name="deadline"
                type="datetime-local"
                required
                defaultValue={localTime(need?.deadline)}
              />
            </Field>
            <Field
              label="Community area"
              hint="A neighborhood, never a private street address."
            >
              <input
                name="area"
                required
                minLength={2}
                maxLength={120}
                defaultValue={need?.area}
              />
            </Field>
          </div>
          <fieldset className="operation-form-section stack">
            <legend>Approximate public location</legend>
            <p className="muted">
              Use a coarse area centre, rounded to 0.01 degrees. Exact home
              coordinates must not be published.
            </p>
            <div className="form-grid">
              <Field label="Approximate latitude">
                <input
                  name="latitude"
                  type="number"
                  min="-90"
                  max="90"
                  step="0.01"
                  required
                  defaultValue={need?.publicPin.latitude}
                />
              </Field>
              <Field label="Approximate longitude">
                <input
                  name="longitude"
                  type="number"
                  min="-180"
                  max="180"
                  step="0.01"
                  required
                  defaultValue={need?.publicPin.longitude}
                />
              </Field>
            </div>
          </fieldset>
          {canAssist && organization && (
            <fieldset className="operation-form-section stack">
              <legend>Assisted request</legend>
              <label className="operation-checkbox">
                <input
                  type="checkbox"
                  checked={assisted}
                  onChange={(event) => setAssisted(event.target.checked)}
                />
                I am posting an aggregate or pseudonymous need for someone
                represented by this organization.
              </label>
              {assisted && (
                <label className="operation-checkbox">
                  <input type="checkbox" name="authorityConfirmed" required />I
                  have authority and consent to make this request. I have not
                  included private beneficiary details.
                </label>
              )}
            </fieldset>
          )}
          <Button type="submit" disabled={operation.busy}>
            {operation.busy ? "Saving…" : need ? "Save need" : "Post need"}
          </Button>
        </form>
      )}
      {need?.status === "OPEN" && (
        <form className="panel stack" onSubmit={close}>
          <h2>Close or cancel this need</h2>
          <p>
            Closing a need does not count outstanding promises as received
            resources.
          </p>
          <Field label="Need action">
            <select name="action">
              <option value="CLOSE">Close need</option>
              <option value="CANCEL">Cancel need</option>
            </select>
          </Field>
          <Field label="Reason">
            <textarea name="reason" required minLength={3} maxLength={1000} />
          </Field>
          <Button type="submit" variant="danger" disabled={operation.busy}>
            Update need status
          </Button>
        </form>
      )}
      {need && need.status !== "OPEN" && (
        <Notice>
          This need is {label(need.status).toLowerCase()} and cannot be edited
          here.
        </Notice>
      )}
    </>
  );
}

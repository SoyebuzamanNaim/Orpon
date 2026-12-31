"use client";

import dynamic from "next/dynamic";
import { PageHeading } from "@/components/page-heading";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  CreateClaimInputSchema,
  type DonationDTO,
  type NeedDTO,
} from "@/contracts";
import { Button, Field, LoadingState, Notice, Status } from "@/components/ui";
import { ApiRequestError } from "@/lib/client/api";
import { rescueApi } from "@/lib/client/rescue-api";
import { useSession } from "@/lib/client/session";
import {
  canRequest,
  dateLabel,
  label,
  ReportListing,
  serviceError,
} from "./shared";
import { ActivityHistory } from "@/features/community/completion";
import { DonationPhotos } from "./photos";
import { DonationLifecycle } from "./editor";

const ResourceMap = dynamic(() => import("@/components/resource-map"), {
  ssr: false,
  loading: () => <LoadingState />,
});

export function DonationDetail({ id }: { id: string }) {
  const { session, activeOrganizationId } = useSession();
  return (
    <ScopedDonationDetail
      key={`${id}:${session?.userId ?? "guest"}:${activeOrganizationId}`}
      id={id}
    />
  );
}

function ScopedDonationDetail({ id }: { id: string }) {
  const { session, activeOrganizationId } = useSession();
  const router = useRouter();
  const params = useSearchParams();
  const [item, setItem] = useState<DonationDTO | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [claim, setClaim] = useState<{ id: string; state: string } | null>(
    null,
  );
  const [needs, setNeeds] = useState<NeedDTO[]>([]);
  const [needError, setNeedError] = useState("");
  const [scope, setScope] = useState("");
  const [needId, setNeedId] = useState(params.get("needId") ?? "");
  const effectiveScope = scope === activeOrganizationId ? scope : "";
  const [quantityError, setQuantityError] = useState("");
  const pinId = item?.id;
  const pinTitle = item?.title;
  const pinLat = item?.publicPin.latitude;
  const pinLng = item?.publicPin.longitude;
  const mapItems = useMemo(
    () =>
      pinId && pinTitle !== undefined && pinLat !== undefined && pinLng !== undefined
        ? [{ id: pinId, title: pinTitle, publicPin: { latitude: pinLat, longitude: pinLng } }]
        : [],
    [pinId, pinTitle, pinLat, pinLng],
  );
  const noopSelect = useCallback(() => {}, []);
  useEffect(() => {
    let alive = true;
    void rescueApi
      .getDonation(id)
      .then((result) => {
        if (alive) {
          setItem(result.data);
          setLoading(false);
        }
      })
      .catch((error) => {
        if (alive) {
          setError((current) => current || serviceError(error));
          setLoading(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [id, revision]);
  useEffect(() => {
    let alive = true;
    if (session)
      void rescueApi
        .myNeeds({ limit: 100 })
        .then((result) => {
          if (alive) {
            setNeeds(result.data.filter((need) => need.status === "OPEN"));
            setNeedError("");
          }
        })
        .catch(() => {
          if (alive)
            setNeedError(
              "Your needs could not be loaded. You can still request without linking a need.",
            );
        });
    return () => {
      alive = false;
    };
  }, [session]);
  async function request(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !item) return;
    if (!canRequest(item)) {
      setError(
        "This listing is no longer available. Refresh before requesting.",
      );
      setRevision((value) => value + 1);
      return;
    }
    const form = new FormData(event.currentTarget);
    const quantity = Number(form.get("quantity"));
    if (quantity > item.availableQuantity) {
      setQuantityError("Request no more than the available quantity.");
      return;
    }
    const parsed = CreateClaimInputSchema.safeParse({
      listingId: id,
      quantity,
      method: form.get("method"),
      ...(effectiveScope && { organizationId: effectiveScope }),
      ...(form.get("needId") && { needId: form.get("needId") }),
    });
    if (!parsed.success) {
      setQuantityError(
        parsed.error.issues.map((issue) => issue.message).join(" "),
      );
      return;
    }
    if (!["KG", "L"].includes(item.unit) && !Number.isInteger(quantity)) {
      setQuantityError("Counted units require a whole number.");
      return;
    }
    setBusy(true);
    setError("");
    setQuantityError("");
    try {
      const result = await rescueApi.createClaim(parsed.data);
      setClaim({ id: result.data.id, state: result.data.state });
      setRevision((value) => value + 1);
    } catch (error) {
      if (
        error instanceof ApiRequestError &&
        error.code === "EXPIRED"
      ) {
        setError(
          "This listing is no longer available. It may have expired, been recalled or quarantined, or have no remaining quantity.",
        );
      } else if (
        error instanceof ApiRequestError &&
        error.code === "INELIGIBLE" &&
        effectiveScope
      ) {
        setError(
          `Eligibility requirements were not met for this organization claim. Check that your organization has declared receiving capacity for ${label(item.category)} at Receiving capacity (/portal/capacity) and matches any linked need.`,
        );
      } else {
        setError(serviceError(error));
      }
      if (
        error instanceof ApiRequestError &&
        [409, 410, 422].includes(error.status)
      )
        setRevision((value) => value + 1);
    } finally {
      setBusy(false);
    }
  }
  if (loading) return <LoadingState />;
  if (!item)
    return (
      <section className="stack">
        <h1>Listing unavailable</h1>
        <Notice tone="error">
          {error ||
            "This listing could not be found or is not visible to your account."}
        </Notice>
        <Link href="/explore">Back to explore</Link>
        <Button
          onClick={() => {
            setLoading(true);
            setRevision((value) => value + 1);
          }}
        >
          Try again
        </Button>
      </section>
    );
  const closed = !canRequest(item);
  const relevantNeeds = needs.filter(
    (need) =>
      need.kind === item.kind &&
      need.category === item.category &&
      need.unit === item.unit,
  );
  return (
    <section className="stack">
      <Link href="/explore">Back to explore</Link>
      <PageHeading
        icon={item.kind === "FOOD" ? "food" : "items"}
        title={item.title}
      >
        <p>{item.area} · Approximate public location</p>
        <div className="actions record-heading-status">
          <Status>{label(item.category)}</Status>
          <Status>{label(item.status)}</Status>
        </div>
      </PageHeading>
      {error && <Notice tone="error">{error}</Notice>}
      {["RECALLED", "QUARANTINED"].includes(item.status) && (
        <Notice tone="error">
          This batch is {label(item.status).toLowerCase()}. Do not collect, use
          or redistribute it. Follow the authorized incident instructions.
        </Notice>
      )}
      {item.editDetails && (
        <ActivityHistory entityType="DONATION" entityId={item.id} />
      )}
      <DonationPhotos
        listing={item}
        reload={() => setRevision((value) => value + 1)}
      />
      <div className="rescue-details">
        <div className="stack">
          <article className="panel stack">
            <h2>About this donation</h2>
            <p>{item.description}</p>
            <dl className="rescue-facts">
              <div>
                <dt>Available quantity</dt>
                <dd>
                  {item.availableQuantity} {label(item.unit)}
                </dd>
              </div>
              <div>
                <dt>Reserved</dt>
                <dd>
                  {item.reservedQuantity} {label(item.unit)}
                </dd>
              </div>
              <div>
                <dt>Pickup opens</dt>
                <dd>{dateLabel(item.pickupWindow.start)}</dd>
              </div>
              <div>
                <dt>Pickup closes</dt>
                <dd>{dateLabel(item.pickupWindow.end)}</dd>
              </div>
              <div>
                <dt>Collection cutoff</dt>
                <dd>{dateLabel(item.cutoff)}</dd>
              </div>
              <div>
                <dt>Confirmed deliveries</dt>
                <dd>
                  {item.deliveredQuantity} {label(item.unit)}
                </dd>
              </div>
              {item.condition && (
                <div>
                  <dt>Item condition</dt>
                  <dd>{label(item.condition)}</dd>
                </div>
              )}
              {item.batchId && (
                <div>
                  <dt>Batch reference</dt>
                  <dd>
                    <code>{item.batchId}</code>
                  </dd>
                </div>
              )}
            </dl>
          </article>
          <article className="panel stack">
            <h2>Approximate pickup area</h2>
            <p className="muted">
              {item.area} · Rounded public location to protect private
              addresses.
            </p>
            <ResourceMap
              items={mapItems}
              selectedId={item.id}
              onSelect={noopSelect}
            />
          </article>
          {item.food && (
            <article className="panel stack">
              <h2>Food information</h2>
              <Notice>
                Review and donor approval do not certify food safety.
              </Notice>
              <dl className="rescue-facts">
                <div>
                  <dt>Source</dt>
                  <dd>{label(item.food.source)}</dd>
                </div>
                <div>
                  <dt>Ingredients</dt>
                  <dd>{item.food.ingredients}</dd>
                </div>
                <div>
                  <dt>Allergens</dt>
                  <dd>{item.food.allergens}</dd>
                </div>
                <div>
                  <dt>Storage</dt>
                  <dd>
                    {label(item.food.storage)} · {item.food.temperatureCelsius}
                    °C declared
                  </dd>
                </div>
                <div>
                  <dt>Prepared or packaged</dt>
                  <dd>{dateLabel(item.food.preparedAt)}</dd>
                </div>
                <div>
                  <dt>Declared best before</dt>
                  <dd>{dateLabel(item.food.bestBefore)}</dd>
                </div>
              </dl>
              <h3>Storage and handling history</h3>
              <p>{item.food.storageHistory}</p>
            </article>
          )}
          {item.reasons.length > 0 && (
            <article className="panel stack">
              <h2>Eligibility notes</h2>
              <ul className="readable-list">
                {item.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </article>
          )}
          <ReportListing id={id} />
          {session && (
            <DonationLifecycle
              item={item}
              onChange={setItem}
              onDeleted={() =>
                router.push(item.editDetails ? "/portal/donations" : "/explore")
              }
            />
          )}
        </div>
        <aside className="panel stack">
          <h2>Request a quantity</h2>
          {claim ? (
            <>
              <Notice tone="success">
                Request received with status {label(claim.state)}. Follow your
                request for its current status. A request is not a confirmed
                reservation; collection requires approval and safety checks.
              </Notice>
              <Link
                className="button"
                href={`/portal/claims?claimId=${encodeURIComponent(claim.id)}`}
              >
                Follow your request
              </Link>
            </>
          ) : closed ? (
            <Notice>
              Requests are closed. The listing is unavailable, expired, recalled
              or fully allocated. Refresh to see the current state.
            </Notice>
          ) : !session ? (
            <>
              <p>
                Sign in to request a donation. The service checks your
                eligibility and available quantity.
              </p>
              <Link className="button" href="/login">
                Sign in
              </Link>
            </>
          ) : !item.eligibleActions.includes("CLAIM") ? (
            <Notice>
              The service has not permitted this account to request this
              listing. Donors cannot claim their own resources.
            </Notice>
          ) : (
            <form onSubmit={request} className="stack">
              <p>
                {item.availableQuantity} {label(item.unit)} currently available.
                Your request is checked by the donor before any reservation.
              </p>
              <Field
                label={`Quantity (${label(item.unit)})`}
                error={quantityError}
              >
                <input
                  name="quantity"
                  type="number"
                  min={["KG", "L"].includes(item.unit) ? 0.001 : 1}
                  max={item.availableQuantity}
                  step={["KG", "L"].includes(item.unit) ? 0.001 : 1}
                  required
                  onChange={() => setQuantityError("")}
                />
              </Field>
              {activeOrganizationId && (
                <Field label="Request for">
                  <select
                    value={effectiveScope}
                    onChange={(event) => setScope(event.target.value)}
                  >
                    <option value="">Myself</option>
                    <option value={activeOrganizationId}>
                      Active organization
                    </option>
                  </select>
                </Field>
              )}
              <Field
                label="Link an existing need"
                hint="Optional. Only matching category and unit are shown."
              >
                <select
                  name="needId"
                  value={needId}
                  onChange={(event) => setNeedId(event.target.value)}
                >
                  <option value="">No linked need</option>
                  {relevantNeeds.map((need) => (
                    <option key={need.id} value={need.id}>
                      {label(need.category)} · {need.area} ·{" "}
                      {need.targetQuantity - need.fulfilledQuantity}{" "}
                      {label(need.unit)} remaining
                    </option>
                  ))}
                </select>
              </Field>
              {needError && <Notice>{needError}</Notice>}
              <Field label="Pickup method">
                <select name="method">
                  <option value="SELF_PICKUP">I will collect</option>
                  <option value="VOLUNTEER">
                    Request volunteer assistance
                  </option>
                </select>
              </Field>
              <Notice>
                Exact approved pickup details are shared only with authorized
                participants. Requesting volunteer assistance does not guarantee
                a volunteer.
              </Notice>
              <Button type="submit" disabled={busy}>
                {busy ? "Sending request…" : "Request quantity"}
              </Button>
            </form>
          )}
          <Button
            variant="secondary"
            onClick={() => setRevision((value) => value + 1)}
            disabled={busy}
          >
            Refresh availability
          </Button>
        </aside>
      </div>
    </section>
  );
}

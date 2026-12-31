"use client";

import { PageHeading } from "@/components/page-heading";

import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";
import { ClaimActionInputSchema, type ClaimDTO } from "@/contracts";
import { Button, EmptyState, Field, Notice, Status } from "@/components/ui";
import { rescueApi } from "@/lib/client/rescue-api";
import { useSession } from "@/lib/client/session";
import {
  dateLabel,
  FetchState,
  inputError,
  label,
  OperationFeedback,
  ReportForm,
  useOperation,
  useResource,
} from "./common";
import { ActivityHistory } from "@/features/community/completion";
import { BackupOptions } from "./backups";

export function ClaimsList() {
  const [cursor, setCursor] = useState<string | undefined>();
  const loader = useCallback(
    () => rescueApi.listClaims({ limit: 20, cursor }),
    [cursor],
  );
  const resource = useResource(loader);
  return (
    <section className="stack">
      <PageHeading icon="check" title={<> Claims and reservations </>}>
        <p>
          Review requests involving you or your organization. A request becomes
          reserved only after authorized donor approval.
        </p>
      </PageHeading>
      <div className="actions">
        <Link href="/explore">Find resources</Link>
        <Button variant="secondary" onClick={resource.reload}>
          Refresh status
        </Button>
      </div>
      <FetchState {...resource} retry={resource.reload}>
        {resource.data?.data.length ? (
          <ul className="record-list">
            {resource.data.data.map((claim) => (
              <li className="panel" key={claim.id}>
                <div className="actions">
                  <h2>
                    <Link href={`/portal/claims/${claim.id}`}>
                      Claim {claim.id.slice(0, 8)}
                    </Link>
                  </h2>
                  <Status>{label(claim.state)}</Status>
                </div>
                <p>
                  {claim.requestedQuantity} requested; {claim.allocatedQuantity}{" "}
                  allocated.
                </p>
                {claim.reservationExpiry && (
                  <p>
                    Reservation expires {dateLabel(claim.reservationExpiry)}
                  </p>
                )}
                <div className="actions">
                  <Link href={`/donations/${claim.listingId}`}>
                    View donation
                  </Link>
                  {claim.taskId && (
                    <Link href={`/portal/tasks/${claim.taskId}`}>
                      Pickup and delivery task
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No claims yet">
            <p>
              Request a resource from Explore, or check back for requests on
              your listings.
            </p>
          </EmptyState>
        )}
        <div className="actions">
          {cursor && (
            <Button
              variant="secondary"
              onClick={() => {
                setCursor(undefined);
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
                setCursor(resource.data?.meta.nextCursor ?? undefined);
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

export function ClaimDetail({ id }: { id: string }) {
  const loader = useCallback(() => rescueApi.getClaim(id), [id]);
  const resource = useResource(loader);
  return (
    <section className="stack">
      <Link href="/portal/claims">Back to claims</Link>
      <FetchState {...resource} retry={resource.reload}>
        {resource.data && (
          <ClaimRecord
            key={`${resource.data.data.id}-${resource.data.data.state}-${resource.data.data.allocatedQuantity}`}
            claim={resource.data.data}
            reload={resource.reload}
          />
        )}
        {resource.data && <ActivityHistory entityType="CLAIM" entityId={id} />}
      </FetchState>
    </section>
  );
}

function ClaimRecord({
  claim,
  reload,
}: {
  claim: ClaimDTO;
  reload: () => void;
}) {
  const { session } = useSession();
  const operation = useOperation();
  const donationLoader = useCallback(
    () => rescueApi.getDonation(claim.listingId),
    [claim.listingId],
  );
  const donation = useResource(donationLoader);
  const requester = claim.requesterUserId === session?.userId;
  const donor =
    donation.data?.data.eligibleActions.some((value) =>
      ["EDIT", "SUBMIT", "PUBLISH", "CANCEL"].includes(value),
    ) ?? false;
  const unit = donation.data?.data.unit;
  const open = ["REQUESTED", "RESERVED"].includes(claim.state);
  const actions = requester
    ? claim.state === "REQUESTED"
      ? ["WITHDRAW"]
      : claim.state === "RESERVED"
        ? ["CANCEL"]
        : []
    : donor
      ? claim.state === "REQUESTED"
        ? ["APPROVE", "REJECT", "CANCEL"]
        : claim.state === "RESERVED"
          ? ["REJECT", "CANCEL"]
          : []
      : [];
  const [selectedAction, setAction] = useState("");
  const action = actions.includes(selectedAction)
    ? selectedAction
    : (actions[0] ?? "");
  async function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const parsed = ClaimActionInputSchema.safeParse({
      action,
      reason: values.get("reason"),
      ...(action === "APPROVE" && { quantity: Number(values.get("quantity")) }),
    });
    if (!parsed.success) {
      operation.setError(inputError(parsed));
      return;
    }
    if (
      parsed.data.quantity !== undefined &&
      parsed.data.quantity > claim.requestedQuantity
    ) {
      operation.setError(
        "Approved quantity cannot exceed the requested quantity.",
      );
      return;
    }
    if (
      parsed.data.quantity !== undefined &&
      unit &&
      !["KG", "L"].includes(unit) &&
      !Number.isInteger(parsed.data.quantity)
    ) {
      operation.setError("Counted units require a whole number.");
      return;
    }
    if (
      await operation.run(
        () => rescueApi.claimAction(claim.id, parsed.data),
        "Claim updated. The status shown comes from the server.",
        reload,
      )
    )
      reload();
  }
  return (
    <>
      <header className="page-heading">
        <h1>Claim {claim.id.slice(0, 8)}</h1>
        <Status>{label(claim.state)}</Status>
      </header>
      <OperationFeedback {...operation} />
      {["QUARANTINED", "FAILED", "EXPIRED"].includes(claim.state) && (
        <Notice tone="error">
          This allocation is {label(claim.state).toLowerCase()}. Do not collect
          or redistribute the affected stock. Follow the participant safety
          instructions.
        </Notice>
      )}
      <dl className="panel operation-meta">
        <div>
          <dt>Requested</dt>
          <dd>
            {claim.requestedQuantity}
            {unit && ` ${unit}`}
          </dd>
        </div>
        <div>
          <dt>Allocated</dt>
          <dd>
            {claim.allocatedQuantity}
            {unit && ` ${unit}`}
          </dd>
        </div>
        <div>
          <dt>Reservation expiry</dt>
          <dd>{dateLabel(claim.reservationExpiry)}</dd>
        </div>
      </dl>
      <div className="actions">
        <Link href={`/donations/${claim.listingId}`}>Donation and unit</Link>
        {claim.needId && (
          <Link href={`/needs/${claim.needId}`}>Linked need</Link>
        )}
        {claim.taskId && (
          <Link className="button" href={`/portal/tasks/${claim.taskId}`}>
            Continue pickup or handover
          </Link>
        )}
        <Button variant="secondary" onClick={reload}>
          Refresh status
        </Button>
      </div>
      {claim.state === "REQUESTED" && (
        <Notice>
          This request is not a reservation. Availability is checked again when
          an authorized donor approves it.
        </Notice>
      )}
      {open && actions.length > 0 && (
        <form className="panel stack" onSubmit={update}>
          <h2>{requester ? "Manage your request" : "Donor review"}</h2>
          {!requester && (
            <p className="muted">
              Only an authorized donor can approve or reject this claim. The
              server checks your authority and the available quantity.
            </p>
          )}
          <Field label="Claim action">
            <select
              value={action}
              onChange={(event) => setAction(event.target.value)}
            >
              {actions.map((value) => (
                <option key={value} value={value}>
                  {label(value)}
                </option>
              ))}
            </select>
          </Field>
          {action === "APPROVE" && (
            <Field
              label="Quantity to approve"
              hint="A partial allocation is allowed. It cannot exceed the request or current available stock."
            >
              <input
                type="number"
                name="quantity"
                min="0.001"
                step="0.001"
                max={claim.requestedQuantity}
                defaultValue={claim.requestedQuantity}
                required
              />
            </Field>
          )}
          <Field label="Reason">
            <textarea name="reason" required minLength={3} maxLength={1000} />
          </Field>
          <Button type="submit" disabled={operation.busy}>
            {operation.busy ? "Updating…" : "Request claim update"}
          </Button>
        </form>
      )}
      {["PICKED_UP", "DELIVERED"].includes(claim.state) && (
        <Notice>
          Resources already in custody are not returned to available stock by
          cancelling. Use the linked task to record delivery, failure or a
          safety concern.
        </Notice>
      )}
      {donor && <BackupOptions claim={claim} reload={reload} />}
      <ReportForm targetType="CLAIM" targetId={claim.id} />
    </>
  );
}

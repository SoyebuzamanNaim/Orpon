"use client";

import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";
import { IdSchema, type ClaimDTO } from "@/contracts";
import {
  ReassignSchema,
  coordinationEndpoints,
} from "@/contracts/coordination";
import { Button, EmptyState, Field, Notice } from "@/components/ui";
import { requestEndpoint } from "@/lib/client/api";
import { useSession } from "@/lib/client/session";
import {
  FetchState,
  inputError,
  label,
  OperationFeedback,
  useOperation,
  useResource,
} from "./common";

export function BackupOptions({
  claim,
  reload,
}: {
  claim: ClaimDTO;
  reload: () => void;
}) {
  const [opened, setOpened] = useState(false);
  if (["PICKED_UP", "DELIVERED", "FAILED", "QUARANTINED"].includes(claim.state))
    return (
      <Notice>
        Resources affected by custody failure or quarantine cannot be released
        through recipient reassignment. For resources already picked up, an
        authorized administrator can record failed or quarantined custody
        disposition in{" "}
        <Link href="/portal/moderation">Safety and moderation</Link>.
      </Notice>
    );
  if (!["RESERVED", "EXPIRED", "CANCELLED"].includes(claim.state)) return null;
  return (
    <section className="panel stack">
      <h2>Backup and reassignment</h2>
      <p>
        Check other pending claims before replacing an uncollected reservation.
        Server checks still enforce eligibility, time, quantity and receiving
        capacity. Recalled or collected stock is never made available by this
        action.
      </p>
      {opened ? (
        <Candidates claimId={claim.id} reloadClaim={reload} />
      ) : (
        <Button variant="secondary" onClick={() => setOpened(true)}>
          Find eligible alternatives
        </Button>
      )}
    </section>
  );
}

function Candidates({
  claimId,
  reloadClaim,
}: {
  claimId: string;
  reloadClaim: () => void;
}) {
  const [cursor, setCursor] = useState<string | undefined>();
  const loader = useCallback(
    () =>
      requestEndpoint(coordinationEndpoints.claimAlternatives, {
        id: claimId,
        query: { limit: 20, cursor },
      }),
    [claimId, cursor],
  );
  const resource = useResource(loader);
  const operation = useOperation();
  async function choose(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const parsed = ReassignSchema.safeParse({
      action: "REASSIGN",
      candidateClaimId: values.get("candidateClaimId"),
      reason: values.get("reason"),
    });
    if (!parsed.success) {
      operation.setError(inputError(parsed));
      return;
    }
    if (parsed.data.action !== "REASSIGN") return;
    const payload = parsed.data;
    const candidate = resource.data?.data.find(
      (item) => item.id === payload.candidateClaimId,
    );
    if (!candidate || candidate.state !== "REQUESTED") {
      operation.setError(
        "This pending claim is no longer available. Refresh alternatives.",
      );
      return;
    }
    const result = await operation.run(
      () =>
        requestEndpoint(coordinationEndpoints.reassignClaim, {
          id: claimId,
          body: parsed.data,
        }),
      "Reassignment confirmed by the server.",
      () => {
        resource.reload();
        reloadClaim();
      },
    );
    if (result) {
      operation.setNotice(
        `Replacement claim ${result.data.id.slice(0, 8)} is ${label(result.data.state).toLowerCase()}.`,
      );
      reloadClaim();
    }
  }
  return (
    <>
      <OperationFeedback {...operation} />
      <FetchState {...resource} retry={resource.reload}>
        {resource.data?.data.length ? (
          <ul className="record-list">
            {resource.data.data.map((candidate) => (
              <li key={candidate.id} className="stack">
                <h3>Pending claim {candidate.id.slice(0, 8)}</h3>
                {candidate.recommendation && <ul>{candidate.recommendation.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>}
                <p>
                  {candidate.requestedQuantity} requested. Final quantity and
                  eligibility are checked by the server.
                </p>
                {candidate.state === "REQUESTED" && (
                  <form className="stack" onSubmit={choose}>
                    <input
                      type="hidden"
                      name="candidateClaimId"
                      value={candidate.id}
                    />
                    <Field
                      label={`Reason to select claim ${candidate.id.slice(0, 8)}`}
                    >
                      <textarea
                        name="reason"
                        required
                        minLength={3}
                        maxLength={1000}
                      />
                    </Field>
                    <Button type="submit" disabled={operation.busy}>
                      Request reassignment
                    </Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No eligible alternatives returned">
            <p>Check the current task status and receiving capacity.</p>
          </EmptyState>
        )}
        {resource.data?.meta.nextCursor && (
          <Button
            variant="secondary"
            onClick={() => {
              setCursor(resource.data?.meta.nextCursor ?? undefined);
              resource.reload();
            }}
          >
            Next alternatives
          </Button>
        )}
      </FetchState>
    </>
  );
}

export function CustodyDisposition() {
  const { session } = useSession();
  const operation = useOperation();
  if (!session?.roles.includes("ADMIN")) return null;
  async function record(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const id = IdSchema.safeParse(values.get("claimId"));
    if (!id.success) {
      operation.setError("Enter a valid allocation or claim reference.");
      return;
    }
    const parsed = ReassignSchema.safeParse({
      action: "DISPOSITION",
      disposition: values.get("disposition"),
      reason: values.get("reason"),
    });
    if (!parsed.success) {
      operation.setError(inputError(parsed));
      return;
    }
    const result = await operation.run(
      () =>
        requestEndpoint(coordinationEndpoints.reassignClaim, {
          id: id.data,
          body: parsed.data,
        }),
      "Custody disposition recorded. Stock remains unavailable for new claims.",
    );
    if (result)
      operation.setNotice(
        `Disposition recorded. Allocation state: ${label(result.data.state)}. This does not return stock to availability.`,
      );
  }
  return (
    <form className="panel stack" onSubmit={record}>
      <h2>Failed or quarantined custody disposition</h2>
      <p>
        Only an authorized administrator may record disposition for resources
        that were already picked up and then failed or entered quarantine. Food
        also requires trained review permission.
      </p>
      <OperationFeedback {...operation} />
      <Field label="Custody allocation reference">
        <input name="claimId" required />
      </Field>
      <Field label="Custody disposition">
        <select name="disposition">
          <option value="RETAIN_QUARANTINE">Retain quarantine</option>
          <option value="DISPOSE">Dispose</option>
          <option value="RETURN_TO_DONOR">
            Return to donor under instructions
          </option>
        </select>
      </Field>
      <Field label="Custody decision reason">
        <textarea name="reason" required minLength={3} maxLength={1000} />
      </Field>
      <Button type="submit" variant="danger" disabled={operation.busy}>
        {operation.busy ? "Recording…" : "Record custody disposition"}
      </Button>
    </form>
  );
}

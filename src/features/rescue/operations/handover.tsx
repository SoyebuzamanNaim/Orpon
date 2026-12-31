"use client";

import { PageHeading } from "@/components/page-heading";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { RedeemInputSchema, TokenSchema, type TaskDTO } from "@/contracts";
import { Button, Field, Notice, Status } from "@/components/ui";
import { ApiRequestError } from "@/lib/client/api";
import { rescueApi } from "@/lib/client/rescue-api";
import { useSession } from "@/lib/client/session";
import { HandoverQr, ScanHandoverCode } from "@/components/handover-code";
import {
  dateLabel,
  FetchState,
  inputError,
  label,
  OperationFeedback,
  useOperation,
  useResource,
} from "./common";

export function Handover({ id }: { id: string }) {
  const { session, activeOrganizationId } = useSession();
  const loader = useCallback(() => rescueApi.getTask(id), [id]);
  const resource = useResource(loader);
  const revalidate = resource.revalidate;
  useEffect(() => {
    const timer = window.setInterval(revalidate, 10_000);
    window.addEventListener("focus", revalidate);
    window.addEventListener("online", revalidate);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", revalidate);
      window.removeEventListener("online", revalidate);
    };
  }, [revalidate]);
  return (
    <section className="stack">
      <PageHeading icon="check" title={<> Confirm handover </>}>
        <p>
          A PIN is short-lived, valid for one handover stage and checked against
          the signed-in participant.
        </p>
      </PageHeading>
      <Link href={`/portal/tasks/${id}`}>Back to task</Link>
      <FetchState {...resource} retry={resource.reload}>
        {resource.data && (
          <HandoverForm
            key={`${id}-${resource.data.data.stage}-${resource.data.data.eligibleActions.join(",")}-${session?.userId}-${activeOrganizationId}`}
            task={resource.data.data}
            reload={resource.reload}
            revalidate={resource.revalidate}
          />
        )}
      </FetchState>
    </section>
  );
}

function HandoverForm({
  task,
  reload,
  revalidate,
}: {
  task: TaskDTO;
  reload: () => void;
  revalidate: () => void;
}) {
  const [stage, setStage] = useState<"PICKUP" | "RECEIPT">(
    ["PICKED_UP", "DELIVERED"].includes(task.stage) ? "RECEIPT" : "PICKUP",
  );
  const [token, setToken] = useState<z.infer<typeof TokenSchema> | null>(null);
  const [enteredToken, setEnteredToken] = useState("");
  const [now, setNow] = useState(0);
  const operation = useOperation();
  useEffect(() => {
    if (!token) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [token]);
  const terminal = [
    "CONFIRMED",
    "CANCELLED",
    "EXPIRED",
    "QUARANTINED",
    "FAILED",
  ].includes(task.stage);
  const tokenExpired = token ? Date.parse(token.expiresAt) <= now : false;
  async function issue() {
    setToken(null);
    const result = await operation.run(
      () =>
        rescueApi.handoverToken(task.id, { stage }).catch((cause: unknown) => {
          if (cause instanceof ApiRequestError && cause.status === 410) {
            throw new ApiRequestError(
              "Handover PIN cannot be issued yet or has expired. Check that the scheduled collection window is open and the reservation has not expired.",
              cause.code,
              cause.fieldErrors,
              cause.status,
            );
          }
          throw cause;
        }),
      "PIN issued. Share it only with the authorized handover participant.",
      revalidate,
    );
    if (result) {
      if (result.data.stage !== stage) {
        operation.setError(
          "The server returned a PIN for a different handover stage. Refresh the task before continuing.",
        );
        return;
      }
      setToken(result.data);
      setNow(Date.now());
    }
  }
  async function redeem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const parsed = RedeemInputSchema.safeParse({
      stage,
      token: values.get("token"),
      safetyConfirmed: values.get("safetyConfirmed") === "on",
    });
    if (!parsed.success) {
      operation.setError(inputError(parsed));
      return;
    }
    const result = await operation.run(
      () =>
        rescueApi.redeemHandover(task.id, parsed.data).catch((cause: unknown) => {
          if (cause instanceof ApiRequestError && cause.status === 410) {
            throw new ApiRequestError(
              "Handover PIN cannot be redeemed yet or has expired. Check that the scheduled collection window is open and the reservation has not expired.",
              cause.code,
              cause.fieldErrors,
              cause.status,
            );
          }
          throw cause;
        }),
      "Handover confirmed by the server.",
      () => {
        setToken(null);
        setEnteredToken("");
        form.reset();
        revalidate();
      },
    );
    if (result) {
      setToken(null);
      setEnteredToken("");
      form.reset();
      reload();
    }
  }
  if (terminal)
    return (
      <Notice tone={task.stage === "QUARANTINED" ? "error" : "info"}>
        This task is {label(task.stage).toLowerCase()}. Handover PINs cannot be
        used here.
      </Notice>
    );
  return (
    <>
      <div className="actions">
        <Status>{task.stage === "ASSIGNED" && task.schedule ? "Scheduled" : label(task.stage)}</Status>
        <Status>{label(task.method)}</Status>
      </div>
      <OperationFeedback {...operation} />
      <p className="field-hint">
        Single-use PINs are checked per participant and stage. They never
        override expiry, recall or failed safety checks.
      </p>
      <Field label="Handover stage">
        <select
          value={stage}
          disabled={operation.busy}
          onChange={(event) => {
            setStage(event.target.value === "RECEIPT" ? "RECEIPT" : "PICKUP");
            setToken(null);
            setEnteredToken("");
            operation.setError("");
            operation.setNotice("");
          }}
        >
          <option
            value="PICKUP"
            disabled={["PICKED_UP", "DELIVERED"].includes(task.stage)}
          >
            Pickup
          </option>
          <option
            value="RECEIPT"
            disabled={!["PICKED_UP", "DELIVERED"].includes(task.stage)}
          >
            Receiver confirmation
          </option>
        </select>
      </Field>
      <section className="panel stack">
        <h2>Issue a PIN</h2>
        <p>
          The server verifies that you may issue a PIN for this stage. The PIN
          stays in this screen only and is never saved to browser storage.
        </p>
        <Button onClick={() => void issue()} disabled={operation.busy}>
          {operation.busy ? "Requesting…" : "Request handover PIN"}
        </Button>
        {token && (
          <div className="stack">
            {tokenExpired ? (
              <Notice tone="error">
                This PIN has expired. Request a new PIN after checking the
                current task status.
              </Notice>
            ) : (
              <>
                <p
                  className="operation-token"
                  aria-label={`Handover PIN ${token.token.split("").join(" ")}`}
                >
                  {token.token}
                </p>
                <HandoverQr
                  token={token.token}
                  label="Single-use handover QR code"
                />
                <p>Expires {dateLabel(token.expiresAt)}</p>
              </>
            )}
            <Button variant="secondary" onClick={() => setToken(null)}>
              Hide PIN
            </Button>
          </div>
        )}
      </section>
      <form key={stage} className="panel stack" onSubmit={redeem}>
        <h2>Enter a handover PIN</h2>
        <p>
          Use the eight-digit PIN supplied by the authorized participant. Manual
          PIN entry works without camera access.
        </p>
        <ScanHandoverCode key={stage} onScan={setEnteredToken} />
        <Field label="Eight-digit PIN">
          <input
            name="token"
            inputMode="numeric"
            autoComplete="off"
            pattern="[0-9]{8}"
            minLength={8}
            maxLength={8}
            required
            value={enteredToken}
            onChange={(event) => setEnteredToken(event.target.value)}
          />
        </Field>
        <label className="operation-checkbox">
          <input type="checkbox" name="safetyConfirmed" required />I have
          completed the current stage’s safety checks. The resources are not
          expired, recalled, damaged or of unknown condition.
        </label>
        <Button type="submit" disabled={operation.busy}>
          {operation.busy ? "Checking…" : "Verify PIN and confirm stage"}
        </Button>
      </form>
      <Button
        variant="secondary"
        onClick={() => {
          setToken(null);
          setEnteredToken("");
          reload();
        }}
      >
        Refresh task and clear PIN
      </Button>
    </>
  );
}

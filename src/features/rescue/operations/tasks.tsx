"use client";

import { PageHeading } from "@/components/page-heading";

import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";
import { TaskActionInputSchema, type TaskDTO } from "@/contracts";
import { Button, EmptyState, Field, Notice, Status } from "@/components/ui";
import { ApiRequestError } from "@/lib/client/api";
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
  utc,
} from "./common";

export function TasksList() {
  const { session } = useSession();
  const [available, setAvailable] = useState(false);
  const [cursor, setCursor] = useState<string | undefined>();
  const loader = useCallback(
    () =>
      rescueApi.listTasks({
        limit: 20,
        cursor,
        available: available ? "true" : "false",
      }),
    [cursor, available],
  );
  const resource = useResource(loader);
  return (
    <section className="stack">
      <PageHeading icon="volunteer" title={<> Pickup and delivery </>}>
        <p>
          Coordinate self-pickup or volunteer assistance, then record separate
          pickup, delivery and receiver confirmation.
        </p>
      </PageHeading>
      <div className="operation-filter">
        <Button
          variant={available ? "secondary" : "primary"}
          aria-pressed={!available}
          onClick={() => {
            setAvailable(false);
            setCursor(undefined);
            resource.reload();
          }}
        >
          Your tasks
        </Button>
        {session?.roles.includes("VOLUNTEER") && (
          <Button
            variant={available ? "primary" : "secondary"}
            aria-pressed={available}
            onClick={() => {
              setAvailable(true);
              setCursor(undefined);
              resource.reload();
            }}
          >
            Available volunteer tasks
          </Button>
        )}
        <Button variant="secondary" onClick={resource.reload}>
          Refresh status
        </Button>
      </div>
      <FetchState {...resource} retry={resource.reload}>
        {resource.data?.data.length ? (
          <ul className="record-list">
            {resource.data.data.map((task) => (
              <li className="panel" key={task.id}>
                <div className="actions">
                  <h2>
                    <Link href={`/portal/tasks/${task.id}`}>
                      {task.pickupPoint.name}
                    </Link>
                  </h2>
                  <Status>
                    {task.stage === "ASSIGNED" && task.schedule
                      ? "Scheduled"
                      : label(task.stage)}
                  </Status>
                </div>
                <p>
                  {label(task.method)} in {task.pickupPoint.area}
                </p>
                {task.method === "VOLUNTEER" && task.serviceArea && (
                  <p>Availability service area: {task.serviceArea}</p>
                )}
                <p className="muted">
                  {task.schedule
                    ? `${dateLabel(task.schedule.start)} to ${dateLabel(task.schedule.end)}`
                    : "No collection time scheduled yet."}
                </p>
                <Link href={`/portal/tasks/${task.id}`}>
                  View task and authorized actions
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title={available ? "No eligible tasks available" : "No tasks yet"}
          >
            <p>
              {available
                ? "Availability, capacity, timing and food-handling qualifications affect which tasks you can accept."
                : "An approved claim creates the pickup and delivery task."}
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

export function TaskDetail({ id }: { id: string }) {
  const loader = useCallback(() => rescueApi.getTask(id), [id]);
  const resource = useResource(loader);
  const { session } = useSession();
  return (
    <section className="stack">
      <Link href="/portal/tasks">Back to pickup and delivery</Link>
      <FetchState {...resource} retry={resource.reload}>
        {resource.data && (
          <TaskRecord
            key={`${id}-${resource.data.data.stage}-${session?.userId}`}
            task={resource.data.data}
            reload={resource.reload}
            revalidate={resource.revalidate}
          />
        )}
      </FetchState>
    </section>
  );
}

function TaskRecord({
  task,
  reload,
  revalidate,
}: {
  task: TaskDTO;
  reload: () => void;
  revalidate: () => void;
}) {
  const operation = useOperation();
  // The implementation deliberately rejects direct confirmation actions:
  // custody confirmation goes through the actor-bound PIN endpoint instead.
  const validActions = task.eligibleActions.filter(
    (action) =>
      !["CONFIRM_PICKUP", "CONFIRM_RECEIPT"].includes(action) &&
      TaskActionInputSchema.shape.action.safeParse(action).success,
  );
  const tokenActions = task.eligibleActions.filter((action) =>
    /^(ISSUE|REDEEM)_(PICKUP|RECEIPT)_TOKEN$/.test(action),
  );
  const [action, setAction] = useState(validActions[0] ?? "");
  const safetyAction = [
    "CONFIRM_PICKUP",
    "MARK_DELIVERED",
    "CONFIRM_RECEIPT",
  ].includes(action);
  const terminal = [
    "CONFIRMED",
    "CANCELLED",
    "EXPIRED",
    "QUARANTINED",
    "FAILED",
  ].includes(task.stage);
  async function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const parsed = TaskActionInputSchema.safeParse({
      action,
      reason: String(values.get("reason") ?? "").trim() || undefined,
      ...(action === "SCHEDULE" && {
        schedule: {
          start: utc(values.get("start")),
          end: utc(values.get("end")),
        },
      }),
      ...(safetyAction && {
        safetyConfirmed: values.get("safetyConfirmed") === "on",
      }),
    });
    if (!parsed.success) {
      operation.setError(inputError(parsed));
      return;
    }
    if (!task.eligibleActions.includes(action)) {
      operation.setError(
        "This action is no longer available. Refresh the task.",
      );
      reload();
      return;
    }
    if (
      parsed.data.schedule &&
      (Date.parse(parsed.data.schedule.end) <=
        Date.parse(parsed.data.schedule.start) ||
        Date.parse(parsed.data.schedule.end) <= Date.now())
    ) {
      operation.setError(
        "Choose a collection window whose end follows its start and is in the future.",
      );
      return;
    }
    if (safetyAction && !parsed.data.safetyConfirmed) {
      operation.setError(
        "Confirm the handover safety checks before continuing.",
      );
      return;
    }
    if (
      ["FAIL", "REJECT"].includes(action) &&
      (parsed.data.reason?.length ?? 0) < 3
    ) {
      operation.setError(
        "Describe why the collection or delivery cannot continue.",
      );
      return;
    }
    if (
      await operation.run(
        () =>
          rescueApi.taskAction(task.id, parsed.data).catch((cause: unknown) => {
            if (cause instanceof ApiRequestError && cause.status === 410) {
              throw new ApiRequestError(
                action === "SCHEDULE"
                  ? "The selected time is outside the allowed collection or reservation window. Choose a future window within the donation's pickup hours and before reservation expiry."
                  : "This task or reservation window has expired. Refresh the task to see the latest status.",
                cause.code,
                cause.fieldErrors,
                cause.status,
              );
            }
            throw cause;
          }),
        "Task updated from the server.",
        revalidate,
      )
    )
      revalidate();
  }
  return (
    <>
      <header className="page-heading">
        <h1>{task.pickupPoint.name}</h1>
        <div className="actions">
          <Status>
            {task.stage === "ASSIGNED" && task.schedule
              ? "Scheduled"
              : label(task.stage)}
          </Status>
          <Status>{label(task.method)}</Status>
        </div>
      </header>
      <OperationFeedback {...operation} />
      {task.stage === "QUARANTINED" && (
        <Notice tone="error">
          This task is quarantined. Stop collection and delivery. Keep affected
          stock separate and report its disposition through the authorized
          incident process.
        </Notice>
      )}
      <dl className="panel operation-meta">
        {task.method === "VOLUNTEER" && task.serviceArea && (
          <div>
            <dt>Availability service area</dt>
            <dd>{task.serviceArea}</dd>
          </div>
        )}
        <div>
          <dt>Pickup area</dt>
          <dd>{task.pickupPoint.area}</dd>
        </div>
        <div>
          <dt>Collection starts</dt>
          <dd>{dateLabel(task.schedule?.start ?? null)}</dd>
        </div>
        <div>
          <dt>Collection ends</dt>
          <dd>{dateLabel(task.schedule?.end ?? null)}</dd>
        </div>
      </dl>
      <p className="field-hint">
        Pickup details are visible only to authorized task participants.
      </p>
      <details className="panel">
        <summary>How handover works</summary>
        <ol className="operation-steps">
          <li>Reserve and schedule the resources.</li>
          <li>The eligible collector checks the batch and confirms pickup.</li>
          <li>Record delivery; the receiver independently confirms receipt.</li>
        </ol>
      </details>
      {!terminal && (
        <div className="stack">
          {tokenActions.length > 0 && (
            <p>
              Available handover actions: {tokenActions.map(label).join(", ")}.
            </p>
          )}
          <Link
            className="button secondary"
            href={`/portal/handover/${task.id}`}
          >
            Use handover PIN
          </Link>
        </div>
      )}
      {task.stage === "CONFIRMED" && (
        <Link
          className="button secondary"
          href={`/portal/receipts?allocationId=${encodeURIComponent(task.allocationId)}`}
        >
          View handover receipt
        </Link>
      )}
      <Button variant="secondary" onClick={reload}>
        Refresh current task
      </Button>
      {!terminal && validActions.length > 0 ? (
        <form onSubmit={update} className="panel stack">
          <h2>Available actions</h2>
          <p className="muted">
            These actions are supplied for your account by the server.
            Eligibility, timing and custody are checked again when you continue.
          </p>
          <Field label="Task action">
            <select
              value={action}
              onChange={(event) => setAction(event.target.value)}
            >
              {validActions.map((value) => (
                <option value={value} key={value}>
                  {label(value)}
                </option>
              ))}
            </select>
          </Field>
          {action === "SCHEDULE" && (
            <div className="stack">
              <div className="form-grid">
                <Field label="Collection starts">
                  <input name="start" type="datetime-local" required />
                </Field>
                <Field label="Collection ends">
                  <input name="end" type="datetime-local" required />
                </Field>
              </div>
              <p className="muted">
                Choose a future window inside the donation&rsquo;s pickup hours
                and before the claim reservation expires.
              </p>
            </div>
          )}
          <Field
            label={
              action === "FAIL" || action === "REJECT"
                ? "Failure or rejection reason"
                : "Action note"
            }
          >
            <textarea
              name="reason"
              minLength={3}
              maxLength={1000}
              required={["FAIL", "REJECT"].includes(action)}
            />
          </Field>
          {safetyAction && (
            <label className="operation-checkbox">
              <input name="safetyConfirmed" type="checkbox" required />I have
              checked the batch, packaging, condition and current handover
              instructions. There is no known recall or safety concern.
            </label>
          )}
          {["FAIL", "REJECT"].includes(action) && (
            <Notice>
              Stock already picked up must remain traceable. A failure must not
              make it available for another claim automatically.
            </Notice>
          )}
          <Button
            type="submit"
            variant={["FAIL", "REJECT"].includes(action) ? "danger" : "primary"}
            disabled={operation.busy}
          >
            {operation.busy ? "Updating…" : "Confirm task action"}
          </Button>
        </form>
      ) : (
        <Notice>
          {terminal
            ? "This task has reached its current final state. Refresh to check for any authorized follow-up."
            : tokenActions.length
              ? "Use the handover screen for the available PIN action. Separate participant confirmation is required."
              : "No direct task actions are currently authorized for your account. Refresh if another participant has updated the task."}
        </Notice>
      )}
      <ReportForm targetType="TASK" targetId={task.id} />
    </>
  );
}

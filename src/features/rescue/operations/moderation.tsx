"use client";

import { PageHeading } from "@/components/page-heading";

import { useCallback, useState, type FormEvent } from "react";
import { z } from "zod";
import {
  FoodReviewInputSchema,
  IdSchema,
  IncidentInputSchema,
  IncidentSchema,
  RecallInputSchema,
  ReportDecisionSchema,
  ReportSchema,
} from "@/contracts";
import { Button, EmptyState, Field, Notice, Status } from "@/components/ui";
import { rescueApi } from "@/lib/client/rescue-api";
import { useSession } from "@/lib/client/session";
import {
  FetchState,
  inputError,
  label,
  OperationFeedback,
  useOperation,
  useResource,
} from "./common";
import {
  FoodReviewQueue,
  ConversationReports,
  AllocationPolicy,
  ActivityHistory,
} from "@/features/community/completion";
import { CustodyDisposition } from "./backups";

export function Moderation() {
  const { session } = useSession();
  const canModerate = Boolean(session?.capabilities.includes("USER_MODERATE"));
  const canReview = Boolean(session?.capabilities.includes("FOOD_REVIEW"));
  return (
    <section className="stack">
      <PageHeading icon="shield" title={<> Reports and food incidents </>}>
        <p>
          Review reported concerns and record food-batch quarantine, recall and
          disposition. Verification of an account is not a food-safety
          certificate.
        </p>
      </PageHeading>
      {!canModerate && !canReview ? (
        <Notice>
          Your current account does not have moderation or trained food-review
          permissions.
        </Notice>
      ) : (
        <>
          {canModerate && (
            <>
              <ReportQueue />
              <ConversationReports />
              <AllocationPolicy editable />
              <ActivityHistory admin />
            </>
          )}
          {canReview && <FoodReviewQueue />}
          {(canReview || canModerate) && (
            <>
              <FoodReview />
              <IncidentManager />
              <CustodyDisposition />
              <IncidentQueue />
            </>
          )}
        </>
      )}
    </section>
  );
}

function ReportQueue() {
  const [cursor, setCursor] = useState<string | undefined>();
  const loader = useCallback(
    () => rescueApi.listReports({ limit: 20, cursor }),
    [cursor],
  );
  const resource = useResource(loader);
  return (
    <section className="stack">
      <h2>Reported concerns</h2>
      <FetchState {...resource} retry={resource.reload}>
        {resource.data?.data.length ? (
          resource.data.data.map((report) => (
            <ReportReview
              key={`${report.id}-${report.state}`}
              report={report}
              reload={resource.reload}
            />
          ))
        ) : (
          <EmptyState title="No reports to review" />
        )}
        {resource.data?.meta.nextCursor && (
          <Button
            variant="secondary"
            onClick={() => {
              setCursor(resource.data?.meta.nextCursor ?? undefined);
              resource.reload();
            }}
          >
            Next reports
          </Button>
        )}
      </FetchState>
    </section>
  );
}

function ReportReview({
  report,
  reload,
}: {
  report: z.infer<typeof ReportSchema>;
  reload: () => void;
}) {
  const operation = useOperation();
  async function decide(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const parsed = ReportDecisionSchema.safeParse({
      action: values.get("action"),
      reason: values.get("reason"),
    });
    if (!parsed.success) {
      operation.setError(inputError(parsed));
      return;
    }
    if (
      await operation.run(
        () => rescueApi.decideReport(report.id, parsed.data),
        "Report decision recorded.",
        reload,
      )
    )
      reload();
  }
  return (
    <article className="panel stack">
      <div className="actions">
        <h3>{label(report.category)} concern</h3>
        <Status>{label(report.state)}</Status>
      </div>
      <p className="operation-reason">{report.reason}</p>
      <p className="operation-record-id">
        {label(report.targetType)} reference: {report.targetId}
      </p>
      {report.decisionReason && <p>Decision: {report.decisionReason}</p>}
      <OperationFeedback {...operation} />
      {report.state !== "CLOSED" && (
        <form className="stack" onSubmit={decide}>
          <Field label="Report decision">
            <select name="action">
              <option value="MODERATE">Record moderation</option>
              <option value="CLOSE">Close report</option>
              <option value="SUSPEND">Request suspension</option>
            </select>
          </Field>
          <Field label="Decision reason">
            <textarea name="reason" required minLength={3} maxLength={1000} />
          </Field>
          <Button type="submit" disabled={operation.busy}>
            Record decision
          </Button>
        </form>
      )}
    </article>
  );
}

function FoodReview() {
  const { session } = useSession();
  const operation = useOperation();
  async function decide(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const id = IdSchema.safeParse(values.get("listingId"));
    const parsed = FoodReviewInputSchema.safeParse({
      decision: values.get("decision"),
      reason: values.get("reason"),
    });
    if (!id.success) {
      operation.setError("Enter a valid listing reference.");
      return;
    }
    if (!parsed.success) {
      operation.setError(inputError(parsed));
      return;
    }
    const result = await operation.run(
      () => rescueApi.reviewFood(id.data, parsed.data),
      "Food review recorded. Approval is not a guarantee of safe food.",
    );
    if (result)
      operation.setNotice(
        `Food review recorded. Listing status: ${label(result.data.status)}. Approval is not a food-safety guarantee.`,
      );
  }
  if (!session?.capabilities.includes("FOOD_REVIEW")) return null;
  return (
    <form className="panel stack" onSubmit={decide}>
      <h2>Trained food review</h2>
      <p>
        Review the listing’s actual source, ingredients, allergens, storage
        history, packaging and time window before recording a decision.
      </p>
      <OperationFeedback {...operation} />
      <Field label="Listing reference">
        <input name="listingId" required />
      </Field>
      <Field label="Food review decision">
        <select name="decision">
          <option value="REJECT">Reject</option>
          <option value="APPROVE">Approve review</option>
        </select>
      </Field>
      <Field label="Review reason">
        <textarea name="reason" required minLength={3} maxLength={1000} />
      </Field>
      <Button type="submit" disabled={operation.busy}>
        Record food review
      </Button>
    </form>
  );
}

function IncidentManager() {
  const operation = useOperation();
  const [mode, setMode] = useState("INCIDENT");
  async function act(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const id = IdSchema.safeParse(values.get("batchId"));
    if (!id.success) {
      operation.setError("Enter a valid food-batch reference.");
      return;
    }
    if (mode === "INCIDENT") {
      const parsed = IncidentInputSchema.safeParse({
        reason: values.get("reason"),
      });
      if (!parsed.success) {
        operation.setError(inputError(parsed));
        return;
      }
      const result = await operation.run(
        () => rescueApi.createIncident(id.data, parsed.data),
        "Incident recorded. Keep the affected stock separate and follow current instructions.",
      );
      if (result)
        operation.setNotice(
          `Incident recorded. Batch state: ${label(result.data.state)}.`,
        );
    } else {
      const parsed = RecallInputSchema.safeParse({
        action: mode,
        reason: values.get("reason"),
        ...(mode === "RESOLVE" && { disposition: values.get("disposition") }),
      });
      if (!parsed.success) {
        operation.setError(inputError(parsed));
        return;
      }
      const result = await operation.run(
        () => rescueApi.recallBatch(id.data, parsed.data),
        "Batch action recorded. Resolution does not return recalled stock to available inventory.",
      );
      if (result)
        operation.setNotice(
          `Batch state: ${label(result.data.state)}. Resolution does not return recalled stock to available inventory.`,
        );
    }
  }
  return (
    <form className="panel stack" onSubmit={act}>
      <h2>Food-batch incident and recall</h2>
      <Notice tone="error">
        Quarantined or recalled resources must not be collected or
        redistributed. Record the authorized disposition; never use a resolved
        incident as permission to republish stock.
      </Notice>
      <OperationFeedback {...operation} />
      <Field label="Food-batch reference">
        <input name="batchId" required />
      </Field>
      <Field label="Batch action">
        <select value={mode} onChange={(event) => setMode(event.target.value)}>
          <option value="INCIDENT">Report an incident</option>
          <option value="QUARANTINE">Quarantine batch</option>
          <option value="RECALL">Recall entire batch</option>
          <option value="RESOLVE">Record incident resolution</option>
        </select>
      </Field>
      <Field label="Incident or action reason">
        <textarea name="reason" required minLength={3} maxLength={1000} />
      </Field>
      {mode === "RESOLVE" && (
        <Field label="Disposition">
          <select name="disposition">
            <option value="RETAIN_QUARANTINE">Retain quarantine</option>
            <option value="DISPOSE">Dispose</option>
            <option value="RETURN_TO_DONOR">
              Return to donor under instructions
            </option>
          </select>
        </Field>
      )}
      <Button type="submit" variant="danger" disabled={operation.busy}>
        {operation.busy ? "Recording…" : "Request batch action"}
      </Button>
    </form>
  );
}

function IncidentQueue() {
  const [cursor, setCursor] = useState<string | undefined>();
  const loader = useCallback(
    () => rescueApi.listIncidents({ limit: 20, cursor }),
    [cursor],
  );
  const resource = useResource(loader);
  return (
    <section className="stack">
      <h2>Food incidents</h2>
      <Button variant="secondary" onClick={resource.reload}>
        Refresh incidents
      </Button>
      <FetchState {...resource} retry={resource.reload}>
        {resource.data?.data.length ? (
          <ul className="record-list">
            {resource.data.data.map(
              (incident: z.infer<typeof IncidentSchema>) => (
                <li className="panel" key={incident.id}>
                  <Status>{label(incident.state)}</Status>
                  <p className="operation-reason">{incident.reason}</p>
                  <p className="operation-record-id">
                    Batch: {incident.batchId}
                  </p>
                  {incident.disposition && (
                    <p>Disposition: {label(incident.disposition)}</p>
                  )}
                </li>
              ),
            )}
          </ul>
        ) : (
          <EmptyState title="No food incidents returned" />
        )}
        {resource.data?.meta.nextCursor && (
          <Button
            variant="secondary"
            onClick={() => {
              setCursor(resource.data?.meta.nextCursor ?? undefined);
              resource.reload();
            }}
          >
            Next incidents
          </Button>
        )}
      </FetchState>
    </section>
  );
}

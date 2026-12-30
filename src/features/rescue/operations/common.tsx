"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { z } from "zod";
import { Button, Field, LoadingState, Notice } from "@/components/ui";
import { ApiRequestError, describeError } from "@/lib/client/api";
import { rescueApi } from "@/lib/client/rescue-api";
import { ReportInputSchema } from "@/contracts";
import "./operations.css";

export function label(value: string) {
  return value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^./, (first) => first.toUpperCase());
}
export function dateLabel(value: string | null) {
  if (!value) return "Not scheduled";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Time unavailable"
    : date.toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      });
}
export function utc(value: FormDataEntryValue | null) {
  const date = new Date(String(value ?? ""));
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}
export function localTime(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}
export function inputError(result: z.ZodSafeParseError<unknown>) {
  return result.error.issues
    .map((issue) => `${issue.path.join(" · ") || "Form"}: ${issue.message}`)
    .join(" ");
}
export function operationError(cause: unknown) {
  if (
    cause instanceof ApiRequestError &&
    [404, 405, 501, 503].includes(cause.status)
  ) {
    return "This service is not available yet, or this record cannot be accessed. No change has been confirmed. Try again later.";
  }
  return describeError(cause);
}

export function useResource<T>(load: () => Promise<T>) {
  const [result, setResult] = useState<{
    loader: () => Promise<T>;
    data: T | null;
    error: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let current = true;
    load()
      .then((value) => {
        if (current) setResult({ loader: load, data: value, error: "" });
      })
      .catch((cause: unknown) => {
        if (current)
          setResult({ loader: load, data: null, error: operationError(cause) });
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [load, revision]);
  const reload = useCallback(() => {
    setLoading(true);
    setResult(null);
    setRevision((value) => value + 1);
  }, []);
  const revalidate = useCallback(() => setRevision((value) => value + 1), []);
  const current = result?.loader === load;
  return {
    data: current ? result.data : null,
    loading: loading || !current,
    error: current ? result.error : "",
    reload,
    revalidate,
  };
}

export function useOperation() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  async function run<T>(
    operation: () => Promise<T>,
    successMessage: string,
    reconcile?: () => void,
  ): Promise<T | null> {
    if (lock.current) return null;
    lock.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const value = await operation();
      setNotice(successMessage);
      return value;
    } catch (cause) {
      setError(operationError(cause));
      if (
        cause instanceof ApiRequestError &&
        ["CONFLICT", "EXPIRED", "INELIGIBLE"].includes(cause.code)
      )
        reconcile?.();
      return null;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { busy, error, notice, setError, setNotice, run };
}

export function FetchState({
  loading,
  error,
  retry,
  children,
}: {
  loading: boolean;
  error: string;
  retry: () => void;
  children: ReactNode;
}) {
  if (loading) return <LoadingState />;
  if (error)
    return (
      <div className="stack">
        <Notice tone="error">{error}</Notice>
        <Button variant="secondary" onClick={retry}>
          Try again
        </Button>
      </div>
    );
  return <>{children}</>;
}
export function OperationFeedback({
  error,
  notice,
}: {
  error: string;
  notice: string;
}) {
  return (
    <>
      {error && <Notice tone="error">{error}</Notice>}
      {notice && <Notice tone="success">{notice}</Notice>}
    </>
  );
}

export function ReportForm({
  targetType,
  targetId,
}: {
  targetType: "LISTING" | "CLAIM" | "TASK";
  targetId: string;
}) {
  const operation = useOperation();
  async function report(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const parsed = ReportInputSchema.safeParse({
      targetType,
      targetId,
      category: values.get("category"),
      reason: values.get("reason"),
    });
    if (!parsed.success) {
      operation.setError(inputError(parsed));
      return;
    }
    const result = await operation.run(
      () => rescueApi.createReport(parsed.data),
      "Report received. Reporting does not confirm that an incident is resolved.",
    );
    if (result) form.reset();
  }
  return (
    <details className="panel operation-report">
      <summary>Report a concern</summary>
      <form className="stack" onSubmit={report}>
        <p>
          Describe the issue without including private addresses or personal
          documents.
        </p>
        <OperationFeedback {...operation} />
        <Field label="Concern category">
          <select name="category">
            <option value="SAFETY">Safety</option>
            <option value="ABUSE">Abuse</option>
            <option value="NO_SHOW">No show</option>
            <option value="OTHER">Other</option>
          </select>
        </Field>
        <Field label="What happened?">
          <textarea name="reason" required minLength={3} maxLength={1000} />
        </Field>
        <Button type="submit" disabled={operation.busy}>
          {operation.busy ? "Sending…" : "Send report"}
        </Button>
      </form>
    </details>
  );
}

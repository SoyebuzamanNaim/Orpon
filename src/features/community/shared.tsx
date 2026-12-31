"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { z } from "zod";
import { PageHeading } from "@/components/page-heading";
import type { ProductIconName } from "@/components/product-icon";
import {
  Button,
  EmptyState,
  Field,
  LoadingState,
  Notice,
} from "@/components/ui";
import { ApiRequestError, describeError } from "@/lib/client/api";
import { communityGet, communityWrite } from "@/lib/client/community-api";
import { useSession } from "@/lib/client/session";
import "./community.css";

export const reasonSchema = z.string().trim().min(3).max(1000);
export const actionSchema = z.object({
  action: z.string().min(1),
  reason: reasonSchema,
});
export const readable = (value: string) =>
  value.replaceAll("_", " ").toLowerCase();
export const dateText = (value: string) =>
  new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
export const toUtc = (value: string) =>
  value ? new Date(value).toISOString() : "";
export const endOfUtcDate = (value: string) =>
  new Date(Date.parse(`${value}T00:00:00.000Z`) + 86400000).toISOString();
export const encoded = (value: string) => encodeURIComponent(value);

export function useResource<T extends z.ZodType>(
  path: string,
  schema: T,
  query: Record<string, string | number | boolean | undefined> = {},
  enabled = true,
) {
  const { session, activeOrganizationId } = useSession();
  const queryString = JSON.stringify(query);
  const scope = `${session?.userId ?? "guest"}:${activeOrganizationId}`;
  const key = `${scope}:${path}:${queryString}`;
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<{
    key: string;
    data?: z.output<T>;
    error?: string;
    loading: boolean;
  }>({ key, loading: enabled });
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    communityGet(path, schema, JSON.parse(queryString))
      .then((data) => {
        if (alive) setState({ key, data, loading: false });
      })
      .catch((error) => {
        if (alive)
          setState({ key, error: serviceError(error), loading: false });
      });
    return () => {
      alive = false;
    };
  }, [enabled, key, path, queryString, schema, version]);
  const current = state.key === key ? state : { key, loading: enabled };
  return {
    data: current.data,
    error: current.error,
    loading:
      enabled &&
      (current.loading || (current.data === undefined && !current.error)),
    reload,
  };
}

export function serviceError(error: unknown) {
  if (
    error instanceof ApiRequestError &&
    [404, 405, 501, 503].includes(error.status)
  )
    return "This service is not available yet. No confirmation was received. Refresh the current status before retrying.";
  return describeError(error);
}
export function ResourceState({
  loading,
  error,
  retry,
}: {
  loading: boolean;
  error?: string;
  retry: () => void;
}) {
  if (error)
    return (
      <div className="stack">
        <Notice tone="error">{error}</Notice>
        <div>
          <Button variant="secondary" onClick={retry}>
            Try again
          </Button>
        </div>
      </div>
    );
  return loading ? <LoadingState /> : null;
}
export function Heading({
  title,
  children,
  actions,
  level = 1,
  icon,
}: {
  title: string;
  children: ReactNode;
  actions?: ReactNode;
  level?: 1 | 2;
  icon?: ProductIconName;
}) {
  return (
    <PageHeading title={title} level={level} actions={actions} icon={icon}>
      {children}
    </PageHeading>
  );
}
export function NoRecords({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return <EmptyState title={title}>{children}</EmptyState>;
}
export type InputDefinition = {
  name: string;
  label: string;
  type?:
    | "text"
    | "textarea"
    | "number"
    | "datetime-local"
    | "date"
    | "email"
    | "checkbox"
    | "select";
  required?: boolean;
  options?: readonly string[] | readonly { value: string; label: string }[];
  suggestions?: readonly { value: string; label: string }[];
  hint?: string;
  min?: number;
  max?: number;
  step?: number;
  defaultValue?: string;
};
export function Inputs({
  fields,
  values,
  change,
  errors = {},
}: {
  fields: InputDefinition[];
  values: Record<string, string>;
  change: (name: string, value: string) => void;
  errors?: Record<string, string[]>;
}) {
  const suggestionsId = useId();
  return (
    <div className="form-grid">
      {fields.map((field) => (
        <Fragment key={field.name}>
        <Field
          label={field.label}
          hint={field.hint}
          error={errors[field.name]?.join(" ")}
        >
          {field.type === "textarea" ? (
            <textarea
              name={field.name}
              required={field.required}
              maxLength={3000}
              value={values[field.name] ?? ""}
              onChange={(e) => change(field.name, e.target.value)}
            />
          ) : field.type === "select" ? (
            <select
              name={field.name}
              required={field.required}
              value={values[field.name] ?? field.defaultValue ?? ""}
              onChange={(e) => change(field.name, e.target.value)}
            >
              <option value="">Choose…</option>
              {field.options?.map((option) => {
                const value =
                  typeof option === "string" ? option : option.value;
                return (
                  <option key={value} value={value}>
                    {typeof option === "string"
                      ? readable(option)
                      : option.label}
                  </option>
                );
              })}
            </select>
          ) : field.type === "checkbox" ? (
            <input
              name={field.name}
              type="checkbox"
              required={field.required}
              checked={values[field.name] === "true"}
              onChange={(e) => change(field.name, String(e.target.checked))}
            />
          ) : (
            <input
              name={field.name}
              type={field.type ?? "text"}
              list={field.suggestions ? `${suggestionsId}-${field.name}` : undefined}
              required={field.required}
              min={field.min}
              max={field.max}
              step={field.step}
              maxLength={field.type === "email" ? 254 : 2000}
              value={values[field.name] ?? field.defaultValue ?? ""}
              onChange={(e) => change(field.name, e.target.value)}
            />
          )}
        </Field>
        {field.suggestions && <datalist id={`${suggestionsId}-${field.name}`}>
          {field.suggestions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </datalist>}
        </Fragment>
      ))}
    </div>
  );
}
type EntityFormProps<T extends z.ZodType> = {
  title: string;
  children?: ReactNode;
  fields: InputDefinition[];
  initial?: Record<string, string>;
  path: string;
  input: z.ZodType;
  output: T;
  build: (values: Record<string, string>) => unknown;
  label: string;
  onSaved?: (entity: z.output<T>) => void;
  method?: string;
  disabled?: boolean;
  resetOnSaved?: boolean;
};
export function EntityForm<T extends z.ZodType>(props: EntityFormProps<T>) {
  const { session, activeOrganizationId } = useSession();
  // Remount private unsent forms when the actor/organization changes. An old
  // request cannot write a status message into the next account's form.
  return (
    <ScopedEntityForm
      key={`${session?.userId ?? "guest"}:${activeOrganizationId}:${props.path}`}
      {...props}
    />
  );
}
function ScopedEntityForm<T extends z.ZodType>({
  title,
  children,
  fields,
  initial = {},
  path,
  input,
  output,
  build,
  label,
  onSaved,
  method,
  disabled = false,
  resetOnSaved = false,
}: EntityFormProps<T>) {
  const [values, setValues] = useState(initial);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (lock.current || disabled) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    setFieldErrors({});
    try {
      const body = build(values);
      const parsed = input.safeParse(body);
      if (!parsed.success) {
        const nextFieldErrors = z.flattenError(parsed.error).fieldErrors as Record<
          string,
          string[]
        >;
        setFieldErrors(nextFieldErrors);
        const firstIssue = parsed.error.issues[0];
        const fieldName = String(firstIssue?.path?.[0] ?? "");
        const matchedLabel = fields.find((f) => f.name === fieldName)?.label;
        const message = firstIssue?.message ?? "Check the form.";
        setError(matchedLabel ? `${matchedLabel}: ${message}` : message);
        return;
      }
      const result = await communityWrite(
        path,
        input,
        output,
        parsed.data,
        method,
      );
      setMessage("Saved. The server has confirmed this change.");
      if (resetOnSaved) setValues(initial);
      onSaved?.(result.data);
    } catch (failure) {
      setError(serviceError(failure));
      if (failure instanceof ApiRequestError)
        setFieldErrors(failure.fieldErrors);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <form className="panel stack entity-form" onSubmit={submit}>
      <h2>{title}</h2>
      {children}
      <Inputs
        fields={fields}
        values={values}
        errors={fieldErrors}
        change={(name, value) => {
          setValues((v) => ({ ...v, [name]: value }));
          setMessage("");
        }}
      />
      {error && <Notice tone="error">{error}</Notice>}
      {message && <Notice tone="success">{message}</Notice>}
      <div>
        <Button type="submit" disabled={busy || disabled}>
          {busy ? "Saving…" : label}
        </Button>
      </div>
    </form>
  );
}
export function EntityActions<T extends z.ZodType>({
  actions,
  path,
  output,
  refresh,
  allowed,
  title = "Update status",
}: {
  actions: string[];
  path: string;
  output: T;
  refresh: () => void;
  allowed?: string[];
  title?: string;
}) {
  const available = actions.filter(
    (action) => !allowed || allowed.includes(action),
  );
  if (!available.length)
    return (
      <p className="muted">No status changes are available to your account.</p>
    );
  return (
    <EntityForm
      title={title}
      path={path}
      input={actionSchema}
      output={output}
      fields={[
        {
          name: "action",
          label: "Action",
          type: "select",
          required: true,
          options: available,
        },
        { name: "reason", label: "Reason", type: "textarea", required: true },
      ]}
      build={(v) => ({ action: v.action, reason: v.reason })}
      label="Confirm change"
      onSaved={refresh}
    />
  );
}
export const categories = [
  "PACKAGED_FOOD",
  "PRODUCE",
  "PREPARED_FOOD",
  "CLOTHING",
  "BOOKS",
  "FURNITURE",
  "HOUSEHOLD",
  "WORKING_ELECTRONICS",
] as const;
export const units = ["KG", "L", "UNIT", "PACK", "PORTION"] as const;
export function Pager({
  nextCursor,
  setCursor,
  cursor,
}: {
  nextCursor?: string | null;
  setCursor: (value: string | undefined) => void;
  cursor?: string;
}) {
  return (
    <div className="actions">
      {cursor && (
        <Button variant="secondary" onClick={() => setCursor(undefined)}>
          Back to first page
        </Button>
      )}
      {nextCursor && (
        <Button variant="secondary" onClick={() => setCursor(nextCursor)}>
          Next page
        </Button>
      )}
    </div>
  );
}

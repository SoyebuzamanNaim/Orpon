"use client";

import { PageHeading } from "@/components/page-heading";

import { useCallback, type FormEvent } from "react";
import { CapacityInputSchema, CategorySchema, UnitSchema } from "@/contracts";
import { Button, EmptyState, Field, Notice } from "@/components/ui";
import { rescueApi } from "@/lib/client/rescue-api";
import { useSession } from "@/lib/client/session";
import {
  dateLabel,
  FetchState,
  inputError,
  label,
  OperationFeedback,
  useOperation,
  useResource,
  utc,
} from "./common";

export function CapacityManager() {
  const { activeOrganizationId } = useSession();
  return (
    <section className="stack">
      <PageHeading icon="building" title={<> Receiving capacity </>}>
        <p>
          Declare what your organization can receive within a specific time
          window. Matching still checks quantity, timing and food eligibility.
        </p>
      </PageHeading>
      {activeOrganizationId ? (
        <OrganizationCapacity
          key={activeOrganizationId}
          id={activeOrganizationId}
        />
      ) : (
        <Notice>
          Select an active organization in your workspace to manage receiving
          capacity.
        </Notice>
      )}
    </section>
  );
}

function OrganizationCapacity({ id }: { id: string }) {
  const loader = useCallback(() => rescueApi.getCapacity(id), [id]);
  const resource = useResource(loader);
  const operation = useOperation();
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const parsed = CapacityInputSchema.safeParse({
      category: values.get("category"),
      unit: values.get("unit"),
      quantity: Number(values.get("quantity")),
      window: { start: utc(values.get("start")), end: utc(values.get("end")) },
    });
    if (!parsed.success) {
      operation.setError(inputError(parsed));
      return;
    }
    if (
      Date.parse(parsed.data.window.end) <=
        Date.parse(parsed.data.window.start) ||
      Date.parse(parsed.data.window.end) <= Date.now()
    ) {
      operation.setError("Choose an end after the start and in the future.");
      return;
    }
    if (
      !["KG", "L"].includes(parsed.data.unit) &&
      !Number.isInteger(parsed.data.quantity)
    ) {
      operation.setError("Counted units require a whole number.");
      return;
    }
    if (
      await operation.run(
        () => rescueApi.updateCapacity(id, parsed.data),
        "Receiving capacity updated.",
        resource.reload,
      )
    )
      resource.reload();
  }
  return (
    <>
      <OperationFeedback {...operation} />
      <FetchState {...resource} retry={resource.reload}>
        {resource.data?.data.length ? (
          <ul className="record-list">
            {resource.data.data.map((capacity) => (
              <li
                className="panel"
                key={`${capacity.category}-${capacity.unit}-${capacity.window.start}`}
              >
                <h2>{label(capacity.category)}</h2>
                <p>
                  {capacity.quantity} {capacity.unit}
                </p>
                <p className="muted">
                  {dateLabel(capacity.window.start)} to{" "}
                  {dateLabel(capacity.window.end)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No capacity declared">
            <p>Add an actual receiving window below.</p>
          </EmptyState>
        )}
      </FetchState>
      <form onSubmit={save} className="panel stack">
        <h2>Set receiving capacity</h2>
        <div className="form-grid">
          <Field label="Category">
            <select name="category">
              {CategorySchema.options.map((category) => (
                <option value={category} key={category}>
                  {label(category)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Unit">
            <select name="unit">
              {UnitSchema.options.map((unit) => (
                <option value={unit} key={unit}>
                  {unit}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Capacity">
            <input
              type="number"
              name="quantity"
              min="0.001"
              max="1000000"
              step="0.001"
              required
            />
          </Field>
          <Field label="Window starts">
            <input type="datetime-local" name="start" required />
          </Field>
          <Field label="Window ends">
            <input type="datetime-local" name="end" required />
          </Field>
        </div>
        <Button type="submit" disabled={operation.busy}>
          {operation.busy ? "Saving…" : "Save receiving capacity"}
        </Button>
      </form>
    </>
  );
}

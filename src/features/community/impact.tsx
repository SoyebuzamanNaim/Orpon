"use client";

import { useState } from "react";
import { successSchema } from "@/contracts";
import { Button, Field, Notice } from "@/components/ui";
import { impactSchema } from "@/lib/client/community-api";
import { useSession } from "@/lib/client/session";
import {
  Heading,
  ResourceState,
  endOfUtcDate,
  readable,
  useResource,
} from "./shared";

const impactEnvelope = successSchema(impactSchema);
export function ImpactPage({
  personal = false,
  embedded = false,
}: {
  personal?: boolean;
  embedded?: boolean;
}) {
  const { activeOrganizationId } = useSession();
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [period, setPeriod] = useState<{ from?: string; to?: string }>({});
  const resource = useResource(
    personal ? "/me/impact" : "/impact",
    impactEnvelope,
    {
      ...period,
      ...(personal && activeOrganizationId
        ? { organizationId: activeOrganizationId }
        : {}),
    },
  );
  const value = resource.data?.data;
  return (
    <section className="stack">
      <Heading
        icon="chart"
        level={embedded ? 2 : 1}
        title={
          personal
            ? "Your confirmed impact"
            : "What partners have achieved together"
        }
      >
        Confirmed resource handovers and accepted partnerships, reported with
        their original units and definitions.
      </Heading>
      <form
        className="inline-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (start && end && start > end) return;
          setPeriod({
            from: start ? `${start}T00:00:00.000Z` : undefined,
            to: end ? endOfUtcDate(end) : undefined,
          });
        }}
      >
        <Field label="From date (UTC)">
          <input
            type="date"
            value={start}
            max={end || undefined}
            onChange={(event) => setStart(event.target.value)}
          />
        </Field>
        <Field label="To date (UTC)">
          <input
            type="date"
            min={start || undefined}
            value={end}
            onChange={(event) => setEnd(event.target.value)}
          />
        </Field>
        <Button type="submit" variant="secondary">
          Update report
        </Button>
      </form>
      <ResourceState {...resource} retry={resource.reload} />
      {value && (
        <>
          {value.synthetic && (
            <Notice>
              Synthetic demonstration data. These figures describe the demo, not
              real-world deliveries.
            </Notice>
          )}
          <dl className="community-metrics">
            <div>
              <dt>Confirmed handovers</dt>
              <dd>{value.confirmedEvents}</dd>
            </div>
            <div>
              <dt>Accepted active partnerships</dt>
              <dd>{value.activePartnerships}</dd>
            </div>
            <div>
              <dt>Fulfilled needs</dt>
              <dd>{value.fulfilledNeeds}</dd>
            </div>
            <div>
              <dt>Completed campaigns</dt>
              <dd>{value.completedCampaigns}</dd>
            </div>
            <div>
              <dt>Failed fulfillments</dt>
              <dd>{value.failedFulfilments}</dd>
            </div>
          </dl>
          <article className="panel stack">
            <h2>Confirmed resources</h2>
            {value.units.length ? (
              <div className="community-table">
                <table>
                  <caption className="muted">
                    Each category and unit is reported separately. Quantities
                    are never converted into estimated meals or emissions.
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Resource</th>
                      <th scope="col">Category</th>
                      <th scope="col">Quantity</th>
                      <th scope="col">Unit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {value.units.map((unit, index) => (
                      <tr
                        key={`${unit.kind}-${unit.category}-${unit.unit}-${index}`}
                      >
                        <td>{readable(unit.kind)}</td>
                        <td>{readable(unit.category)}</td>
                        <td>{unit.quantity}</td>
                        <td>{unit.unit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>No confirmed resource totals in this period.</p>
            )}
          </article>
          <article className="panel stack">
            <h2>How to read this report</h2>
            <ul className="readable-list">
              {value.definitions.map((definition) => (
                <li key={definition}>{definition}</li>
              ))}
            </ul>
          </article>
        </>
      )}
    </section>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, Status } from "@/components/ui";
import { rescueApi } from "@/lib/client/rescue-api";

type ActivityGroup = {
  label: string;
  href: string;
  loading: boolean;
  records: { id: string; label: string; state: string }[];
  error: string;
};
const initial: ActivityGroup[] = [
  {
    label: "Donations",
    href: "/portal/donations",
    loading: true,
    records: [],
    error: "",
  },
  {
    label: "Needs",
    href: "/portal/needs",
    loading: true,
    records: [],
    error: "",
  },
  {
    label: "Claims",
    href: "/portal/claims",
    loading: true,
    records: [],
    error: "",
  },
  {
    label: "Pickup & delivery",
    href: "/portal/tasks",
    loading: true,
    records: [],
    error: "",
  },
];

export function WorkspaceActivity() {
  const [groups, setGroups] = useState(initial);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const loaders = [
      () =>
        rescueApi
          .myDonations({ limit: 3 })
          .then(({ data }) =>
            data.map((v) => ({ id: v.id, label: v.title, state: v.status })),
          ),
      () =>
        rescueApi
          .myNeeds({ limit: 3 })
          .then(({ data }) =>
            data.map((v) => ({
              id: v.id,
              label: `${v.targetQuantity} ${v.unit} ${v.category.replaceAll("_", " ").toLowerCase()}`,
              state: v.status,
            })),
          ),
      () =>
        rescueApi
          .listClaims({ limit: 3 })
          .then(({ data }) =>
            data.map((v) => ({
              id: v.id,
              label: `Request ${v.id.slice(0, 8)} · ${v.requestedQuantity} requested`,
              state: v.state,
            })),
          ),
      () =>
        rescueApi
          .listTasks({ limit: 3 })
          .then(({ data }) =>
            data.map((v) => ({
              id: v.id,
              label: `${v.method === "SELF_PICKUP" ? "Self-pickup" : "Volunteer delivery"} · ${v.pickupPoint.area}`,
              state: v.stage,
            })),
          ),
    ];
    loaders.forEach((load, index) => {
      void load()
        .then((records) => {
          if (!cancelled)
            setGroups((previous) =>
              previous.map((group, i) =>
                i === index
                  ? { ...group, records, loading: false, error: "" }
                  : group,
              ),
            );
        })
        .catch(() => {
          if (!cancelled)
            setGroups((previous) =>
              previous.map((group, i) =>
                i === index
                  ? {
                      ...group,
                      records: [],
                      loading: false,
                      error:
                        "Current records are unavailable. Open this section to retry.",
                    }
                  : group,
              ),
            );
        });
    });
    return () => {
      cancelled = true;
    };
  }, [revision]);
  return (
    <section className="stack" aria-label="Workspace activity">
      <div className="actions">
        <h2>Workspace activity</h2>
        <Button
          variant="secondary"
          onClick={() => {
            setGroups(initial);
            setRevision((value) => value + 1);
          }}
        >
          Refresh activity
        </Button>
      </div>
      <div className="card-grid">
        {groups.map((group) => (
          <article className="panel stack" key={group.href}>
            <h3>
              <Link href={group.href}>{group.label}</Link>
            </h3>
            {group.loading ? (
              <p role="status">Checking current records…</p>
            ) : group.error ? (
              <p className="muted">{group.error}</p>
            ) : group.records.length ? (
              <ul className="record-list">
                {group.records.map((record) => (
                  <li key={record.id}>
                    <p>{record.label}</p>
                    <Status>
                      {record.state.replaceAll("_", " ").toLowerCase()}
                    </Status>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">No records to show.</p>
            )}
            {!group.loading && !group.error && (
              <p className="field-hint">
                Showing up to three records. Open the section for the full list.
              </p>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

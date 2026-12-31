"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, Status } from "@/components/ui";
import { rescueApi } from "@/lib/client/rescue-api";
import { ProductIcon, type ProductIconName } from "@/components/product-icon";

type ActivityGroup = {
  label: string;
  href: string;
  loading: boolean;
  icon: ProductIconName;
  empty: string;
  startHref: string;
  startLabel: string;
  records: { id: string; label: string; state: string; href: string }[];
  error: string;
};
const initial: ActivityGroup[] = [
  {
    label: "Donations",
    icon: "items",
    empty: "No donations yet. Your next shared resource starts with an offer.",
    startHref: "/portal/donations/new",
    startLabel: "Offer a resource",
    href: "/portal/donations",
    loading: true,
    records: [],
    error: "",
  },
  {
    label: "Needs",
    icon: "need",
    empty: "Make a community need visible so the right people can respond.",
    startHref: "/portal/needs/new",
    startLabel: "Post a need",
    href: "/portal/needs",
    loading: true,
    records: [],
    error: "",
  },
  {
    label: "Claims",
    icon: "partners",
    empty: "Requests you make or receive will appear here.",
    startHref: "/explore",
    startLabel: "Find resources",
    href: "/portal/claims",
    loading: true,
    records: [],
    error: "",
  },
  {
    label: "Pickup & delivery",
    icon: "volunteer",
    empty: "Track a resource as it moves from pickup to confirmed receipt.",
    startHref: "/portal/tasks",
    startLabel: "View pickup & delivery",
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
        rescueApi.myDonations({ limit: 3 }).then(({ data }) =>
          data.map((v) => ({
            id: v.id,
            label: v.title,
            state: v.status,
            href: `/donations/${v.id}`,
          })),
        ),
      () =>
        rescueApi.myNeeds({ limit: 3 }).then(({ data }) =>
          data.map((v) => ({
            id: v.id,
            label: `${v.targetQuantity} ${v.unit} ${v.category.replaceAll("_", " ").toLowerCase()}`,
            state: v.status,
            href: `/needs/${v.id}`,
          })),
        ),
      () =>
        rescueApi.listClaims({ limit: 3 }).then(({ data }) =>
          data.map((v) => ({
            id: v.id,
            label: `Request ${v.id.slice(0, 8)} · ${v.requestedQuantity} requested`,
            state: v.state,
            href: `/portal/claims/${v.id}`,
          })),
        ),
      () =>
        rescueApi.listTasks({ limit: 3 }).then(({ data }) =>
          data.map((v) => ({
            id: v.id,
            label: `${v.method === "SELF_PICKUP" ? "Self-pickup" : "Volunteer delivery"} · ${v.pickupPoint.area}`,
            state: v.stage === "ASSIGNED" && v.schedule ? "SCHEDULED" : v.stage,
            href: `/portal/tasks/${v.id}`,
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
      <div className="activity-heading">
        <div>
          <h2>Workspace activity</h2>
          <p className="muted">
            Your offers, needs and handovers in one place.
          </p>
        </div>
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
      <div className="activity-grid">
        {groups.map((group) => (
          <article className="panel activity-card" key={group.href}>
            <header>
              <h3>
                <ProductIcon name={group.icon} size={20} />
                <Link href={group.href}>{group.label}</Link>
              </h3>
              <Link
                href={group.href}
                aria-label={`View all ${group.label.toLowerCase()}`}
              >
                <ProductIcon name="arrow" size={18} />
              </Link>
            </header>
            {group.loading ? (
              <p role="status">Checking current records…</p>
            ) : group.error ? (
              <p className="muted">{group.error}</p>
            ) : group.records.length ? (
              <ul className="record-list">
                {group.records.map((record) => (
                  <li key={record.id}>
                    <Link href={record.href}>{record.label}</Link>
                    <Status>
                      {record.state.replaceAll("_", " ").toLowerCase()}
                    </Status>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="activity-empty">
                <p>{group.empty}</p>
                <Link href={group.startHref}>{group.startLabel}</Link>
              </div>
            )}
            {!group.loading && !group.error && group.records.length > 0 && (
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

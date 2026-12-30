"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import type { z } from "zod";
import { ResourceQuerySchema, type DonationDTO } from "@/contracts";
import type { ResourceBounds } from "@/components/resource-map";
import {
  Button,
  EmptyState,
  Field,
  LoadingState,
  Notice,
} from "@/components/ui";
import { rescueApi } from "@/lib/client/rescue-api";
import {
  DonationCard,
  foodCategories,
  itemCategories,
  label,
  serviceError,
} from "./shared";

const ResourceMap = dynamic(() => import("@/components/resource-map"), {
  ssr: false,
  loading: () => <LoadingState />,
});
type Query = z.input<typeof ResourceQuerySchema>;

export function ExploreDonations({ mine = false }: { mine?: boolean }) {
  const [query, setQuery] = useState<Query>({ limit: 20 });
  const [items, setItems] = useState<DonationDTO[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState("");
  const [mapVisible, setMapVisible] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let alive = true;
    void (mine ? rescueApi.myDonations(query) : rescueApi.listDonations(query))
      .then((result) => {
        if (alive) {
          setItems(result.data);
          setCursor(result.meta.nextCursor);
          setError("");
          setLoading(false);
        }
      })
      .catch((error) => {
        if (alive) {
          setError(serviceError(error));
          setItems([]);
          setLoading(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [query, mine, revision]);
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const candidate = {
      limit: 20,
      kind: form.get("kind") || undefined,
      category: form.get("category") || undefined,
      area: String(form.get("area") || "").trim() || undefined,
      search: String(form.get("search") || "").trim() || undefined,
    };
    const result = ResourceQuerySchema.safeParse(candidate);
    if (!result.success) {
      setError(result.error.issues.map((issue) => issue.message).join(" "));
      return;
    }
    setLoading(true);
    setError("");
    setQuery(result.data);
  }
  function bounds(value: ResourceBounds) {
    setLoading(true);
    setQuery((current) => ({ ...current, ...value, cursor: undefined }));
  }
  return (
    <section className="stack">
      <div className="page-heading">
        <h1>{mine ? "Your donations" : "Explore resources"}</h1>
        <p>
          {mine
            ? "Follow your drafts, available stock and confirmed handovers."
            : "Find food and useful items shared in your area. Every listing in this demonstration is synthetic."}
        </p>
      </div>
      <div className="actions">
        <Link className="button" href="/portal/donations/new">
          Offer a donation
        </Link>
        <Link href="/needs">Browse community needs</Link>
        {!mine && (
          <Button
            variant="secondary"
            aria-pressed={mapVisible}
            onClick={() => setMapVisible(!mapVisible)}
          >
            {mapVisible ? "Hide map" : "Show map"}
          </Button>
        )}
      </div>
      <form className="panel rescue-filter" onSubmit={search}>
        <Field label="Search">
          <input
            name="search"
            maxLength={120}
            placeholder="Food, books, household items…"
          />
        </Field>
        <Field label="Resource type">
          <select name="kind">
            <option value="">Food and items</option>
            <option value="FOOD">Food</option>
            <option value="ITEM">Items</option>
          </select>
        </Field>
        <Field label="Category">
          <select name="category">
            <option value="">All categories</option>
            {[...foodCategories, ...itemCategories].map((value) => (
              <option key={value} value={value}>
                {label(value)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Area">
          <input
            name="area"
            minLength={2}
            maxLength={120}
            placeholder="Neighborhood or town"
          />
        </Field>
        <Button type="submit" disabled={loading}>
          Search
        </Button>
      </form>
      {query.minLatitude !== undefined && (
        <div className="actions">
          <p>Showing the selected map area.</p>
          <Button
            variant="secondary"
            onClick={() => {
              setLoading(true);
              setQuery((current) => ({
                ...current,
                minLatitude: undefined,
                maxLatitude: undefined,
                minLongitude: undefined,
                maxLongitude: undefined,
                cursor: undefined,
              }));
            }}
          >
            Clear map area
          </Button>
        </div>
      )}
      {error && (
        <Notice tone="error">
          {error}{" "}
          <Button
            variant="secondary"
            onClick={() => {
              setLoading(true);
              setRevision((value) => value + 1);
            }}
          >
            Try again
          </Button>
        </Notice>
      )}
      {loading && <LoadingState />}
      {!loading && !error && !items.length && (
        <EmptyState title={mine ? "No donations found" : "No resources found"}>
          Try a different category or area. New offers appear here once the
          donor publishes them.
        </EmptyState>
      )}
      <div className={!mine && mapVisible ? "rescue-discovery" : "stack"}>
        <div className="stack" aria-busy={loading}>
          {items.map((item) => (
            <div key={item.id} className="stack">
              <DonationCard
                item={item}
                selected={item.id === selected}
                onSelect={
                  !mine && mapVisible ? () => setSelected(item.id) : undefined
                }
              />
              {mine &&
                item.status === "DRAFT" &&
                item.eligibleActions.includes("EDIT") && (
                  <Link
                    className="button secondary"
                    href={`/portal/donations/${item.id}/edit`}
                  >
                    Edit draft
                  </Link>
                )}
            </div>
          ))}
        </div>
        {!mine && mapVisible && (
          <aside className="rescue-map-panel panel stack">
            <h2>Near your community</h2>
            <ResourceMap
              items={items}
              selectedId={selected}
              onSelect={setSelected}
              onBounds={bounds}
            />
          </aside>
        )}
      </div>
      {cursor && !loading && (
        <Button
          variant="secondary"
          onClick={() => {
            setLoading(true);
            setQuery((current) => ({ ...current, cursor }));
          }}
        >
          Next page
        </Button>
      )}
      {query.cursor && !loading && (
        <Button
          variant="secondary"
          onClick={() => {
            setLoading(true);
            setQuery((current) => ({ ...current, cursor: undefined }));
          }}
        >
          Back to first page
        </Button>
      )}
    </section>
  );
}

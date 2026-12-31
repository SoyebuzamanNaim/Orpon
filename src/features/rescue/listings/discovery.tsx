"use client";

import dynamic from "next/dynamic";
import { PageHeading } from "@/components/page-heading";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ProductIcon } from "@/components/product-icon";
import {
  useEffect,
  useId,
  useState,
  useSyncExternalStore,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from "react";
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
function subscribeFilterLayout(notify: () => void) {
  const media = window.matchMedia("(min-width: 761px)");
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}
type Query = z.input<typeof ResourceQuerySchema>;

export function ExploreDonations({ mine = false }: { mine?: boolean }) {
  const params = useSearchParams();
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const parsed = ResourceQuerySchema.safeParse({
    limit: 20,
    kind: params.get("kind") || undefined,
    category: params.get("category") || undefined,
    area: params.get("area") || undefined,
    search: params.get("search") || undefined,
  });
  return (
    <DonationDiscovery
      key={`${mine}:${params.toString()}`}
      mine={mine}
      initialQuery={parsed.success ? parsed.data : { limit: 20 }}
      filtersExpanded={filtersExpanded}
      setFiltersExpanded={setFiltersExpanded}
    />
  );
}

function DonationDiscovery({
  mine,
  initialQuery,
  filtersExpanded,
  setFiltersExpanded,
}: {
  mine: boolean;
  initialQuery: Query;
  filtersExpanded: boolean;
  setFiltersExpanded: Dispatch<SetStateAction<boolean>>;
}) {
  const router = useRouter();
  const [query, setQuery] = useState<Query>(initialQuery);
  const wideFilters = useSyncExternalStore(
    subscribeFilterLayout,
    () => window.matchMedia("(min-width: 761px)").matches,
    () => true,
  );
  const filtersId = useId();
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
    if (!mine) {
      const next = new URLSearchParams();
      if (result.data.search) next.set("search", result.data.search);
      if (result.data.kind) next.set("kind", result.data.kind);
      if (result.data.category) next.set("category", result.data.category);
      if (result.data.area) next.set("area", result.data.area);
      const qs = next.toString();
      router.replace(qs ? `/explore?${qs}` : "/explore", { scroll: false });
    }
  }
  function clearFilters() {
    setLoading(true);
    setError("");
    setQuery({ limit: 20 });
    if (!mine) router.replace("/explore", { scroll: false });
  }
  const hasFilters = Boolean(
    query.search || query.kind || query.category || query.area,
  );
  function bounds(value: ResourceBounds) {
    setLoading(true);
    setQuery((current) => ({ ...current, ...value, cursor: undefined }));
  }
  return (
    <section className="stack rescue-explore">
      <div className="rescue-introduction">
        <PageHeading
          icon="items"
          title={mine ? "Your donations" : "Explore resources"}
        >
          {mine
            ? "Follow your drafts, available stock and confirmed handovers."
            : "Find surplus food and useful items your community can use. Review the quantity, pickup area and collection window before making a request."}
        </PageHeading>
        <div className="actions">
          <Link className="button" href="/portal/donations/new">
            <ProductIcon name="items" size={19} />
            Offer a donation
          </Link>
          <Link className="text-link" href="/needs">
            Browse community needs
          </Link>
        </div>
      </div>
      {!mine && (
        <div className="rescue-browse-note">
          <ProductIcon name="shield" size={19} />
          <p>
            Synthetic demonstration listings. Food eligibility, stock and pickup
            permissions are checked for each request.
          </p>
        </div>
      )}
      <form className="panel rescue-filter" onSubmit={search}>
        <Field label="Search">
          <input
            name="search"
            defaultValue={initialQuery.search ?? ""}
            maxLength={120}
            placeholder="Food, books, household items…"
          />
        </Field>
        <div
          id={filtersId}
          className="rescue-advanced-fields"
          hidden={!wideFilters && !filtersExpanded}
        >
          <Field label="Resource type">
            <select name="kind" defaultValue={initialQuery.kind ?? ""}>
              <option value="">Food and items</option>
              <option value="FOOD">Food</option>
              <option value="ITEM">Items</option>
            </select>
          </Field>
          <Field label="Category">
            <select name="category" defaultValue={initialQuery.category ?? ""}>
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
              defaultValue={initialQuery.area ?? ""}
              minLength={2}
              maxLength={120}
              placeholder="Neighborhood or town"
            />
          </Field>
        </div>
        <Button type="submit" disabled={loading}>
          Search
        </Button>
        {hasFilters && (
          <Button
            type="button"
            variant="secondary"
            disabled={loading}
            onClick={clearFilters}
          >
            Clear filters
          </Button>
        )}
        <Button
          className="rescue-filter-toggle"
          variant="secondary"
          aria-expanded={filtersExpanded}
          aria-controls={filtersId}
          onClick={() => setFiltersExpanded((value) => !value)}
        >
          {filtersExpanded ? "Hide filters" : "Show filters"}
        </Button>
      </form>
      <div className="rescue-results-heading">
        <div>
          <h2>{mine ? "Donation records" : "Resource offers"}</h2>
          <p>
            {loading
              ? "Checking current availability…"
              : error
                ? "Availability could not be loaded."
                : `${items.length} ${items.length === 1 ? "offer" : "offers"} on this page`}
          </p>
        </div>
        {!mine && (
          <Button
            variant="secondary"
            aria-pressed={mapVisible}
            onClick={() => setMapVisible(!mapVisible)}
          >
            <ProductIcon name="need" size={18} />
            {mapVisible ? "Hide map" : "Show map"}
          </Button>
        )}
      </div>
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
        <div
          className={mapVisible ? "stack" : "rescue-card-grid"}
          aria-busy={loading}
        >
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

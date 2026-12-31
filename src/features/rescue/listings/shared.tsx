"use client";

import Link from "next/link";
import Image from "next/image";
import { ProductIcon } from "@/components/product-icon";
import { useState, type FormEvent } from "react";
import type { DonationDTO } from "@/contracts";
import { Button, Field, Notice, Status } from "@/components/ui";
import { ApiRequestError, describeError } from "@/lib/client/api";
import { rescueApi } from "@/lib/client/rescue-api";
import { useSession } from "@/lib/client/session";
import "./listings.css";

export const foodCategories = [
  "PACKAGED_FOOD",
  "PRODUCE",
  "PREPARED_FOOD",
] as const;
export const itemCategories = [
  "CLOTHING",
  "BOOKS",
  "FURNITURE",
  "HOUSEHOLD",
  "WORKING_ELECTRONICS",
] as const;
export const units = ["KG", "L", "UNIT", "PACK", "PORTION"] as const;
export function label(value: string) {
  return value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^./, (value) => value.toUpperCase());
}
export function dateLabel(value: string) {
  return new Date(value).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}
export function serviceError(error: unknown) {
  if (
    error instanceof ApiRequestError &&
    [404, 405, 501, 503].includes(error.status)
  )
    return "This service is not available yet. Please try again later.";
  return describeError(error);
}
export function canRequest(item: DonationDTO) {
  return (
    item.status === "PUBLISHED" &&
    item.availableQuantity > 0 &&
    Date.parse(item.cutoff) > Date.now() &&
    Date.parse(item.pickupWindow.end) > Date.now()
  );
}
export function DonationCard({
  item,
  selected,
  onSelect,
}: {
  item: DonationDTO;
  selected?: boolean;
  onSelect?: () => void;
}) {
  const [failedPhotos, setFailedPhotos] = useState<string[]>([]);
  const photo = item.photos.find(
    (candidate) =>
      candidate.state === "READY" && !failedPhotos.includes(candidate.id),
  );
  return (
    <article
      className={`panel rescue-listing${selected ? " rescue-selected" : ""}`}
    >
      <div
        className={`rescue-resource-visual ${item.kind === "FOOD" ? "food" : "items"}`}
      >
        {photo ? (
          <Image
            src={`/api/v1/donations/${item.id}/photos/${photo.id}`}
            alt={`${item.synthetic ? "Synthetic resource: " : ""}${item.title}`}
            width={photo.width}
            height={photo.height}
            unoptimized
            loading="lazy"
            onError={() => setFailedPhotos((current) => [...current, photo.id])}
          />
        ) : (
          <ProductIcon
            name={item.kind === "FOOD" ? "food" : "items"}
            size={45}
          />
        )}
        <span className="rescue-resource-type">{label(item.category)}</span>
        {item.synthetic && <span className="rescue-synthetic">Synthetic</span>}
      </div>
      <div className="rescue-resource-body">
        <div className="rescue-card-state">
          <Status>{label(item.status)}</Status>
          <p>{item.kind === "FOOD" ? "Food donation" : "Resource donation"}</p>
        </div>
        <h2>
          <Link href={`/donations/${item.id}`}>{item.title}</Link>
        </h2>
        <p className="rescue-card-description">{item.description}</p>
        <div className="rescue-card-facts">
          <p className="rescue-quantity">
            {item.availableQuantity}
            <span>{label(item.unit)} available</span>
          </p>
          <p>
            <ProductIcon name="need" size={17} />
            <span>
              {item.area}
              <small>Approximate location</small>
            </span>
          </p>
        </div>
        <p className="rescue-pickup-window">
          <ProductIcon name="clock" size={16} />
          <span>Pickup until {dateLabel(item.pickupWindow.end)}</span>
        </p>
        {!canRequest(item) && (
          <Notice>Requests are closed for this listing.</Notice>
        )}
        {item.reasons.length > 0 && (
          <ul className="readable-list">
            {item.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        )}
        <div className="rescue-card-actions">
          <Link className="text-link" href={`/donations/${item.id}`}>
            View details
            <ProductIcon name="arrow" size={17} />
          </Link>
          {onSelect && (
            <Button
              variant="secondary"
              aria-pressed={selected}
              onClick={onSelect}
            >
              Locate on map
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}

export function ReportListing({ id }: { id: string }) {
  const { session } = useSession();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reference, setReference] = useState("");
  if (!session) return null;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const result = await rescueApi.createReport({
        targetType: "LISTING",
        targetId: id,
        category: String(form.get("category")) as
          "SAFETY" | "ABUSE" | "NO_SHOW" | "OTHER",
        reason: String(form.get("reason")),
      });
      setReference(result.data.id);
    } catch (error) {
      setError(serviceError(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="rescue-report stack">
      <Button
        variant="secondary"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        Report this listing
      </Button>
      {open &&
        (reference ? (
          <Notice tone="success">
            Report received. Reference: {reference}. A report does not mean this
            listing has been reviewed or cleared.
          </Notice>
        ) : (
          <form className="panel stack" onSubmit={submit}>
            <h2>Report a concern</h2>
            <p>
              Share only the information needed to review this listing. Do not
              include private addresses or identity documents.
            </p>
            {error && <Notice tone="error">{error}</Notice>}
            <Field label="Concern">
              <select name="category">
                <option value="SAFETY">Safety</option>
                <option value="ABUSE">Abuse</option>
                <option value="NO_SHOW">No-show</option>
                <option value="OTHER">Other</option>
              </select>
            </Field>
            <Field label="What happened?">
              <textarea name="reason" minLength={3} maxLength={1000} required />
            </Field>
            <Button type="submit" disabled={busy}>
              {busy ? "Sending…" : "Send report"}
            </Button>
          </form>
        ))}
    </section>
  );
}

"use client";

import Image from "next/image";
import { useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { successSchema } from "@/contracts/common";
import type { DonationDTO } from "@/contracts";
import { donationPhotoUploadEndpoint } from "@/contracts/rescue";
import { Button, Field, Notice } from "@/components/ui";
import { requestEndpoint } from "@/lib/client/api";
import { uploadPhoto } from "@/lib/client/photos";
import { serviceError } from "./shared";

export function DonationPhotos({ listing, reload }: { listing: DonationDTO; reload: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState<string[]>([]);
  const [uploadKey, setUploadKey] = useState("");
  const lock = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const retrying = listing.photos.some((photo) => photo.id === uploadKey && photo.state !== "DELETING");
  const full = listing.photos.length >= 3;
  const editable =
    listing.eligibleActions.includes("UPLOAD_PHOTO") ||
    (listing.status === "DRAFT" && listing.eligibleActions.includes("EDIT"));
  async function upload(event: FormEvent) {
    event.preventDefault();
    if (!file || lock.current) return;
    lock.current = true; setBusy(true); setError(""); setMessage("");
    try {
      await uploadPhoto(listing.id, file, uploadKey);
      setFile(null); form.current?.reset(); setUploadKey("");
      setMessage("Photo saved.");
    } catch (failure) { setError(serviceError(failure)); }
    finally { lock.current = false; setBusy(false); reload(); }
  }
  async function remove(photoId: string) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(""); setMessage("");
    try {
      await requestEndpoint({ method: "DELETE", path: `/api/v1/donations/${listing.id}/photos/${photoId}`, input: z.strictObject({}), output: successSchema(z.strictObject({ deleted: z.literal(true) })) }, { body: {} });
      setMessage("Photo removed.");
    } catch (failure) { setError(serviceError(failure)); }
    finally { lock.current = false; setBusy(false); reload(); }
  }
  if (!listing.photos.length && !editable) return null;
  return <section className="panel stack"><h2>Resource photos</h2>
    <div className="card-grid">{listing.photos.map((photo) => <figure className="stack" key={photo.id}>
      {photo.state === "READY" && !failed.includes(photo.id)
        ? <Image src={`/api/v1/donations/${listing.id}/photos/${photo.id}`} width={photo.width} height={photo.height} unoptimized alt={`Resource: ${listing.title}`} style={{ maxWidth: "100%", height: "auto", borderRadius: "0.5rem" }} onError={() => setFailed((current) => [...current, photo.id])} />
        : <p>{photo.state === "READY" ? "Photo temporarily unavailable." : "Upload or removal is unfinished. Retry the upload or remove this entry."}</p>}
      {photo.canDelete && <Button disabled={busy} variant="secondary" onClick={() => void remove(photo.id)}>Remove photo</Button>}
    </figure>)}</div>
    {failed.length > 0 && <Button variant="secondary" onClick={() => setFailed([])}>Retry photo loading</Button>}
    {error && <Notice tone="error">{error}</Notice>}{message && <Notice tone="success">{message}</Notice>}
    {editable && <form ref={form} className="stack" onSubmit={upload}>
      <Field label="Resource photo" hint="Up to three still JPEG, PNG or WebP photos, 4 MiB and 16 megapixels each. Do not include people, identity documents or private locations. Location metadata is removed.">
        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy || full} required onChange={(event) => {
          const selected = event.target.files?.[0]; setMessage(""); setError("");
          if (selected && (selected.size > donationPhotoUploadEndpoint.maxBytes || !["image/jpeg", "image/png", "image/webp"].includes(selected.type))) { setFile(null); setError("Choose a JPEG, PNG or WebP image up to 4 MiB."); return; }
          setFile(selected ?? null); setUploadKey(crypto.randomUUID());
        }} />
      </Field>
      <Button type="submit" disabled={busy || !file || (full && !retrying)}>{busy ? "Saving photo…" : "Upload resource photo"}</Button>
      <p className="muted">
        {listing.kind === "FOOD"
          ? "Food photos can be changed while the listing is a draft. Images do not establish condition or food safety."
          : "Add or remove photos while the listing is a draft or published. Images do not establish condition or safety."}
      </p>
    </form>}
  </section>;
}

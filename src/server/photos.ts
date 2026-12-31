import "server-only";
import sharp from "sharp";
import { createHash, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { IdSchema, successSchema } from "@/contracts/common";
import { donationPhotoUploadEndpoint, DonationPhotoSchema } from "@/contracts/rescue";
import { createRequestClient } from "@/server/auth/client";
import { policy } from "@/server/config/env";
import { ApiFailure, checkOrigin, errorEnvelope, parse, providerFailure, readJson } from "@/server/http";

export const MAX_PHOTO_BYTES = donationPhotoUploadEndpoint.maxBytes;
const BUCKET = "orpon-resource-photos";

export function cloudinarySamplePhotoUrl(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string" || /\s/.test(value) || !/^https:\/\/res\.cloudinary\.com\/[a-z0-9_-]+\/image\/upload\/v[0-9]+\/orpon\/sample-content\/[a-z0-9_-]+\.webp$/.test(value)) {
    throw new ApiFailure("BACKEND_UNAVAILABLE", "This image is temporarily unavailable.");
  }
  return value;
}

export async function normalizePhoto(bytes: Uint8Array, contentType: string) {
  if (!bytes.length || bytes.length > MAX_PHOTO_BYTES || !["image/jpeg", "image/png", "image/webp"].includes(contentType)) throw new ApiFailure("VALIDATION_ERROR", "Choose a JPEG, PNG or WebP image up to 4 MiB.");
  const signature = contentType === "image/png" ? Buffer.from(bytes.subarray(0, 8)).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    : contentType === "image/jpeg" ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
    : Buffer.from(bytes.subarray(0, 4)).toString() === "RIFF" && Buffer.from(bytes.subarray(8, 12)).toString() === "WEBP";
  if (!signature) throw new ApiFailure("VALIDATION_ERROR", "The file contents do not match a supported image format.");
  try {
    const image = sharp(bytes, { limitInputPixels: 16_000_000, failOn: "error", animated: false }).timeout({ seconds: 5 });
    const metadata = await image.metadata();
    const formats: Record<string, string> = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
    if (formats[metadata.format ?? ""] !== contentType || (metadata.pages ?? 1) !== 1) throw new Error("Unsupported image");
    // Re-encoding strips EXIF/location metadata and avoids serving uploaded active content.
    const { data, info } = await image.rotate().resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
    if (data.length > 800_000) throw new Error("Image too large after resizing");
    return { data, width: info.width, height: info.height, digest: createHash("sha256").update(data).digest("hex") };
  } catch {
    throw new ApiFailure("VALIDATION_ERROR", "This image could not be processed. Use a still JPEG, PNG or WebP image below 16 megapixels.");
  }
}

async function readPhoto(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("multipart/form-data;")) throw new ApiFailure("VALIDATION_ERROR", "Choose an image file to upload.");
  const reader = request.body?.getReader();
  if (!reader) throw new ApiFailure("VALIDATION_ERROR", "Choose an image file.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > MAX_PHOTO_BYTES + 65_536) { await reader.cancel(); throw new ApiFailure("VALIDATION_ERROR", "Choose an image up to 4 MiB."); }
      chunks.push(chunk.value);
    }
  } finally { reader.releaseLock(); }
  let form: FormData;
  try { form = await new Response(new Uint8Array(Buffer.concat(chunks)), { headers: { "content-type": contentType } }).formData(); }
  catch { throw new ApiFailure("VALIDATION_ERROR", "Choose a valid image file."); }
  const file = form.get("file");
  if (!(file instanceof File) || [...form.keys()].length !== 1) throw new ApiFailure("VALIDATION_ERROR", "Upload one image in the file field.");
  return normalizePhoto(new Uint8Array(await file.arrayBuffer()), file.type);
}
function photoIds(request: NextRequest) {
  const match = request.nextUrl.pathname.match(/^\/api\/v1\/donations\/([^/]+)\/photos(?:\/([^/]+))?$/);
  return { listingId: parse(IdSchema, match?.[1]), ...(match?.[2] ? { photoId: parse(IdSchema, match[2]) } : {}) };
}

function photoHandler(operation: "UPLOAD" | "READ" | "DELETE") {
  return async (request: NextRequest) => {
    const requestId = randomUUID();
    let context: ReturnType<typeof createRequestClient> | undefined;
    try {
      const ids = photoIds(request);
      if (operation !== "READ") checkOrigin(request, policy.appUrl);
      context = createRequestClient(request);
      if (operation !== "READ" || request.cookies.getAll().some(({ name }) => name.startsWith("orpon-auth"))) {
        const { data, error } = await context.client.auth.getUser();
        if (error?.status && error.status >= 500) throw providerFailure(error);
        if (error || !data.user) {
          if (operation !== "READ") throw new ApiFailure("UNAUTHENTICATED", "Sign in to manage donation photos.");
          context = createRequestClient(request, { anonymous: true });
        }
      }
      const rpc = async (command: string, payload: Record<string, unknown>) => {
        const { data, error } = await context!.client.rpc("orpon_photos", { p_command: command, p_payload: payload });
        if (error) throw providerFailure(error);
        return data;
      };
      if (operation === "READ") {
        const photo = await rpc("getPhoto", ids);
        const deliveryUrl = cloudinarySamplePhotoUrl(photo.deliveryUrl);
        if (deliveryUrl) return context.finish(NextResponse.redirect(deliveryUrl, { status: 307, headers: { "cache-control": "private, no-store" } }));
        const { data, error } = await context.client.storage.from(BUCKET).download(photo.path);
        if (error || !data) throw new ApiFailure("BACKEND_UNAVAILABLE", "This image is temporarily unavailable.");
        return context.finish(new NextResponse(await data.arrayBuffer(), { headers: { "content-type": "image/webp", "content-disposition": 'inline; filename="donation.webp"', "content-security-policy": "default-src 'none'; sandbox" } }));
      }
      if (operation === "DELETE") {
        const body = await readJson(request);
        if (typeof body !== "object" || body === null || Array.isArray(body) || Object.keys(body).length !== 0) throw new ApiFailure("VALIDATION_ERROR", "Use an empty delete request.");
        const photo = await rpc("removePhoto", ids);
        if (!photo.deliveryUrl) {
          const { error } = await context.client.storage.from(BUCKET).remove([photo.path]);
          if (error) throw providerFailure(error);
        }
        await rpc("discardPhoto", ids);
        return context.finish(NextResponse.json({ data: { deleted: true }, meta: { requestId } }));
      }
      // Authorization precedes decoding the potentially expensive image.
      await rpc("authorizeUpload", { listingId: ids.listingId });
      const photoId = parse(IdSchema, request.headers.get("idempotency-key"));
      const image = await readPhoto(request);
      const reserved = await rpc("reservePhoto", { listingId: ids.listingId, photoId, digest: image.digest, byteLength: image.data.length, width: image.width, height: image.height });
      if (reserved.state !== "READY") {
        const storage = context.client.storage.from(BUCKET);
        const { error } = await storage.upload(reserved.path, image.data, { contentType: "image/webp", upsert: false, cacheControl: "0" });
        if (error) {
          // An uncertain upload may have succeeded. Complete it only if the stored bytes agree.
          const previous = await storage.download(reserved.path);
          if (!previous.data || createHash("sha256").update(Buffer.from(await previous.data.arrayBuffer())).digest("hex") !== image.digest) throw providerFailure(error);
        }
        await rpc("completePhoto", { listingId: ids.listingId, photoId });
      }
      return context.finish(NextResponse.json(successSchema(DonationPhotoSchema).parse({ data: { id: photoId, width: image.width, height: image.height, byteLength: image.data.length, contentType: "image/webp" }, meta: { requestId } }), { status: 201 }));
    } catch (error) {
      const failure = errorEnvelope(error, requestId);
      const response = NextResponse.json(failure.body, { status: failure.status, headers: { "cache-control": "private, no-store", "x-content-type-options": "nosniff" } });
      return context ? context.finish(response) : response;
    }
  };
}
export const uploadDonationPhoto = photoHandler("UPLOAD");
export const readDonationPhoto = photoHandler("READ");
export const deleteDonationPhoto = photoHandler("DELETE");

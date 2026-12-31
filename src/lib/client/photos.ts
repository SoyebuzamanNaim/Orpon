import { donationPhotoUploadEndpoint, DonationPhotoSchema } from "@/contracts/rescue";
import { ErrorEnvelopeSchema, IdSchema, successSchema } from "@/contracts/common";
import { ApiRequestError, sessionExpiryGuard } from "./api";

export async function uploadPhoto(listingId: string, file: File, key: string) {
  if (!IdSchema.safeParse(listingId).success || !IdSchema.safeParse(key).success) throw new ApiRequestError("Reopen this donation before uploading.", "VALIDATION_ERROR");
  if (!navigator.onLine) throw new ApiRequestError("Reconnect before uploading a photo.", "OFFLINE");
  if (file.size > donationPhotoUploadEndpoint.maxBytes || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new ApiRequestError("Choose a JPEG, PNG or WebP image up to 4 MiB.", "VALIDATION_ERROR", {}, 400);
  const body = new FormData(); body.set("file", file);
  const expireSession = sessionExpiryGuard();
  let response: Response;
  try { response = await fetch(donationPhotoUploadEndpoint.path.replace("{id}", listingId), { method: "POST", headers: { "Idempotency-Key": key }, body, credentials: "same-origin", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(30_000) }); }
  catch { throw new ApiRequestError("Upload could not be confirmed. Keep the file selected and retry, or remove its pending entry.", "NETWORK_ERROR"); }
  let payload: unknown;
  try { payload = await response.json(); }
  catch { throw new ApiRequestError("The upload returned an unreadable response. Refresh the donation before retrying.", "INVALID_RESPONSE"); }
  if (!response.ok) {
    if (response.status === 401) expireSession();
    const error = ErrorEnvelopeSchema.safeParse(payload);
    throw new ApiRequestError(error.success ? error.data.error.message : "This photo could not be saved.", error.success ? error.data.error.code : "INVALID_RESPONSE", {}, response.status);
  }
  const parsed = successSchema(DonationPhotoSchema).safeParse(payload);
  if (!parsed.success) throw new ApiRequestError("The upload returned an invalid photo record. Refresh before retrying.", "INVALID_RESPONSE");
  return parsed.data;
}

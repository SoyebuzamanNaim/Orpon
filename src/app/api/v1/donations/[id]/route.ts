import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { IdSchema } from "@/contracts/common";
import { DeleteDonationInputSchema, DeleteDonationSchema } from "@/contracts/rescue";
import { successSchema } from "@/contracts/common";
import { createRequestClient } from "@/server/auth/client";
import { policy } from "@/server/config/env";
import { ApiFailure, checkOrigin, errorEnvelope, parse, providerFailure, readJson } from "@/server/http";
import { createRescueHandler } from "@/server/rescue";

export const GET = createRescueHandler("getDonation");
export const PATCH = createRescueHandler("updateDonation");

export async function DELETE(request: NextRequest) {
  const requestId = randomUUID();
  let context: ReturnType<typeof createRequestClient> | undefined;
  try {
    checkOrigin(request, policy.appUrl);
    const match = request.nextUrl.pathname.match(/^\/api\/v1\/donations\/([^/]+)$/);
    const id = parse(IdSchema, match?.[1]);
    const body = parse(DeleteDonationInputSchema, await readJson(request));
    const key = request.headers.get("idempotency-key");
    if (key && !/^[A-Za-z0-9_-]{8,128}$/.test(key)) throw new ApiFailure("VALIDATION_ERROR", "Use a valid Idempotency-Key.");
    context = createRequestClient(request);
    const { data: userData, error: userError } = await context.client.auth.getUser();
    if (userError?.status && userError.status >= 500) throw providerFailure(userError);
    if (userError || !userData.user) throw new ApiFailure("UNAUTHENTICATED", "Sign in to continue.");

    // Best-effort cleanup of stored (non-Cloudinary) photo objects only when deletion is eligible.
    const { data: listing } = await context.client.rpc("orpon_rescue", { p_command: "getDonation", p_payload: { id }, p_idempotency_key: null });
    const canDelete = Array.isArray(listing?.eligibleActions) && listing.eligibleActions.includes("DELETE");
    if (canDelete) {
      const photos: Array<{ id: string; state?: string }> = Array.isArray(listing?.photos) ? listing.photos : [];
      for (const photo of photos) {
        const { data: removed } = await context.client.rpc("orpon_photos", { p_command: "removePhoto", p_payload: { listingId: id, photoId: photo.id } });
        if (removed && !removed.deliveryUrl && typeof removed.path === "string") {
          await context.client.storage.from("orpon-resource-photos").remove([removed.path]);
        }
        await context.client.rpc("orpon_photos", { p_command: "discardPhoto", p_payload: { listingId: id, photoId: photo.id } });
      }
    }

    const { data, error } = await context.client.rpc("orpon_rescue", {
      p_command: "deleteDonation",
      p_payload: { id, reason: body.reason },
      p_idempotency_key: key,
    });
    if (error) throw providerFailure(error);
    return context.finish(NextResponse.json(successSchema(DeleteDonationSchema).parse({ data, meta: { requestId } })));
  } catch (error) {
    const failure = errorEnvelope(error, requestId);
    const response = NextResponse.json(failure.body, { status: failure.status, headers: { "cache-control": "private, no-store", "x-content-type-options": "nosniff" } });
    return context ? context.finish(response) : response;
  }
}

import { expect, test } from "@playwright/test";
import sharp from "sharp";
import type { DonationDTO } from "../../src/contracts";
import { failure, individualSession, isolateApi, success } from "./support/isolated-api";

const listingId = "e1000000-0000-4000-8000-000000000001";
const templateId = "e2000000-0000-4000-8000-000000000001";
const missingTemplateId = "e2000000-0000-4000-8000-000000000002";
const template = { id: templateId, name: "Synthetic books", organizationId: null, template: { kind: "ITEM", title: "Saved synthetic books", description: "Reusable fictional details", category: "BOOKS", unit: "UNIT", condition: "GOOD" } };

for (const destination of ["missing", "new"] as const) {
  test(`donation editor clears the old template when switching to ${destination}`, async ({ page }) => {
    await isolateApi(page, { session: individualSession, handle: async (route, url) => {
      if (url.pathname === `/api/v1/listing-templates/${templateId}`) { await success(route, template); return true; }
      if (url.pathname === `/api/v1/listing-templates/${missingTemplateId}`) { await failure(route, 404, "NOT_FOUND", "Template unavailable."); return true; }
      return false;
    } });
    await page.goto(`/portal/donations/new?templateId=${templateId}`);
    await expect(page.getByLabel("Title", { exact: true })).toHaveValue(template.template.title);
    await page.evaluate((query) => window.history.pushState(null, "", `/portal/donations/new${query}`), destination === "missing" ? `?templateId=${missingTemplateId}` : "");
    if (destination === "missing") {
      await expect(page.getByRole("heading", { name: "Donation unavailable" })).toBeVisible();
      await expect(page.getByLabel("Title", { exact: true })).toHaveCount(0);
    } else {
      await expect(page.getByLabel("Title", { exact: true })).toHaveValue("");
      await expect(page.getByLabel("Title", { exact: true })).toBeEditable();
    }
  });
}

test("an uncertain third photo can retry the same reservation at the photo limit", async ({ page }) => {
  const photo = (id: string, state: "READY" | "PENDING") => ({ id, state, width: 1, height: 1, byteLength: 50, contentType: "image/webp" as const, canDelete: true });
  const photos: DonationDTO["photos"] = [photo("e3000000-0000-4000-8000-000000000001", "READY"), photo("e3000000-0000-4000-8000-000000000002", "READY")];
  const future = new Date(Date.now() + 3_600_000).toISOString();
  const listing: DonationDTO = { id: listingId, kind: "ITEM", title: "Synthetic photo retry", description: "Fictional resource for interrupted upload checks", category: "BOOKS", unit: "UNIT", offeredQuantity: 3, availableQuantity: 0, reservedQuantity: 0, inCustodyQuantity: 0, deliveredQuantity: 0, quarantinedQuantity: 0, withdrawnQuantity: 3, status: "DRAFT", area: "Demo North", publicPin: { latitude: 23.81, longitude: 90.41 }, pickupWindow: { start: future, end: future }, cutoff: future, batchId: null, food: null, condition: "GOOD", synthetic: true, eligibleActions: ["EDIT"], reasons: [], photos };
  let uploads = 0, reservedId = "";
  await isolateApi(page, { session: individualSession, handle: async (route, url) => {
    if (url.pathname === `/api/v1/donations/${listingId}`) { await success(route, listing); return true; }
    if (url.pathname === "/api/v1/me/needs") { await success(route, [], null); return true; }
    if (url.pathname === `/api/v1/donations/${listingId}/photos`) {
      uploads++;
      const key = route.request().headers()["idempotency-key"];
      if (uploads === 1) {
        reservedId = key; photos.push(photo(key, "PENDING"));
        await failure(route, 503, "BACKEND_UNAVAILABLE", "Upload uncertain; retry.");
      } else {
        expect(key).toBe(reservedId);
        photos[2] = photo(key, "READY");
        const saved = photos[2];
        await success(route, { id: saved.id, width: saved.width, height: saved.height, byteLength: saved.byteLength, contentType: saved.contentType });
      }
      return true;
    }
    if (url.pathname.includes("/photos/")) { await route.fulfill({ status: 200, contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j6L8AAAAASUVORK5CYII=", "base64") }); return true; }
    return false;
  } });
  await page.goto(`/donations/${listingId}`);
  await page.getByLabel("Resource photo").setInputFiles({ name: "synthetic.png", mimeType: "image/png", buffer: Buffer.from("synthetic test fixture") });
  const upload = page.getByRole("button", { name: "Upload resource photo" });
  await upload.click();
  await expect(page.getByText("Upload or removal is unfinished.", { exact: false })).toBeVisible();
  await expect(upload).toBeEnabled();
  await upload.click();
  await expect(page.getByText("Photo saved.", { exact: false })).toBeVisible();
  expect(uploads).toBe(2);
});


for (const width of [390, 1440]) {
  test(`listing photo stays inside its preview without covering the title at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const photoId = "e3000000-0000-4000-8000-000000000004";
    const future = new Date(Date.now() + 3_600_000).toISOString();
    const listing: DonationDTO = { id: listingId, kind: "ITEM", title: "Books in good condition", description: "Clean books available for a community reading room.", category: "BOOKS", unit: "UNIT", offeredQuantity: 3, availableQuantity: 3, reservedQuantity: 0, inCustodyQuantity: 0, deliveredQuantity: 0, quarantinedQuantity: 0, withdrawnQuantity: 0, status: "PUBLISHED", area: "Northside", publicPin: { latitude: 23.81, longitude: 90.41 }, pickupWindow: { start: new Date().toISOString(), end: future }, cutoff: future, batchId: null, food: null, condition: "GOOD", synthetic: true, eligibleActions: ["REQUEST"], reasons: [], photos: [{ id: photoId, width: 800, height: 500, byteLength: 1000, contentType: "image/webp", state: "READY", canDelete: false }] };
    const bytes = await sharp({ create: { width: 800, height: 500, channels: 3, background: "#365e69" } }).webp().toBuffer();
    await isolateApi(page, { handle: async (route, url) => {
      if (url.pathname === "/api/v1/donations") { await success(route, [listing], null); return true; }
      if (url.pathname === `/api/v1/donations/${listingId}/photos/${photoId}`) { await route.fulfill({ status: 200, contentType: "image/webp", body: bytes }); return true; }
      return false;
    } });
    await page.goto("/explore");
    const photo = page.getByRole("img", { name: `Resource: ${listing.title}`, exact: true });
    await expect.poll(() => photo.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
    const bounds = await photo.evaluate((image) => {
      const visual = image.parentElement!.getBoundingClientRect();
      const photo = image.getBoundingClientRect();
      return { visualBottom: visual.bottom, photoBottom: photo.bottom };
    });
    expect(bounds.photoBottom).toBeLessThanOrEqual(bounds.visualBottom + 1);
    await page.getByRole("heading", { name: listing.title, exact: true }).getByRole("link").click();
    await expect(page).toHaveURL(new RegExp(`/donations/${listingId}$`));
  });
}

import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { future, jsonRequest, localDateTime, localIntegrationEnabled, localPersonas } from "./support/local-accounts";

test.use({ trace: "off", screenshot: "off", video: "off" });
test("independent donor and recipient complete a donation found at a shared map location", async ({ browser }) => {
  test.skip(!localIntegrationEnabled, "Requires the disposable local database and synthetic accounts.");
  test.setTimeout(120_000);
  const persona = await localPersonas(browser);
  const donor = await persona("donor");
  const receiver = await persona("receiver");
  const marker = randomUUID().slice(0, 8);
  const title = `Journey ${marker} books`;
  const secondTitle = `Journey ${marker} notebooks`;
  try {
    await donor.page.goto("/portal/donations/new");
    await donor.page.getByLabel("Offer for", { exact: true }).selectOption("");
    await donor.page.getByLabel("Title", { exact: true }).fill(title);
    await donor.page.getByLabel("Description", { exact: true }).fill("Fictional books for a disposable donation journey.");
    await donor.page.getByLabel("Category", { exact: true }).filter({ visible: true }).selectOption("BOOKS");
    await donor.page.getByLabel("Quantity", { exact: true }).fill("4");
    await donor.page.getByLabel("Neighborhood or town", { exact: true }).fill("Demo North");
    await donor.page.getByLabel("Approximate latitude", { exact: true }).fill("23.81");
    await donor.page.getByLabel("Approximate longitude", { exact: true }).fill("90.41");
    await donor.page.getByLabel("Pickup opens", { exact: true }).fill(localDateTime(-5));
    await donor.page.getByLabel("Pickup closes", { exact: true }).fill(localDateTime(120));
    await donor.page.getByLabel("Approved pickup point", { exact: true }).fill("60000000-0000-4000-8000-000000000001");
    await donor.page.getByRole("button", { name: "Review donation", exact: true }).click();
    const creation = donor.page.waitForResponse(r => new URL(r.url()).pathname === "/api/v1/donations" && r.request().method() === "POST");
    await donor.page.getByRole("button", { name: "Save donation", exact: true }).click();
    const created = await creation;
    expect(created.status()).toBe(201);
    const listing = (await created.json()).data;
    await donor.page.getByLabel("Available action", { exact: true }).selectOption("PUBLISH");
    await donor.page.getByLabel("Reason", { exact: true }).filter({ visible: true }).fill("Publish synthetic journey offer");
    const publication = donor.page.waitForResponse(r => new URL(r.url()).pathname === `/api/v1/donations/${listing.id}/actions` && r.request().method() === "POST");
    await donor.page.getByRole("button", { name: "Apply action", exact: true }).click();
    expect((await publication).status()).toBe(200);

    const second = await jsonRequest(donor.page, "/donations", "POST", { kind: "ITEM", title: secondTitle, description: "Second fictional offer at the same public location.", category: "BOOKS", unit: "UNIT", quantity: 1, area: "Demo North", publicPin: { latitude: 23.81, longitude: 90.41 }, pickupPointId: "60000000-0000-4000-8000-000000000001", pickupWindow: { start: future(-5), end: future(120) }, condition: "GOOD" }, 201);
    await jsonRequest(donor.page, `/donations/${second.id}/actions`, "POST", { action: "PUBLISH", reason: "Publish second synthetic offer" });

    await receiver.page.goto(`/explore?search=${encodeURIComponent(marker)}`);
    await expect(receiver.page.getByRole("link", { name: title, exact: true })).toBeVisible();
    await expect(receiver.page.getByRole("link", { name: secondTitle, exact: true })).toBeVisible();
    await receiver.page.getByRole("button", { name: "Show map" }).click();
    const map = receiver.page.getByRole("region", { name: /Approximate resource locations/ });
    await expect(map.locator(".leaflet-interactive")).toHaveCount(1);
    await map.locator(".leaflet-interactive").click();
    await expect(map.getByText("2 offers at this approximate location").first()).toBeVisible();
    await map.getByRole("button", { name: title, exact: true }).click();
    await expect(receiver.page.locator("article").filter({ has: receiver.page.getByRole("link", { name: title, exact: true }) }).getByRole("button", { name: "Locate on map" })).toHaveAttribute("aria-pressed", "true");
    await receiver.page.getByRole("link", { name: title, exact: true }).click();
    await receiver.page.getByLabel("Quantity (Unit)", { exact: true }).fill("3");
    await receiver.page.getByLabel("Pickup method", { exact: true }).selectOption("SELF_PICKUP");
    const request = receiver.page.waitForResponse(r => new URL(r.url()).pathname === "/api/v1/claims" && r.request().method() === "POST");
    await receiver.page.getByRole("button", { name: "Request quantity", exact: true }).click();
    const response = await request;
    expect(response.status()).toBe(201);
    const claim = (await response.json()).data;
    expect(claim.state).toBe("REQUESTED");
    const before = await jsonRequest(donor.page, `/donations/${listing.id}`);
    expect(before.availableQuantity).toBe(4);
    expect(before.reservedQuantity).toBe(0);
    await donor.page.goto(`/portal/claims/${claim.id}`);
    await donor.page.getByLabel("Claim action", { exact: true }).selectOption("APPROVE");
    await donor.page.getByLabel("Quantity to approve", { exact: true }).fill("2");
    await donor.page.getByLabel("Reason", { exact: true }).filter({ visible: true }).fill("Approve two fictional books");
    const approval = donor.page.waitForResponse(r => new URL(r.url()).pathname === `/api/v1/claims/${claim.id}/actions` && r.request().method() === "POST");
    await donor.page.getByRole("button", { name: "Request claim update", exact: true }).click();
    const approved = await approval;
    expect(approved.status()).toBe(200);
    const allocation = (await approved.json()).data;
    expect(allocation.state).toBe("RESERVED");
    expect(allocation.allocatedQuantity).toBe(2);
    for (const stage of ["PICKUP", "RECEIPT"]) {
      const pin = await jsonRequest(donor.page, `/tasks/${allocation.taskId}/handover-token`, "POST", { stage });
      const result = await jsonRequest(receiver.page, `/tasks/${allocation.taskId}/redeem-handover`, "POST", { stage, token: pin.token, safetyConfirmed: true });
      expect(result.stage).toBe(stage === "PICKUP" ? "PICKED_UP" : "CONFIRMED");
    }
    const stock = await jsonRequest(receiver.page, `/donations/${listing.id}`);
    expect([stock.availableQuantity, stock.reservedQuantity, stock.deliveredQuantity]).toEqual([2, 0, 2]);
    expect((await jsonRequest(receiver.page, `/claims/${claim.id}`)).state).toBe("CONFIRMED");
  } finally {
    await Promise.all([donor.context.close(), receiver.context.close()]);
  }
});

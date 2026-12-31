import { expect, test } from "@playwright/test";
import { individualSession, isolateApi, organizationId, publicOrganization, success } from "./support/isolated-api";

const firstPoint = "60000000-0000-4000-8000-000000000001";
const otherReference = "60000000-0000-4000-8000-000000000099";

test("new donations default to personal ownership even with an active organization", async ({ page }) => {
  await isolateApi(page, { session: { ...individualSession, memberships: [{ organizationId, role: "OWNER", state: "ACTIVE" }] } });
  await page.goto("/portal/donations/new");
  const offerFor = page.getByLabel("Offer for", { exact: true });
  await expect(offerFor).toHaveValue("");
  await offerFor.selectOption(organizationId);
  await expect(offerFor).toHaveValue(organizationId);
});

test("late pickup suggestions retain a typed reference outside the suggestion page", async ({ page }) => {
  let release!: () => void;
  const ready = new Promise<void>(resolve => { release = resolve; });
  await isolateApi(page, { session: individualSession, handle: async (route, url) => {
    if (url.pathname !== "/api/v1/pickup-points") return false;
    await ready;
    await success(route, [{ id: firstPoint, name: "Synthetic first point", area: "Demo North", latitude: 23.81, longitude: 90.41, approved: true, foodAllowed: true, synthetic: true }], otherReference);
    return true;
  } });
  await page.goto("/portal/donations/new");
  const pickup = page.getByLabel("Approved pickup point", { exact: true });
  await pickup.fill(otherReference);
  release();
  await expect(page.locator(`datalist option[value="${firstPoint}"]`)).toHaveCount(1);
  await expect(pickup).toHaveValue(otherReference);
  await expect(pickup).toBeEditable();
  await page.getByLabel("Choose a pickup point").selectOption({ label: "Synthetic first point — Demo North (food & items)" });
  await expect(pickup).toHaveValue(firstPoint);
});

test("sponsor suggestions allow recipients beyond page one and exclude closed campaign choices", async ({ page }) => {
  await isolateApi(page, { session: { ...individualSession, roles: ["INDIVIDUAL", "SPONSOR"], memberships: [{ organizationId, role: "OWNER", state: "ACTIVE" }] }, handle: async (route, url) => {
    if (url.pathname === "/api/v1/organizations") { await success(route, [publicOrganization], otherReference); return true; }
    if (url.pathname === "/api/v1/sponsor-offers") { await success(route, [], null); return true; }
    if (url.pathname === "/api/v1/campaigns") {
      await success(route, [{ id: firstPoint, title: "Synthetic closed campaign", objective: "Fictional resources only", organizerOrgId: organizationId, deadline: "2099-01-01T00:00:00.000Z", status: "CLOSED", targets: [], participantCount: 1, synthetic: true }], null);
      return true;
    }
    return false;
  } });
  await page.goto("/portal/sponsor");
  await expect(page.locator(`datalist option[value="${organizationId}"]`)).toHaveCount(1);
  const recipient = page.getByLabel("Recipient organization", { exact: true });
  await recipient.fill(otherReference);
  await expect(recipient).toHaveValue(otherReference);
  await expect(page.locator(`datalist option[value="${firstPoint}"]`)).toHaveCount(0);
});

test("explore filters survive reload and can be cleared", async ({ page }) => {
  await isolateApi(page, { handle: async (route, url) => {
    if (url.pathname !== "/api/v1/donations") return false;
    await success(route, [], null); return true;
  } });
  await page.goto("/explore");
  await page.getByLabel("Search", { exact: true }).fill("books");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page).toHaveURL(/search=books/);
  await page.reload();
  await expect(page.getByLabel("Search", { exact: true })).toHaveValue("books");
  await page.getByRole("button", { name: "Clear filters", exact: true }).click();
  await expect(page).toHaveURL(/\/explore$/);
  await expect(page.getByLabel("Search", { exact: true })).toHaveValue("");
});

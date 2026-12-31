import { expect, test } from "@playwright/test";
import { isolateApi, publicOrganization, success } from "./support/isolated-api";

const cursor = "70000000-0000-4000-8000-000000000001";

test("a new campaign search starts from the first result page", async ({ page }) => {
  await isolateApi(page, { handle: async (route, url) => {
    if (url.pathname !== "/api/v1/campaigns") return false;
    await success(route, [], url.searchParams.has("cursor") ? null : cursor);
    return true;
  } });
  await page.goto("/campaigns");
  await page.getByRole("button", { name: "Next page", exact: true }).click();
  await expect(page.getByRole("button", { name: "Back to first page" })).toBeVisible();
  await page.getByRole("searchbox").fill("school supplies");
  const request = page.waitForRequest(r => new URL(r.url()).pathname === "/api/v1/campaigns" && new URL(r.url()).searchParams.get("search") === "school supplies");
  await page.getByRole("button", { name: /^Search/ }).click();
  expect(new URL((await request).url()).searchParams.has("cursor")).toBe(false);
});

test("campaign category filtering uses the server query and survives pagination", async ({ page }) => {
  await isolateApi(page, { handle: async (route, url) => {
    if (url.pathname !== "/api/v1/campaigns") return false;
    await success(route, [], url.searchParams.has("cursor") ? null : cursor);
    return true;
  } });
  await page.goto("/campaigns");
  await page.getByLabel("Resource category", { exact: true }).selectOption("BOOKS");
  const filtered = page.waitForRequest(r => new URL(r.url()).searchParams.get("category") === "BOOKS");
  await page.getByRole("button", { name: "Search campaigns", exact: true }).click();
  expect(new URL((await filtered).url()).searchParams.has("cursor")).toBe(false);
  const next = page.waitForRequest(r => new URL(r.url()).searchParams.get("cursor") === cursor);
  await page.getByRole("button", { name: "Next page", exact: true }).click();
  expect(new URL((await next).url()).searchParams.get("category")).toBe("BOOKS");
});

test("partner area and capability filters apply before server pagination", async ({ page }) => {
  await isolateApi(page, { handle: async (route, url) => {
    if (url.pathname !== "/api/v1/organizations") return false;
    await success(route, [publicOrganization], url.searchParams.has("cursor") ? null : cursor);
    return true;
  } });
  await page.goto("/partners");
  await page.getByRole("button", { name: "Next page", exact: true }).click();
  await expect(page.getByRole("button", { name: "Back to first page" })).toBeVisible();
  await page.getByLabel("Community area", { exact: true }).fill("Demo South");
  await page.getByLabel("Capability", { exact: true }).fill("PACKAGING");
  const filtered = page.waitForRequest(r => new URL(r.url()).searchParams.get("capability") === "PACKAGING");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const query = new URL((await filtered).url()).searchParams;
  expect(query.get("area")).toBe("Demo South");
  expect(query.has("cursor")).toBe(false);
});

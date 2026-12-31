import { expect, test } from "@playwright/test";
import { isolateApi, success } from "./support/isolated-api";

test("home participation choices lead to the appropriate real workflow", async ({
  page,
}) => {
  await isolateApi(page);
  await page.goto("/");
  await expect
    .poll(() =>
      page
        .locator("main img")
        .evaluate((image) => (image as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
  const roles = page.getByRole("group", { name: "Choose how to participate" });
  const panel = page.getByRole("region", { name: "What brings you to Orpon?" });
  await expect(
    panel.getByRole("link", { name: "Create a donation" }),
  ).toHaveAttribute("href", "/portal/donations/new");
  await roles.getByRole("button", { name: "We need resources" }).focus();
  await page.keyboard.press("Enter");
  await expect(
    roles.getByRole("button", { name: "We need resources" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    panel.getByRole("link", { name: "Post a community need" }),
  ).toHaveAttribute("href", "/portal/needs/new");
  await expect(
    panel.getByRole("link", { name: "Create a donation" }),
  ).toHaveCount(0);
  await roles.getByRole("button", { name: "I can help with delivery" }).click();
  await expect(
    panel.getByRole("link", { name: "Find pickup & delivery tasks" }),
  ).toHaveAttribute("href", "/portal/tasks");
  await expect(roles.locator('[aria-pressed="true"]')).toHaveCount(1);
});

test("mobile filters stay compact and preserve the resource type when searching an area", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let searched = false;
  await isolateApi(page, {
    handle: async (route, url) => {
      if (url.pathname !== "/api/v1/donations") return false;
      if (url.searchParams.get("area") === "Demo North") {
        expect(url.searchParams.get("kind")).toBe("FOOD");
        searched = true;
      }
      await success(route, [], null);
      return true;
    },
  });
  await page.goto("/explore?kind=FOOD");
  await expect(page.getByLabel("Search", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Area", { exact: true })).toBeHidden();
  await page.getByRole("button", { name: "Show filters", exact: true }).click();
  await expect(page.getByLabel("Resource type")).toHaveValue("FOOD");
  await page.getByLabel("Area", { exact: true }).fill("Demo North");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect.poll(() => searched).toBe(true);
  await page.getByRole("button", { name: "Hide filters", exact: true }).click();
  await expect(page.getByLabel("Area", { exact: true })).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Search", exact: true }),
  ).toBeVisible();
});

test("the illustrative rescue exposes different responsibilities and the confirmed outcome", async ({
  page,
}) => {
  await isolateApi(page);
  await page.goto("/");
  const story = page.getByRole("region", {
    name: "A donation is only the beginning.",
  });
  await expect(
    story.getByText("An illustrative rescue, not a live listing."),
  ).toBeVisible();
  await expect(
    story.getByRole("button", { name: "Previous step" }),
  ).toBeDisabled();
  await story.getByRole("button", { name: "Next step" }).click();
  await expect(
    story.getByRole("heading", { name: "A community partner can use it." }),
  ).toBeVisible();
  await story
    .getByRole("button", { name: "4 Confirm delivery", exact: true })
    .click();
  await expect(
    story.getByText("Pledges stay separate from confirmed delivery"),
  ).toBeVisible();
  await expect(
    story.getByRole("link", { name: "Understand shared impact" }),
  ).toHaveAttribute("href", "/impact");
  await expect(story.getByRole("button", { name: "Next step" })).toBeDisabled();
  await story.getByRole("button", { name: "Previous step" }).click();
  await expect(
    story.getByRole("link", { name: "View pickup & delivery" }),
  ).toHaveAttribute("href", "/portal/tasks");
});

test("homepage resource paths open discovery with the corresponding server-side filter", async ({
  page,
}) => {
  const kinds: string[] = [];
  await isolateApi(page, {
    handle: async (route, url) => {
      if (url.pathname !== "/api/v1/donations") return false;
      kinds.push(url.searchParams.get("kind") ?? "");
      await success(route, [], null);
      return true;
    },
  });
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Ways to share and help" })
    .getByRole("link", { name: "Rescue surplus food", exact: false })
    .click();
  await expect(page).toHaveURL(/\/explore\?kind=FOOD$/);
  await expect(page.getByLabel("Resource type")).toHaveValue("FOOD");
  await expect.poll(() => kinds.includes("FOOD")).toBe(true);
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Ways to share and help" })
    .getByRole("link", { name: "Give useful items a next home", exact: false })
    .click();
  await expect(page).toHaveURL(/\/explore\?kind=ITEM$/);
  await expect(page.getByLabel("Resource type")).toHaveValue("ITEM");
  await expect.poll(() => kinds.includes("ITEM")).toBe(true);
});

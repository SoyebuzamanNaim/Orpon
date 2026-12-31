import { expect, test } from "@playwright/test";
import {
  adminSession,
  isolateApi,
  publicOrganization,
  success,
} from "./support/isolated-api";

const organization = "20000000-0000-4000-8000-000000000001";
const operationalSession = {
  ...adminSession,
  roles: [
    "INDIVIDUAL",
    "ADMIN",
    "VOLUNTEER",
    "NGO",
    "SPONSOR",
  ] as typeof adminSession.roles,
  memberships: [
    {
      organizationId: organization,
      role: "OWNER" as const,
      state: "ACTIVE" as const,
    },
  ],
};

test.describe("integrated navigation and unavailable-service presentation", () => {
  test("all remaining workspace routes render on mobile without crashes or invented success", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await isolateApi(page, {
      session: operationalSession,
      handle: async (route, url) => {
        if (url.pathname === `/api/v1/organizations/${organization}`) {
          await success(route, publicOrganization);
          return true;
        }
        return false;
      },
    });
    for (const path of [
      "/portal/donations",
      "/portal/donations/new",
      "/portal/needs",
      "/portal/needs/new",
      "/portal/claims",
      "/portal/tasks",
      "/portal/capacity",
      "/portal/partnerships",
      "/portal/campaigns",
      "/portal/campaigns/new",
      "/portal/messages",
      "/portal/notifications",
      "/portal/availability",
      "/portal/pickup-points",
      "/portal/recurrences",
      "/portal/analytics",
      "/portal/sponsor",
      "/portal/templates",
      "/portal/team",
      "/portal/receipts",
      "/portal/moderation",
    ]) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      await expect(page.locator("#main-content h1"), path).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
        path,
      ).toBe(true);
      await expect(
        page.getByText("Saved. The server has confirmed this change.", {
          exact: true,
        }),
      ).toHaveCount(0);
    }
    expect(errors).toEqual([]);
  });

  test("public sections stay readable with failed services and keyboard navigation", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 375, height: 812 });
    await isolateApi(page);
    for (const path of [
      "/",
      "/explore",
      "/needs",
      "/partners",
      "/campaigns",
      "/impact",
      "/offline",
    ]) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      await expect(page.locator("#main-content h1"), path).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
        path,
      ).toBe(true);
      await page.keyboard.press("Tab");
      await expect(
        page.getByRole("link", { name: "Skip to content" }),
      ).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page.locator("#main-content")).toBeFocused();
    }
  });
});

for (const width of [768, 1440]) {
  test(`tablet and desktop layouts stay within the viewport at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1024 });
    await isolateApi(page, { session: operationalSession, handle: async (route, url) => {
      if (url.pathname === `/api/v1/organizations/${organization}`) { await success(route, publicOrganization); return true; }
      return false;
    } });
    for (const path of ["/explore", "/campaigns", "/portal/donations/new", "/portal/analytics", "/portal/sponsor", "/portal/pickup-points", "/portal/team"]) {
      await page.goto(path);
      await expect(page.locator("#main-content h1")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path).toBe(true);
    }
  });
}

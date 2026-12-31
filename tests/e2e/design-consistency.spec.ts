import { expect, test } from "@playwright/test";
import {
  individualSession,
  isolateApi,
  publicOrganization,
  success,
} from "./support/isolated-api";

// UI-only fixtures. These do not establish hosted service or database readiness.
for (const width of [390, 1440]) {
  test.describe(`shared page experience at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    for (const path of ["/login", "/register"]) {
      test(`password visibility preserves the entry and never submits ${path}`, async ({
        page,
      }) => {
        let writes = 0;
        await isolateApi(page, {
          handle: async (route) => {
            if (route.request().method() !== "GET") writes++;
            return false;
          },
        });
        await page.goto(path);
        const password = page.getByLabel("Password", { exact: true });
        await password.fill("Fictional entry for UI review");
        await expect(password).toHaveAttribute("type", "password");
        const show = page.getByRole("button", {
          name: "Show password",
          exact: true,
        });
        await show.focus();
        await page.keyboard.press("Enter");
        await expect(password).toHaveAttribute("type", "text");
        await expect(password).toHaveValue("Fictional entry for UI review");
        const hide = page.getByRole("button", {
          name: "Hide password",
          exact: true,
        });
        await expect(hide).toHaveAttribute("aria-pressed", "true");
        await hide.click();
        await expect(password).toHaveAttribute("type", "password");
        expect(writes).toBe(0);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        if (process.env.ORPON_UI_REVIEW) {
          await page.screenshot({
            path: test.info().outputPath(`${path.slice(1)}-${width}.png`),
            fullPage: true,
          });
        }
      });
    }

    test("document contents work with the keyboard and fit small screens", async ({
      page,
    }) => {
      await isolateApi(page);
      for (const path of ["/docs", "/safety"]) {
        await page.goto(path);
        const contents = page.getByRole("navigation", {
          name: "On this page",
          exact: true,
        });
        const target = contents.getByRole("link", {
          name:
            path === "/docs"
              ? "Offline and device support"
              : "Privacy and verification",
          exact: true,
        });
        await target.focus();
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(
          path === "/docs" ? /#offline-support$/ : /#privacy$/,
        );
        await expect(
          page.locator(path === "/docs" ? "#offline-support" : "#privacy"),
        ).toBeInViewport();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
      }
      if (process.env.ORPON_UI_REVIEW)
        await page.screenshot({
          path: test.info().outputPath(`safety-${width}.png`),
          fullPage: true,
        });
    });

    test("populated directories retain actual identities and confirmed progress", async ({
      page,
    }) => {
      await isolateApi(page, {
        handle: async (route, url) => {
          if (url.pathname === "/api/v1/organizations") {
            await success(
              route,
              [
                publicOrganization,
                {
                  ...publicOrganization,
                  id: "20000000-0000-4000-8000-000000000002",
                  name: "Synthetic neighborhood library",
                  type: "BUSINESS",
                  capabilities: ["STORAGE"],
                },
              ],
              null,
            );
            return true;
          }
          if (url.pathname === "/api/v1/campaigns") {
            await success(
              route,
              [
                {
                  id: "50000000-0000-4000-8000-000000000001",
                  title: "Synthetic book collection",
                  objective:
                    "Coordinate fictional partners around a shared resource need.",
                  organizerOrgId: publicOrganization.id,
                  deadline: "2099-01-01T10:00:00.000Z",
                  targets: [
                    {
                      id: "50000000-0000-4000-8000-000000000002",
                      category: "BOOKS",
                      quantity: 10,
                      unit: "UNIT",
                      pledged: 8,
                      reserved: 3,
                      confirmed: 2,
                    },
                  ],
                  participantCount: 2,
                  status: "ACTIVE",
                  synthetic: true,
                },
              ],
              null,
            );
            return true;
          }
          return false;
        },
      });
      await page.goto("/partners");
      await expect(
        page.getByRole("heading", {
          name: publicOrganization.name,
          exact: true,
        }),
      ).toBeVisible();
      await expect(
        page.getByRole("list", { name: "Capabilities" }).first(),
      ).toContainText("packaging");
      if (process.env.ORPON_UI_REVIEW)
        await page.screenshot({
          path: test.info().outputPath(`partners-${width}.png`),
          fullPage: true,
        });
      await page.goto("/campaigns");
      await expect(
        page.getByRole("heading", {
          name: "Synthetic book collection",
          exact: true,
        }),
      ).toBeVisible();
      await expect(page.getByRole("progressbar")).toHaveAttribute("value", "2");
      await expect(
        page.getByText("Pledged: 8 UNIT", { exact: true }),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      if (process.env.ORPON_UI_REVIEW)
        await page.screenshot({
          path: test.info().outputPath(`campaigns-${width}.png`),
          fullPage: true,
        });
    });
  });
}

test("workspace context follows navigation and forms keep their labels", async ({
  page,
}) => {
  await isolateApi(page, { session: individualSession });
  await page.goto("/portal/donations/new");
  const context = page.getByRole("navigation", {
    name: "Breadcrumb",
    exact: true,
  });
  await expect(context.getByText("Donations", { exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await page.getByLabel("Title", { exact: true }).fill("Fictional books");
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(
    "Fictional books",
  );
  if (process.env.ORPON_UI_REVIEW)
    await page.screenshot({
      path: test.info().outputPath("donation-form.png"),
      fullPage: true,
    });
  await page.getByRole("link", { name: "Profile", exact: true }).click();
  await expect(context.getByText("Profile", { exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(
    page.getByRole("link", { name: "Profile", exact: true }),
  ).toHaveAttribute("aria-current", "page");
});

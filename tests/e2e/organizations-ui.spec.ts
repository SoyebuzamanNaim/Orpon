import { expect, test } from "@playwright/test";
import {
  failure,
  individualSession,
  isolateApi,
  organizationId,
  publicOrganization,
  success,
  timestamp,
} from "./support/isolated-api";

test.describe("P1 isolated organization browser interactions", () => {
  test("directory search, type filters and pagination send server queries", async ({
    page,
  }) => {
    const queries: URLSearchParams[] = [];
    await isolateApi(page, {
      handle: async (route, url) => {
        if (url.pathname !== "/api/v1/organizations") return false;
        queries.push(url.searchParams);
        if (url.searchParams.has("cursor")) {
          await success(route, [], null);
        } else {
          await success(route, [publicOrganization], "synthetic-next-page");
        }
        return true;
      },
    });
    await page.goto("/partners");
    await expect(
      page.getByRole("link", { name: publicOrganization.name }),
    ).toBeVisible();
    await page.getByLabel("Search organizations").fill("neighborhood");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await expect.poll(() => queries.at(-1)?.get("search")).toBe("neighborhood");
    await page.getByLabel("Organization type").selectOption("NGO");
    await expect.poll(() => queries.at(-1)?.get("type")).toBe("NGO");
    await page.getByRole("button", { name: "Next page" }).click();
    await expect(
      page.getByRole("heading", { name: "No organizations found" }),
    ).toBeVisible();
    expect(queries.at(-1)?.get("cursor")).toBe("synthetic-next-page");
    await page.getByRole("button", { name: "Back to first page" }).click();
    await expect(
      page.getByRole("link", { name: publicOrganization.name }),
    ).toBeVisible();
    expect(queries.at(-1)?.has("cursor")).toBe(false);
  });

  test("public organization detail shows a safe area and capabilities", async ({
    page,
  }) => {
    await isolateApi(page, {
      handle: async (route, url) => {
        if (url.pathname !== `/api/v1/organizations/${organizationId}`)
          return false;
        await success(route, publicOrganization);
        return true;
      },
    });
    await page.goto(`/partners/${organizationId}`);
    await expect(
      page.getByRole("heading", { level: 1, name: publicOrganization.name }),
    ).toBeVisible();
    await expect(page.getByText("Demo South", { exact: true })).toBeVisible();
    await expect(page.getByText("PACKAGING", { exact: true })).toBeVisible();
  });

  test("owner can save an existing organization while its type field stays disabled", async ({
    page,
  }) => {
    const membership = {
      organizationId,
      role: "OWNER" as const,
      state: "ACTIVE" as const,
    };
    let saved: Record<string, unknown> | undefined;
    await isolateApi(page, {
      session: {
        ...individualSession,
        capabilities: [
          ...individualSession.capabilities,
          "ORGANIZATION_UPDATE",
        ],
        memberships: [membership],
      },
      handle: async (route, url) => {
        if (url.pathname !== `/api/v1/organizations/${organizationId}`)
          return false;
        if (route.request().method() === "PATCH") {
          saved = route.request().postDataJSON();
          await success(route, {
            ...publicOrganization,
            ...saved,
            verificationState: "PENDING",
            memberships: [{ ...membership, userId: individualSession.userId }],
            createdAt: timestamp,
            updatedAt: timestamp,
          });
        } else await success(route, publicOrganization);
        return true;
      },
    });
    await page.goto(`/portal/organizations/${organizationId}`);
    await expect(
      page.getByLabel("Organization type", { exact: true }),
    ).toBeDisabled();
    await expect(
      page.getByLabel("Organization type", { exact: true }),
    ).toHaveValue("NGO");
    await page
      .getByLabel("Introduction", { exact: true })
      .fill("Synthetic updated introduction.");
    await page
      .getByRole("button", { name: "Save organization", exact: true })
      .click();
    await expect(
      page.getByRole("status").filter({ hasText: "Organization updated." }),
    ).toBeVisible();
    expect(saved).toMatchObject({
      description: "Synthetic updated introduction.",
    });
    expect(saved).not.toHaveProperty("type");
  });

  test("directory backend failure offers a working retry", async ({ page }) => {
    let unavailable = true;
    await isolateApi(page, {
      handle: async (route, url) => {
        if (url.pathname !== "/api/v1/organizations") return false;
        if (unavailable) {
          await failure(
            route,
            503,
            "BACKEND_UNAVAILABLE",
            "The directory is temporarily unavailable.",
          );
        } else await success(route, [], null);
        return true;
      },
    });
    await page.goto("/partners");
    await expect(
      page
        .getByRole("alert")
        .filter({ hasText: "The directory is temporarily unavailable." }),
    ).toBeVisible();
    unavailable = false;
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(
      page.getByRole("heading", { name: "No organizations found" }),
    ).toBeVisible();
  });

  test("creation form respects server capability denial", async ({ page }) => {
    let writes = 0;
    await isolateApi(page, {
      session: { ...individualSession, capabilities: ["PROFILE_UPDATE"] },
      handle: async (route, url) => {
        if (
          url.pathname !== "/api/v1/organizations" ||
          route.request().method() !== "POST"
        )
          return false;
        writes += 1;
        await failure(route, 403, "FORBIDDEN", "Organization creation denied.");
        return true;
      },
    });
    await page.goto("/portal/organizations/new");
    await expect(
      page.getByText(/permission to create a new organization/i),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Create organization", exact: true }),
    ).toHaveCount(0);
    expect(writes).toBe(0);
  });
});

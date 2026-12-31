import { expect, test } from "@playwright/test";
import {
  individualSession,
  failure,
  isolateApi,
  organizationId,
  publicOrganization,
  success,
  timestamp,
} from "./support/isolated-api";

const partnerId = "20000000-0000-4000-8000-000000000002";
const campaignId = "50000000-0000-4000-8000-000000000001";
const targetId = "50000000-0000-4000-8000-000000000002";
const recordId = "60000000-0000-4000-8000-000000000001";
const organizationSession = {
  ...individualSession,
  roles: ["INDIVIDUAL", "NGO"] as typeof individualSession.roles,
  memberships: [
    { organizationId, role: "OWNER" as const, state: "ACTIVE" as const },
  ],
};
const campaign = {
  id: campaignId,
  title: "Synthetic community resource campaign",
  objective: "Coordinate fictional partners around measured resource targets.",
  organizerOrgId: organizationId,
  deadline: "2099-01-01T10:00:00.000Z",
  targets: [
    {
      id: targetId,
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
};

// All network responses in this suite are explicit isolated test overrides.
// These tests establish UI behavior, never production or backend readiness.
test.describe("P3–P5 isolated community UI", () => {
  test("unavailable campaigns show an honest error without fabricated progress", async ({
    page,
  }) => {
    await isolateApi(page);
    await page.goto("/campaigns");
    await expect(
      page.getByRole("heading", {
        name: "Campaigns that bring partners together",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("alert").filter({ hasText: "not available yet" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
    await expect(page.getByRole("progressbar")).toHaveCount(0);
    await expect(
      page.getByText("No campaigns found", { exact: true }),
    ).toHaveCount(0);
  });

  test("campaign progress counts confirmed quantities separately from pledges", async ({
    page,
  }) => {
    await isolateApi(page, {
      handle: async (route, url) => {
        if (url.pathname === `/api/v1/campaigns/${campaignId}`) {
          await success(route, campaign);
          return true;
        }
        if (url.pathname === `/api/v1/campaigns/${campaignId}/contributions`) {
          await success(route, [], null);
          return true;
        }
        return false;
      },
    });
    await page.goto(`/campaigns/${campaignId}`);
    await expect(
      page.getByRole("heading", { name: campaign.title }),
    ).toBeVisible();
    await expect(
      page.getByText("2 of 10 UNIT confirmed", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Pledged: 8 UNIT", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Reserved: 3 UNIT", { exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("progressbar")).toHaveAttribute("value", "2");
    await expect(
      page.getByRole("button", { name: "Confirm campaign action" }),
    ).toHaveCount(0);
  });

  test("partnership requests use the active organization and remain requested", async ({
    page,
  }) => {
    let created = false;
    const partnership = {
      id: recordId,
      requesterOrgId: organizationId,
      recipientOrgId: partnerId,
      purpose: "Coordinate fictional book collections between partners.",
      responsibilities:
        "Our organization collects and the partner distributes resources.",
      state: "REQUESTED",
      resumeRequestedBy: null,
      history: [],
    };
    await isolateApi(page, {
      session: organizationSession,
      handle: async (route, url) => {
        if (url.pathname === `/api/v1/organizations/${organizationId}`) {
          await success(route, publicOrganization);
          return true;
        }
        if (url.pathname === "/api/v1/organizations") {
          await success(
            route,
            [
              publicOrganization,
              {
                ...publicOrganization,
                id: partnerId,
                name: "Synthetic partner library",
              },
            ],
            null,
          );
          return true;
        }
        if (url.pathname === "/api/v1/partnerships") {
          if (route.request().method() === "POST") {
            expect(route.request().postDataJSON()).toEqual({
              requesterOrgId: organizationId,
              recipientOrgId: partnerId,
              purpose: partnership.purpose,
              responsibilities: partnership.responsibilities,
            });
            expect(route.request().headers()["idempotency-key"]).toMatch(
              /^[0-9a-f-]{36}$/,
            );
            created = true;
            await success(route, partnership);
          } else await success(route, created ? [partnership] : [], null);
          return true;
        }
        return false;
      },
    });
    await page.goto("/portal/partnerships");
    await page
      .getByLabel("Partner organization", { exact: true })
      .selectOption(partnerId);
    await page
      .getByLabel("What will you achieve together?", { exact: true })
      .fill(partnership.purpose);
    await page
      .getByLabel("Responsibilities for each partner", { exact: true })
      .fill(partnership.responsibilities);
    await page
      .getByRole("button", { name: "Send partnership request", exact: true })
      .click();
    await expect(
      page.getByText("Outgoing partnership", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("article").getByText("requested", { exact: true }),
    ).toBeVisible();
    await expect(
      page
        .getByLabel("Action", { exact: true })
        .locator('option[value="ACCEPT"]'),
    ).toHaveCount(0);
    await expect(
      page
        .getByLabel("Action", { exact: true })
        .locator('option[value="WITHDRAW"]'),
    ).toHaveCount(1);
    expect(created).toBe(true);
  });

  test("AI provider failure preserves manually entered description", async ({
    page,
  }) => {
    await isolateApi(page, { session: individualSession });
    await page.goto("/portal/templates");
    await page
      .getByLabel("Editable description", { exact: true })
      .fill("Manually written synthetic books description.");
    await page
      .getByLabel("Draft category", { exact: true })
      .selectOption("BOOKS");
    await page
      .getByRole("button", {
        name: "Request AI writing suggestion",
        exact: true,
      })
      .click();
    await expect(
      page.getByRole("alert").filter({ hasText: "continue writing" }),
    ).toBeVisible();
    await expect(
      page.getByLabel("Editable description", { exact: true }),
    ).toHaveValue("Manually written synthetic books description.");
  });

  test("late AI failure is ignored after the source facts change", async ({ page }) => {
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    let requested = false;
    await isolateApi(page, {
      session: individualSession,
      handle: async (route, url) => {
        if (url.pathname !== "/api/v1/ai/listing-draft") return false;
        requested = true;
        await pending;
        await failure(route, 503, "BACKEND_UNAVAILABLE", "AI assistance is unavailable.");
        return true;
      },
    });
    await page.goto("/portal/templates");
    await page.getByLabel("Draft category", { exact: true }).selectOption("BOOKS");
    await page.getByRole("button", { name: "Request AI writing suggestion", exact: true }).click();
    await expect.poll(() => requested).toBe(true);
    await page.getByLabel("Draft item condition", { exact: true }).selectOption("NEW");
    await page.getByLabel("Editable description", { exact: true }).fill("Current manually reviewed description.");
    release();
    await expect(page.getByRole("button", { name: "Request AI writing suggestion", exact: true })).toBeEnabled();
    await expect(page.getByRole("alert").filter({ hasText: "continue writing" })).toHaveCount(0);
    await expect(page.getByLabel("Editable description", { exact: true })).toHaveValue("Current manually reviewed description.");
  });

  test("mobile community routes do not overflow and sponsor controls stay in-kind", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await isolateApi(page, {
      session: { ...organizationSession, roles: ["INDIVIDUAL", "SPONSOR"] },
      handle: async (route, url) => {
        if (url.pathname === `/api/v1/organizations/${organizationId}`) {
          await success(route, publicOrganization);
          return true;
        }
        return false;
      },
    });
    for (const path of [
      "/campaigns",
      "/impact",
      "/portal/partnerships",
      "/portal/messages",
      "/portal/analytics",
      "/portal/sponsor",
      "/portal/templates",
    ]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
        path,
      ).toBe(true);
    }
    await page.goto("/portal/sponsor");
    await expect(
      page.getByLabel("Support type", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("textbox", { name: /payment|currency|price|amount/i }),
    ).toHaveCount(0);
  });
});

test.describe("P3 and P5 contract boundaries", () => {
  test("an active organization staff member can create the backend-supported campaign draft", async ({
    page,
  }) => {
    let created = { ...campaign, status: "DRAFT" };
    let writes = 0;
    const staffSession = {
      ...individualSession,
      memberships: [
        { organizationId, role: "STAFF" as const, state: "ACTIVE" as const },
      ],
    };
    await isolateApi(page, {
      session: staffSession,
      handle: async (route, url) => {
        if (url.pathname === `/api/v1/organizations/${organizationId}`) {
          await success(route, publicOrganization);
          return true;
        }
        if (
          url.pathname === "/api/v1/campaigns" &&
          route.request().method() === "POST"
        ) {
          const body = route.request().postDataJSON();
          expect(body.organizerOrgId).toBe(organizationId);
          expect(body.targets).toEqual([
            { category: "BOOKS", quantity: 10, unit: "UNIT" },
          ]);
          created = {
            ...campaign,
            title: body.title,
            objective: body.objective,
            deadline: body.deadline,
            status: "DRAFT",
          };
          writes += 1;
          await success(route, created);
          return true;
        }
        if (url.pathname === `/api/v1/campaigns/${campaignId}`) {
          await success(route, created);
          return true;
        }
        if (url.pathname === `/api/v1/campaigns/${campaignId}/contributions`) {
          await success(route, [], null);
          return true;
        }
        return false;
      },
    });
    await page.goto("/portal/campaigns/new");
    await page
      .getByLabel("Campaign title", { exact: true })
      .fill("Synthetic staff-led resource campaign");
    await page
      .getByLabel("Shared objective", { exact: true })
      .fill("Coordinate a fictional school book target.");
    await page
      .getByLabel("Campaign deadline", { exact: true })
      .fill("2099-01-01T10:00");
    await page.getByLabel("Category", { exact: true }).selectOption("BOOKS");
    await page.getByLabel("Target quantity", { exact: true }).fill("10");
    await page.getByLabel("Unit", { exact: true }).selectOption("UNIT");
    await page
      .getByRole("button", { name: "Create campaign draft", exact: true })
      .click();
    await expect(page).toHaveURL(new RegExp(`/campaigns/${campaignId}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Synthetic staff-led resource campaign",
    );
    await expect(
      page.getByRole("heading", { name: "Edit campaign draft", exact: true }),
    ).toBeVisible();
    expect(writes).toBe(1);
  });

  test("fractional counted campaign contributions never reach the server", async ({
    page,
  }) => {
    let writes = 0;
    await isolateApi(page, {
      session: individualSession,
      handle: async (route, url) => {
        if (url.pathname === `/api/v1/campaigns/${campaignId}`) {
          await success(route, campaign);
          return true;
        }
        if (url.pathname === `/api/v1/campaigns/${campaignId}/contributions`) {
          if (route.request().method() === "POST") writes += 1;
          await success(route, [], null);
          return true;
        }
        return false;
      },
    });
    await page.goto(`/campaigns/${campaignId}`);
    await page
      .getByLabel("Campaign target", { exact: true })
      .selectOption(targetId);
    await page.getByLabel("Quantity", { exact: true }).fill("1.5");
    await page
      .getByRole("button", { name: "Record contribution", exact: true })
      .click();
    await expect(
      page.getByRole("alert").filter({ hasText: "whole quantities" }),
    ).toBeVisible();
    expect(writes).toBe(0);
  });

  test("a confirmed-task receipt link safely selects its allocation", async ({
    page,
  }) => {
    let receiptReads = 0;
    await isolateApi(page, {
      session: individualSession,
      handle: async (route, url) => {
        if (url.pathname === `/api/v1/allocations/${recordId}/receipt`) {
          receiptReads += 1;
          await success(route, {
            allocationId: recordId,
            listingId: partnerId,
            donorUserId: individualSession.userId,
            recipientUserId: organizationId,
            notice: "Synthetic confirmation; no tax certification.",
            batchId: null,
            quantity: 3,
            unit: "UNIT",
            confirmedAt: timestamp,
            synthetic: true,
          });
          return true;
        }
        return false;
      },
    });
    await page.goto(`/portal/receipts?allocationId=${recordId}`);
    await expect(page.getByLabel("Allocation ID", { exact: true })).toHaveValue(
      recordId,
    );
    await expect(
      page.getByRole("heading", {
        name: "Confirmed resource handover",
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByText("3 UNIT", { exact: true })).toBeVisible();
    expect(receiptReads).toBeGreaterThan(0);
    await page.goto("/portal/receipts?allocationId=not-a-valid-id");
    await expect(
      page.getByRole("alert").filter({ hasText: "identifier is invalid" }),
    ).toBeVisible();
    await expect(page.getByLabel("Allocation ID", { exact: true })).toHaveValue(
      "",
    );
  });

  test("CSV export rejects JSON and downloads only confirmed CSV with scoped UTC filters", async ({
    page,
  }) => {
    let csv = false;
    let downloads = 0;
    page.on("download", () => {
      downloads += 1;
    });
    await isolateApi(page, {
      session: organizationSession,
      handle: async (route, url) => {
        if (url.pathname === `/api/v1/organizations/${organizationId}`) {
          await success(route, publicOrganization);
          return true;
        }
        if (url.pathname === "/api/v1/reports/impact-export") {
          expect(url.searchParams.get("organizationId")).toBe(organizationId);
          expect(url.searchParams.get("from")).toBe("2026-12-01T00:00:00.000Z");
          expect(url.searchParams.get("to")).toBe("2026-12-31T00:00:00.000Z");
          expect(route.request().headers().accept).toBe("text/csv");
          if (!csv) await success(route, { not: "a report" });
          else
            await route.fulfill({
              status: 200,
              contentType: "text/csv; charset=utf-8",
              body: "metric,unit,confirmed\nbooks,UNIT,3\n",
            });
          return true;
        }
        return false;
      },
    });
    await page.goto("/portal/analytics");
    await page.getByLabel("Records from", { exact: true }).fill("2026-12-01");
    await page.getByLabel("Records to", { exact: true }).fill("2026-12-30");
    await page
      .getByRole("button", { name: "Filter records", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Download CSV export", exact: true })
      .click();
    await expect(
      page.getByRole("alert").filter({ hasText: "did not return a CSV" }),
    ).toBeVisible();
    expect(downloads).toBe(0);
    csv = true;
    const download = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Download CSV export", exact: true })
      .click();
    expect((await download).suggestedFilename()).toBe(
      "orpon-confirmed-impact.csv",
    );
  });

  test("AI suggestions become stale when source facts change while manual text remains editable", async ({
    page,
  }) => {
    await isolateApi(page, {
      session: individualSession,
      handle: async (route, url) => {
        if (url.pathname === "/api/v1/ai/listing-draft") {
          await success(route, {
            description: "Fictional new books, as described by the donor.",
            category: "BOOKS",
            reviewRequired: true,
            provider: "GROQ",
          });
          return true;
        }
        return false;
      },
    });
    await page.goto("/portal/templates");
    await page
      .getByLabel("Draft category", { exact: true })
      .selectOption("BOOKS");
    await page
      .getByRole("button", {
        name: "Request AI writing suggestion",
        exact: true,
      })
      .click();
    await expect(
      page.getByLabel("Editable description", { exact: true }),
    ).toHaveValue("Fictional new books, as described by the donor.");
    await page
      .getByLabel("Draft item condition", { exact: true })
      .selectOption("NEW");
    await expect(
      page.getByLabel("Editable description", { exact: true }),
    ).toHaveValue("");
    await page
      .getByLabel("Editable description", { exact: true })
      .fill("A newly reviewed manual description.");
    await page
      .getByLabel("Draft unit", { exact: true })
      .selectOption("PACK");
    await expect(
      page.getByLabel("Editable description", { exact: true }),
    ).toHaveValue("A newly reviewed manual description.");
  });
});

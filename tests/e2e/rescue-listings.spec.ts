import { expect, test, type Page } from "@playwright/test";
import type { DonationDTO } from "../../src/contracts";
import {
  failure,
  individualSession,
  isolateApi,
  success,
} from "./support/isolated-api";

const listingId = "50000000-0000-4000-8000-000000000001";
const pointId = "60000000-0000-4000-8000-000000000001";
const claimId = "70000000-0000-4000-8000-000000000001";
const future = (hours: number) =>
  new Date(Date.now() + hours * 3_600_000).toISOString();
const local = (hours: number) => {
  const date = new Date(Date.now() + hours * 3_600_000);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
};
function donation(overrides: Partial<DonationDTO> = {}): DonationDTO {
  return {
    photos: [],
    id: listingId,
    kind: "ITEM",
    title: "Synthetic school books",
    description: "Usable fictional books for the isolated browser journey.",
    category: "BOOKS",
    unit: "UNIT",
    offeredQuantity: 10,
    availableQuantity: 10,
    reservedQuantity: 0,
    inCustodyQuantity: 0,
    deliveredQuantity: 0,
    quarantinedQuantity: 0,
    withdrawnQuantity: 0,
    status: "PUBLISHED",
    area: "Demo North",
    publicPin: { latitude: 23.81, longitude: 90.41 },
    pickupWindow: { start: future(1), end: future(4) },
    cutoff: future(4),
    batchId: null,
    food: null,
    condition: "GOOD",
    synthetic: true,
    eligibleActions: ["CLAIM"],
    reasons: [],
    ...overrides,
  };
}
async function fillBase(page: Page) {
  await page
    .getByLabel("Title", { exact: true })
    .fill("Synthetic reusable books");
  await page
    .getByLabel("Description", { exact: true })
    .fill("Fictional usable books, complete and dry.");
  await page
    .getByLabel("Category", { exact: true })
    .filter({ visible: true })
    .selectOption("BOOKS");
  await page.getByLabel("Quantity", { exact: true }).fill("4");
  await page
    .getByLabel("Neighborhood or town", { exact: true })
    .fill("Demo North");
  await page.getByLabel("Approximate latitude", { exact: true }).fill("23.81");
  await page.getByLabel("Approximate longitude", { exact: true }).fill("90.41");
  await page.getByLabel("Pickup opens", { exact: true }).fill(local(1));
  await page.getByLabel("Pickup closes", { exact: true }).fill(local(4));
  await page
    .getByLabel("Approved pickup point", { exact: true })
    .fill(pointId);
}

test("listing assistant uses current form facts and applies only a reviewed description", async ({ page }) => {
  let aiRequests = 0;
  let donationWrites = 0;
  await isolateApi(page, {
    session: individualSession,
    handle: async (route, url) => {
      if (url.pathname === "/api/v1/donations" && route.request().method() === "POST") donationWrites += 1;
      if (url.pathname !== "/api/v1/ai/listing-draft") return false;
      aiRequests += 1;
      expect(route.request().postDataJSON()).toEqual({ kind: "ITEM", category: "BOOKS", unit: "PACK", condition: "FAIR" });
      await success(route, { category: "BOOKS", description: "Books available. Condition: fair. Unit: pack.", reviewRequired: true, provider: "GROQ" });
      return true;
    },
  });
  await page.goto("/portal/donations/new");
  await page.getByLabel("Description", { exact: true }).fill("My manually entered synthetic description.");
  await page.getByLabel("Category", { exact: true }).selectOption("BOOKS");
  await page.getByLabel("Unit", { exact: true }).selectOption("PACK");
  await page.getByLabel("Condition", { exact: true }).selectOption("FAIR");
  await page.getByText("Optional help writing a description", { exact: true }).click();
  await expect(page.getByLabel("Draft category", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Request AI writing suggestion", exact: true }).click();
  await expect(page.getByLabel("Editable description", { exact: true })).toHaveValue("Books available. Condition: fair. Unit: pack.");
  await expect(page.getByLabel("Description", { exact: true })).toHaveValue("My manually entered synthetic description.");
  await page.getByRole("button", { name: "Use this reviewed description", exact: true }).click();
  await expect(page.getByLabel("Description", { exact: true })).toHaveValue("Books available. Condition: fair. Unit: pack.");
  await page.getByLabel("Category", { exact: true }).selectOption("CLOTHING");
  await expect(page.getByLabel("Editable description", { exact: true })).toHaveValue("");
  await expect(page.getByRole("button", { name: "Use this reviewed description", exact: true })).toBeDisabled();
  expect(aiRequests).toBe(1);
  expect(donationWrites).toBe(0);
});

test.describe("P2 listing UI with explicit isolated response overrides", () => {
  test("shared map locations show each offer and select the correct card", async ({ page }) => {
    await isolateApi(page, {
      handle: async (route, url) => {
        if (url.pathname !== "/api/v1/donations") return false;
        await success(route, [
          donation({ title: "First books" }),
          donation({ id: "50000000-0000-4000-8000-000000000002", title: "Second books" }),
          donation({ id: "50000000-0000-4000-8000-000000000003", title: "Other area", publicPin: { latitude: 23.9, longitude: 90.5 } }),
        ], null);
        return true;
      },
    });
    await page.goto("/explore");
    await expect(page.getByRole("link", { name: "First books" })).toBeVisible();
    const map = page.getByRole("region", { name: /Approximate resource locations/ });
    await expect(map.locator(".leaflet-interactive")).toHaveCount(2);
    await map.locator(".leaflet-interactive").first().click();
    await expect(map.getByText("2 offers at this approximate location").first()).toBeVisible();
    await map.getByRole("button", { name: "Second books" }).click();
    await expect(page.getByText("Counts show offers on this page", { exact: false })).toBeVisible();
    await expect(page.getByRole("button", { name: "Locate on map" }).nth(1)).toHaveAttribute("aria-pressed", "true");
  });

  test("discovery filters, paginates and keeps list usable when map tiles fail", async ({
    page,
  }) => {
    let sawFilters = false;
    await page.route("https://tile.openstreetmap.org/**", (route) =>
      route.abort(),
    );
    await isolateApi(page, {
      handle: async (route, url) => {
        if (url.pathname !== "/api/v1/donations") return false;
        if (url.searchParams.get("search") === "books") {
          expect(url.searchParams.get("category")).toBe("BOOKS");
          expect(url.searchParams.get("area")).toBe("Demo North");
          sawFilters = true;
        }
        await success(
          route,
          [
            donation({
              title: url.searchParams.get("cursor")
                ? "Synthetic second-page books"
                : "Synthetic school books",
            }),
          ],
          url.searchParams.get("cursor") ? null : "page-2",
        );
        return true;
      },
    });
    await page.goto("/explore");
    await expect(
      page.getByRole("heading", { name: "Synthetic school books" }),
    ).toBeVisible();
    await page.getByLabel("Search", { exact: true }).fill("books");
    await page
      .getByLabel("Category", { exact: true })
      .filter({ visible: true })
      .selectOption("BOOKS");
    await page.getByLabel("Area", { exact: true }).fill("Demo North");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await expect.poll(() => sawFilters).toBe(true);
    await page.getByRole("button", { name: "Next page" }).click();
    await expect(
      page.getByRole("heading", { name: "Synthetic second-page books" }),
    ).toBeVisible();
    await expect(
      page.getByText("Map tiles are unavailable.", { exact: false }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "View details", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "OpenStreetMap" }),
    ).toBeVisible();
  });

  test("claim conflict refreshes stock and a later request is not shown as a reservation", async ({
    page,
  }) => {
    let reads = 0,
      requests = 0;
    await isolateApi(page, {
      session: individualSession,
      handle: async (route, url) => {
        if (url.pathname === `/api/v1/donations/${listingId}`) {
          reads++;
          await success(
            route,
            donation({ availableQuantity: reads > 1 ? 6 : 10 }),
          );
          return true;
        }
        if (url.pathname === "/api/v1/me/needs") {
          await success(route, [], null);
          return true;
        }
        if (url.pathname === "/api/v1/claims") {
          requests++;
          expect(route.request().postDataJSON()).toEqual({
            listingId,
            quantity: 2,
            method: "SELF_PICKUP",
          });
          if (requests === 1)
            await failure(
              route,
              409,
              "CONFLICT",
              "Stock changed. Review availability.",
            );
          else
            await success(route, {
              id: claimId,
              listingId,
              requesterUserId: individualSession.userId,
              organizationId: null,
              needId: null,
              requestedQuantity: 2,
              allocatedQuantity: 0,
              state: "REQUESTED",
              reservationExpiry: null,
              taskId: null,
            });
          return true;
        }
        return false;
      },
    });
    await page.goto(`/donations/${listingId}`);
    await expect(
      page.getByRole("heading", { name: "Approximate pickup area", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: /Approximate resource locations/ }),
    ).toBeVisible();
    await page.getByLabel("Quantity (Unit)", { exact: true }).fill("2");
    await page
      .getByRole("button", { name: "Request quantity", exact: true })
      .click();
    await expect(
      page.getByRole("alert").filter({ hasText: "Stock changed" }),
    ).toBeVisible();
    await expect(
      page.getByText("6 Unit currently available.", { exact: false }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Request quantity", exact: true })
      .click();
    await expect(
      page.getByText("A request is not a confirmed reservation", {
        exact: false,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Follow your request" }),
    ).toHaveAttribute("href", `/portal/claims?claimId=${claimId}`);
    expect(reads).toBeGreaterThan(1);
    expect(requests).toBe(2);
  });

  test("claim rejected after a listing becomes unavailable explains the possible causes", async ({ page }) => {
    let unavailableReads = 0;
    let claimRejected = false;
    await isolateApi(page, {
      session: individualSession,
      handle: async (route, url) => {
        if (url.pathname === `/api/v1/donations/${listingId}`) {
          if (!claimRejected) await success(route, donation());
          else {
            unavailableReads++;
            await failure(route, 404, "NOT_FOUND", "Listing unavailable.");
          }
          return true;
        }
        if (url.pathname === "/api/v1/me/needs") {
          await success(route, [], null);
          return true;
        }
        if (url.pathname === "/api/v1/claims") {
          claimRejected = true;
          await failure(route, 410, "EXPIRED", "Collection window unavailable.");
          return true;
        }
        return false;
      },
    });
    await page.goto(`/donations/${listingId}`);
    await expect(
      page.getByRole("heading", { name: "Approximate pickup area", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: /Approximate resource locations/ }),
    ).toBeVisible();
    await page.getByLabel("Quantity (Unit)", { exact: true }).fill("2");
    await page.getByRole("button", { name: "Request quantity", exact: true }).click();
    await expect.poll(() => unavailableReads).toBeGreaterThan(0);
    await expect(page.getByRole("alert").filter({ hasText: "This listing is no longer available" })).toContainText("may have expired, been recalled or quarantined");
  });

  for (const status of ["EXPIRED", "RECALLED", "QUARANTINED"] as const) {
    test(`${status.toLowerCase()} listings never expose the claim mutation`, async ({
      page,
    }) => {
      let mutations = 0;
      await isolateApi(page, {
        session: individualSession,
        handle: async (route, url) => {
          if (url.pathname === `/api/v1/donations/${listingId}`) {
            await success(route, donation({ status }));
            return true;
          }
          if (url.pathname === "/api/v1/claims") {
            mutations++;
            return false;
          }
          if (url.pathname === "/api/v1/me/needs") {
            await success(route, [], null);
            return true;
          }
          return false;
        },
      });
      await page.goto(`/donations/${listingId}`);
      await expect(
        page.getByText("Requests are closed.", { exact: false }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Request quantity", exact: true }),
      ).toHaveCount(0);
      expect(mutations).toBe(0);
    });
  }

  test("item draft is reviewed before save and sends only item fields", async ({
    page,
  }) => {
    let saves = 0;
    await isolateApi(page, {
      session: individualSession,
      handle: async (route, url) => {
        if (
          url.pathname !== "/api/v1/donations" ||
          route.request().method() !== "POST"
        )
          return false;
        const body = route.request().postDataJSON();
        saves++;
        expect(body.kind).toBe("ITEM");
        expect(body.quantity).toBe(4);
        expect(body.condition).toBe("GOOD");
        expect(body.food).toBeUndefined();
        expect(body.publicPin).toEqual({ latitude: 23.81, longitude: 90.41 });
        expect(body.pickupPointId).toBe(pointId);
        expect(route.request().headers()["idempotency-key"]).toBeTruthy();
        await success(
          route,
          donation({ status: "DRAFT", eligibleActions: ["PUBLISH"] }),
        );
        return true;
      },
    });
    await page.goto("/portal/donations/new");
    await fillBase(page);
    await page.getByRole("button", { name: "Review donation" }).click();
    await expect(
      page.getByRole("heading", { name: "Review before saving" }),
    ).toBeVisible();
    expect(saves).toBe(0);
    await page
      .getByRole("button", { name: "Save donation", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Donation saved", exact: true }),
    ).toBeVisible();
    expect(saves).toBe(1);
  });

  test("food requires explicit declarations and retains factual safety fields", async ({
    page,
  }) => {
    let saves = 0;
    await isolateApi(page, {
      session: individualSession,
      handle: async (route, url) => {
        if (
          url.pathname !== "/api/v1/donations" ||
          route.request().method() !== "POST"
        )
          return false;
        const body = route.request().postDataJSON();
        saves++;
        expect(body.kind).toBe("FOOD");
        expect(body.condition).toBeUndefined();
        expect(body.food).toMatchObject({
          source: "HOUSEHOLD_PACKAGED",
          ingredients: "Rice",
          allergens: "Declared no known allergens",
          storage: "AMBIENT",
          historyKnown: true,
          sealed: true,
          contaminationFree: true,
          temperatureCelsius: 22,
        });
        expect(Date.parse(body.food.preparedAt)).toBeLessThan(Date.now());
        await success(
          route,
          donation({
            kind: "FOOD",
            category: "PACKAGED_FOOD",
            status: "DRAFT",
          }),
        );
        return true;
      },
    });
    await page.goto("/portal/donations/new");
    await fillBase(page);
    await page
      .getByLabel("Resource type", { exact: true })
      .selectOption("FOOD");
    await page.getByLabel("Ingredients", { exact: true }).fill("Rice");
    await page
      .getByLabel("Allergens", { exact: true })
      .fill("Declared no known allergens");
    await page
      .getByLabel("Prepared or packaged at", { exact: true })
      .fill(local(-1));
    await page
      .getByLabel("Declared best before", { exact: true })
      .fill(local(8));
    await page
      .getByLabel("Declared temperature (°C)", { exact: true })
      .fill("22");
    await page
      .getByLabel("Storage and handling history", { exact: true })
      .fill("Synthetic sealed packaging stored continuously in a dry room.");
    await page.getByRole("button", { name: "Review donation" }).click();
    await expect(
      page.getByRole("heading", { name: "Review before saving" }),
    ).toHaveCount(0);
    await page
      .getByLabel("I know and have described", { exact: false })
      .check();
    await page.getByLabel("The food has intact", { exact: false }).check();
    await page.getByLabel("I am not offering", { exact: false }).check();
    await page.getByRole("button", { name: "Review donation" }).click();
    await expect(
      page.getByRole("heading", { name: "Review before saving" }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Save donation", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Donation saved", exact: true }),
    ).toBeVisible();
    expect(saves).toBe(1);
  });

  test("owned draft exposes edit while forbidden replacement never claims success", async ({
    page,
  }) => {
    let patches = 0;
    await isolateApi(page, {
      session: individualSession,
      handle: async (route, url) => {
        if (url.pathname === "/api/v1/me/donations") {
          await success(
            route,
            [
              donation({
                status: "DRAFT",
                eligibleActions: ["EDIT", "SUBMIT", "PUBLISH", "CANCEL"],
              }),
            ],
            null,
          );
          return true;
        }
        if (url.pathname === `/api/v1/donations/${listingId}`) {
          if (route.request().method() === "PATCH") {
            patches++;
            await failure(
              route,
              403,
              "FORBIDDEN",
              "Only the donor may replace this draft.",
            );
          } else
            await success(
              route,
              donation({
                status: "DRAFT",
                eligibleActions: ["EDIT", "SUBMIT", "PUBLISH", "CANCEL"],
              }),
            );
          return true;
        }
        return false;
      },
    });
    await page.goto("/portal/donations");
    await page.getByRole("link", { name: "Edit draft" }).click();
    await fillBase(page);
    await page.getByRole("button", { name: "Review donation" }).click();
    await page.getByRole("button", { name: "Save replacement draft" }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: "do not have permission" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Donation saved", exact: true }),
    ).toHaveCount(0);
    expect(patches).toBe(1);
  });

  test("creation form accepts photos before saving and exposes delete for eligible listings", async ({
    page,
  }) => {
    let uploaded = false;
    let deleted = false;
    await isolateApi(page, {
      session: individualSession,
      handle: async (route, url) => {
        if (url.pathname === "/api/v1/pickup-points") {
          await success(route, [], null);
          return true;
        }
        if (url.pathname === "/api/v1/donations" && route.request().method() === "POST") {
          await success(
            route,
            donation({
              status: "DRAFT",
              eligibleActions: ["EDIT", "SUBMIT", "PUBLISH", "CANCEL", "UPLOAD_PHOTO", "DELETE"],
            }),
          );
          return true;
        }
        if (url.pathname === `/api/v1/donations/${listingId}/photos` && route.request().method() === "POST") {
          uploaded = true;
          await success(route, {
            id: "d4000000-0000-4000-8000-000000000001",
            width: 1,
            height: 1,
            byteLength: 68,
            contentType: "image/webp",
            state: "READY",
            canDelete: true,
          });
          return true;
        }
        if (url.pathname === `/api/v1/donations/${listingId}`) {
          if (route.request().method() === "DELETE") {
            deleted = true;
            await success(route, { deleted: true, id: listingId });
            return true;
          }
          await success(
            route,
            donation({
              status: "DRAFT",
              eligibleActions: ["EDIT", "SUBMIT", "PUBLISH", "CANCEL", "UPLOAD_PHOTO", "DELETE"],
              photos: uploaded
                ? [{ id: "d4000000-0000-4000-8000-000000000001", width: 1, height: 1, byteLength: 68, contentType: "image/webp", state: "READY", canDelete: true }]
                : [],
            }),
          );
          return true;
        }
        return false;
      },
    });
    await page.goto("/portal/donations/new");
    await fillBase(page);
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    );
    await page.getByLabel("Select photos").setInputFiles({
      name: "book.png",
      mimeType: "image/png",
      buffer: png,
    });
    await expect(page.getByText("book.png")).toBeVisible();
    await page.getByRole("button", { name: "Review donation" }).click();
    await expect(page.getByText("1 photo queued for upload")).toBeVisible();
    await page.getByRole("button", { name: "Save donation" }).click();
    await expect(page.getByRole("heading", { name: "Donation saved", exact: true })).toBeVisible();
    await expect(page.getByText("1 photo uploaded and attached to this draft.")).toBeVisible();
    expect(uploaded).toBe(true);
    await page.getByLabel("Deletion reason").fill("Cleanup synthetic test listing");
    await page.getByRole("button", { name: "Delete listing" }).click();
    await expect.poll(() => deleted).toBe(true);
  });

  test("unavailable rescue service has no fake listings and mobile keeps readable width", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await isolateApi(page);
    await page.goto("/explore");
    await expect(
      page.getByRole("alert").filter({ hasText: "not available yet" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Synthetic school books" }),
    ).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
});

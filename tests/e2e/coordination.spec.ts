import { expect, test } from "@playwright/test";
import type { ClaimDTO, DonationDTO } from "../../src/contracts";
import {
  adminSession,
  failure,
  individualSession,
  isolateApi,
  organizationId,
  publicOrganization,
  success,
  timestamp,
} from "./support/isolated-api";

// Exact frozen P4 response overrides exercise frontend behavior only. They do
// not establish database, authorization or integration readiness.
test.use({ trace: "off", screenshot: "off", video: "off" });
const recordId = "61000000-0000-4000-8000-000000000001";
const contextId = "62000000-0000-4000-8000-000000000001";
const candidateId = "63000000-0000-4000-8000-000000000001";
const listingId = "64000000-0000-4000-8000-000000000001";
const future = "2050-01-01T12:00:00.000Z";
const orgSession = {
  ...individualSession,
  roles: ["INDIVIDUAL", "NGO"] as typeof individualSession.roles,
  memberships: [
    { organizationId, role: "OWNER" as const, state: "ACTIVE" as const },
  ],
};
const conversation = {
  id: recordId,
  contextType: "CLAIM",
  contextId,
  unreadCount: 0,
};
const recurrence = {
  id: recordId,
  kind: "DONATION",
  organizationId: null,
  partnershipId: null,
  frequency: "WEEKLY",
  nextDue: future,
  template: {
    kind: "ITEM",
    title: "Synthetic reusable books",
    description: "Fictional complete books for recurring sharing.",
    category: "BOOKS",
    unit: "UNIT",
    condition: "GOOD",
  },
  state: "ACTIVE",
};
const donation: DonationDTO = {
  photos: [],
  id: listingId,
  kind: "ITEM",
  title: "Synthetic books",
  description: "Fictional reusable books.",
  category: "BOOKS",
  unit: "UNIT",
  offeredQuantity: 10,
  availableQuantity: 8,
  reservedQuantity: 2,
  inCustodyQuantity: 0,
  deliveredQuantity: 0,
  quarantinedQuantity: 0,
  withdrawnQuantity: 0,
  status: "PUBLISHED",
  area: "Synthetic North",
  publicPin: { latitude: 23.75, longitude: 90.38 },
  pickupWindow: { start: "2049-12-31T12:00:00.000Z", end: future },
  cutoff: future,
  batchId: null,
  food: null,
  condition: "GOOD",
  synthetic: true,
  eligibleActions: ["CANCEL"],
  reasons: [],
};
const claim: ClaimDTO = {
  id: contextId,
  listingId,
  requesterUserId: "65000000-0000-4000-8000-000000000001",
  organizationId: null,
  needId: null,
  requestedQuantity: 2,
  allocatedQuantity: 2,
  state: "RESERVED",
  reservationExpiry: future,
  taskId: recordId,
};

test("critical frozen notification retains safety instructions after being read", async ({
  page,
}) => {
  let read = false;
  const notification = {
    id: recordId,
    eventType: "FOOD_RECALLED",
    entityId: contextId,
    critical: true,
    readAt: null,
    resolvedAt: null,
    createdAt: timestamp,
  };
  await isolateApi(page, {
    session: individualSession,
    handle: async (route, url) => {
      if (url.pathname === "/api/v1/notifications") {
        await success(
          route,
          [{ ...notification, readAt: read ? timestamp : null }],
          null,
        );
        return true;
      }
      if (url.pathname === `/api/v1/notifications/${recordId}/read`) {
        expect(route.request().postDataJSON()).toEqual({});
        read = true;
        await success(route, { ...notification, readAt: timestamp });
        return true;
      }
      return false;
    },
  });
  await page.goto("/portal/notifications");
  await expect(
    page.getByRole("heading", { name: "food recalled", exact: true }),
  ).toBeVisible();
  await expect(
    page.locator("strong").filter({ hasText: "Safety action required" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Mark as read", exact: true }).click();
  await expect(page.getByText("Read", { exact: true })).toBeVisible();
  await expect(
    page.locator("strong").filter({ hasText: "Safety action required" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "View related activity" }),
  ).toHaveAttribute("href", "/portal/tasks");
});

test("frozen conversation sends exact message input and blocking never fabricates a sent message", async ({
  page,
}) => {
  let sent: string | undefined;
  let blocked = false;
  await isolateApi(page, {
    session: individualSession,
    handle: async (route, url) => {
      if (url.pathname === "/api/v1/conversations") {
        await success(route, [conversation], null);
        return true;
      }
      if (url.pathname === `/api/v1/conversations/${recordId}/actions`) {
        expect(route.request().postDataJSON()).toEqual({ action: "BLOCK" });
        blocked = true;
        await success(route, conversation);
        return true;
      }
      if (url.pathname === `/api/v1/conversations/${recordId}/messages`) {
        if (route.request().method() === "POST") {
          if (blocked) {
            await failure(
              route,
              403,
              "FORBIDDEN",
              "This conversation is blocked.",
            );
            return true;
          }
          expect(Object.keys(route.request().postDataJSON())).toEqual(["body"]);
          sent = route.request().postDataJSON().body;
          await success(route, {
            id: candidateId,
            senderUserId: individualSession.userId,
            body: sent,
            createdAt: timestamp,
          });
        } else
          await success(
            route,
            sent
              ? [
                  {
                    id: candidateId,
                    senderUserId: individualSession.userId,
                    body: sent,
                    createdAt: timestamp,
                  },
                ]
              : [],
            null,
          );
        return true;
      }
      return false;
    },
  });
  await page.goto("/portal/messages");
  await page.getByLabel("Conversation", { exact: true }).selectOption(recordId);
  await page
    .getByLabel("Message", { exact: true })
    .fill("Synthetic collection is planned.");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(page.getByLabel("Message", { exact: true })).toHaveValue("");
  await expect(page.getByRole("log")).toContainText(
    "Synthetic collection is planned.",
  );
  await page.getByLabel("Conversation preference").selectOption("BLOCK");
  await page
    .getByRole("button", { name: "Update conversation preference" })
    .click();
  await page
    .getByLabel("Message", { exact: true })
    .fill("This must remain unsent.");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "blocked" }),
  ).toBeVisible();
  await expect(page.getByLabel("Message", { exact: true })).toHaveValue(
    "This must remain unsent.",
  );
  await expect(page.getByRole("log")).not.toContainText(
    "This must remain unsent.",
  );
});

test("forbidden conversations expose no participant thread or composer", async ({
  page,
}) => {
  await isolateApi(page, {
    session: individualSession,
    handle: async (route, url) => {
      if (url.pathname === "/api/v1/conversations") {
        await failure(
          route,
          403,
          "FORBIDDEN",
          "You do not participate in these conversations.",
        );
        return true;
      }
      return false;
    },
  });
  await page.goto("/portal/messages");
  await expect(
    page.getByRole("alert").filter({ hasText: "do not participate" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Send message", exact: true }),
  ).toHaveCount(0);
});

test("availability rejects reversed windows and submits frozen category/unit/quantity fields", async ({
  page,
}) => {
  let body: Record<string, unknown> | undefined;
  let deleted = false;
  const slot = {
    id: recordId,
    start: "2050-01-01T08:00:00.000Z",
    end: future,
    area: "Synthetic North",
    category: "BOOKS",
    unit: "UNIT",
    quantity: 4,
  };
  await isolateApi(page, {
    session: { ...individualSession, roles: ["INDIVIDUAL", "VOLUNTEER"] },
    handle: async (route, url) => {
      if (url.pathname === "/api/v1/availability") {
        if (route.request().method() === "POST") {
          body = route.request().postDataJSON();
          await success(route, { ...slot, ...body });
        } else
          await success(
            route,
            body && !deleted ? [{ ...slot, ...body }] : [],
            null,
          );
        return true;
      }
      if (
        url.pathname === `/api/v1/availability/${recordId}` &&
        route.request().method() === "DELETE"
      ) {
        expect(route.request().postDataJSON()).toEqual({});
        deleted = true;
        await success(route, { deleted: true });
        return true;
      }
      return false;
    },
  });
  await page.goto("/portal/availability");
  await page.getByLabel("Start time", { exact: true }).fill("2050-01-01T12:00");
  await page.getByLabel("End time", { exact: true }).fill("2050-01-01T08:00");
  await page
    .getByLabel("Service area", { exact: true })
    .fill("Synthetic North");
  await page
    .getByLabel("Resource category", { exact: true })
    .selectOption("BOOKS");
  await page.getByLabel("Carrying quantity", { exact: true }).fill("4");
  await page.getByLabel("Capacity unit", { exact: true }).selectOption("UNIT");
  await page
    .getByRole("button", { name: "Add availability", exact: true })
    .click();
  await expect(
    page.getByRole("alert").filter({ hasText: "End must follow start" }),
  ).toBeVisible();
  expect(body).toBeUndefined();
  await page.getByLabel("Start time", { exact: true }).fill("2050-01-01T07:00");
  await page
    .getByRole("button", { name: "Add availability", exact: true })
    .click();
  await expect(
    page.getByText("Capacity: 4 UNIT books", { exact: true }),
  ).toBeVisible();
  expect(body).toMatchObject({
    area: "Synthetic North",
    category: "BOOKS",
    unit: "UNIT",
    quantity: 4,
  });
  expect(Object.keys(body ?? {}).sort()).toEqual([
    "area",
    "category",
    "end",
    "quantity",
    "start",
    "unit",
  ]);
  await page
    .getByRole("button", { name: "Remove this slot", exact: true })
    .click();
  await expect(
    page.getByText("Capacity: 4 UNIT books", { exact: true }),
  ).toHaveCount(0);
});

test("pickup proposal requires public-managed confirmation and returns an unapproved reference", async ({
  page,
}) => {
  let body: Record<string, unknown> | undefined;
  const point = {
    id: recordId,
    name: "Synthetic community desk",
    area: "Synthetic North",
    latitude: 23.75,
    longitude: 90.38,
    foodAllowed: false,
    approved: false,
    synthetic: true,
  };
  await isolateApi(page, {
    session: orgSession,
    handle: async (route, url) => {
      if (url.pathname === `/api/v1/organizations/${organizationId}`) {
        await success(route, publicOrganization);
        return true;
      }
      if (url.pathname === "/api/v1/pickup-points") {
        if (route.request().method() === "POST") {
          body = route.request().postDataJSON();
          await success(route, point);
        } else await success(route, [], null);
        return true;
      }
      return false;
    },
  });
  await page.goto("/portal/pickup-points");
  await page
    .getByLabel("Public location name", { exact: true })
    .fill(point.name);
  await page.getByLabel("Area", { exact: true }).fill(point.area);
  await page.getByLabel("Public opening hours", { exact: true }).fill("Daily 09:00–17:00");
  await page.getByLabel("Public contact alias", { exact: true }).fill("Demo desk");
  await page.getByLabel("Accessibility arrangements", { exact: true }).fill("Step-free synthetic entrance");
  await page.getByLabel("Public point latitude").fill("23.75");
  await page.getByLabel("Public point longitude").fill("90.38");
  await page
    .getByRole("button", { name: "Submit for review", exact: true })
    .click();
  expect(body).toBeUndefined();
  await page
    .getByRole("checkbox", { name: /This is an authorized public/ })
    .check();
  await page
    .getByRole("button", { name: "Submit for review", exact: true })
    .click();
  await expect(page.getByText(/Not approved for handover/)).toBeVisible();
  expect(body).toEqual({
    openingHours: "Daily 09:00–17:00",
    contactAlias: "Demo desk",
    accessibility: "Step-free synthetic entrance",
    allowedCategories: ["CLOTHING", "BOOKS", "FURNITURE", "HOUSEHOLD", "WORKING_ELECTRONICS"],
    name: point.name,
    area: point.area,
    latitude: 23.75,
    longitude: 90.38,
    foodAllowed: false,
    publicManaged: true,
  });
  await expect(
    page.getByRole("link", {
      name: "View approved public point on OpenStreetMap",
    }),
  ).toHaveCount(0);
});

test("recurrence safe template links to a fresh form instead of copying quantity or safety clearance", async ({
  page,
}) => {
  let body: Record<string, unknown> | undefined;
  let draftMutations = 0;
  let due = false;
  const currentRecurrence = () => ({ ...recurrence, nextDue: due ? timestamp : future, eligibleActions: due ? ["PAUSE", "END", "CREATE_DRAFT"] : ["PAUSE", "END"] });
  await isolateApi(page, {
    session: individualSession,
    handle: async (route, url) => {
      if (url.pathname === "/api/v1/recurrences") {
        if (route.request().method() === "POST") {
          body = route.request().postDataJSON();
          await success(route, currentRecurrence());
        } else await success(route, body ? [currentRecurrence()] : [], null);
        return true;
      }
      if (url.pathname === `/api/v1/recurrences/${recordId}`) { await success(route, currentRecurrence()); return true; }
      if (url.pathname === `/api/v1/recurrences/${recordId}/actions`) {
        draftMutations++;
        await failure(
          route,
          422,
          "INELIGIBLE",
          "Supply fresh occurrence information.",
        );
        return true;
      }
      return false;
    },
  });
  await page.goto("/portal/recurrences");
  await page
    .getByLabel("Commitment type", { exact: true })
    .selectOption("DONATION");
  await page.getByLabel("Frequency", { exact: true }).selectOption("WEEKLY");
  await page.getByLabel("Next due", { exact: true }).fill("2050-01-01T12:00");
  await page.getByLabel("Template resource type").selectOption("ITEM");
  await page.getByLabel("Reusable title").fill(recurrence.template.title);
  await page
    .getByLabel("Reusable description")
    .fill(recurrence.template.description);
  await page.getByLabel("Template category").selectOption("BOOKS");
  await page.getByLabel("Template unit").selectOption("UNIT");
  await page.getByLabel("Reusable item condition").selectOption("GOOD");
  await page
    .getByRole("button", { name: "Request recurring schedule", exact: true })
    .click();
  await expect(page.getByRole("link", { name: "Prepare a fresh donation occurrence" })).toHaveCount(0);
  due = true;
  await page.reload();
  await page.getByRole("link", { name: "Prepare a fresh donation occurrence" }).click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(recurrence.template.title);
  await expect(page.getByLabel("Quantity", { exact: true })).toHaveValue("");
  await expect(page.getByLabel("Pickup opens", { exact: true })).toHaveValue("");
  expect(body?.template).toEqual(recurrence.template);
  expect(body).not.toHaveProperty("quantity");
  expect(body).not.toHaveProperty("donation");
  expect(draftMutations).toBe(0);
});

test("proposed partnership recurrence consent uses frozen result envelope", async ({
  page,
}) => {
  let activated = false;
  const proposed = {
    ...recurrence,
    kind: "PARTNERSHIP",
    organizationId,
    partnershipId: contextId,
    state: "PROPOSED",
    eligibleActions: ["RESUME", "END"],
  };
  await isolateApi(page, {
    session: orgSession,
    handle: async (route, url) => {
      if (url.pathname === `/api/v1/organizations/${organizationId}`) {
        await success(route, publicOrganization);
        return true;
      }
      if (url.pathname === "/api/v1/recurrences") {
        await success(
          route,
          [{ ...proposed, state: activated ? "ACTIVE" : "PROPOSED" }],
          null,
        );
        return true;
      }
      if (url.pathname === `/api/v1/recurrences/${recordId}/actions`) {
        expect(route.request().postDataJSON()).toEqual({
          action: "RESUME",
          reason: "Synthetic partner consents to this schedule.",
        });
        activated = true;
        await success(route, {
          recurrence: { ...proposed, state: "ACTIVE" },
          donation: null,
        });
        return true;
      }
      return false;
    },
  });
  await page.goto("/portal/recurrences");
  await page.getByLabel("Recurring commitment action").selectOption("RESUME");
  await page
    .getByLabel("Schedule change reason")
    .fill("Synthetic partner consents to this schedule.");
  await page
    .getByRole("button", { name: "Request schedule change", exact: true })
    .click();
  await expect(page.getByText("active", { exact: true })).toBeVisible();
});

test("backup reassignment consumes frozen Claim DTOs and candidateClaimId", async ({
  page,
}) => {
  let reassigned = false;
  const candidate = {
    ...claim,
    id: candidateId,
    allocatedQuantity: 0,
    state: "REQUESTED" as const,
    taskId: null,
    reservationExpiry: null,
  };
  await isolateApi(page, {
    session: individualSession,
    handle: async (route, url) => {
      if (url.pathname === `/api/v1/claims/${contextId}`) {
        await success(route, {
          ...claim,
          state: reassigned ? "CANCELLED" : "RESERVED",
        });
        return true;
      }
      if (url.pathname === `/api/v1/donations/${listingId}`) {
        await success(route, donation);
        return true;
      }
      if (url.pathname === `/api/v1/claims/${contextId}/alternatives`) {
        await success(route, [candidate], null);
        return true;
      }
      if (url.pathname === `/api/v1/claims/${contextId}/reassign`) {
        expect(route.request().postDataJSON()).toEqual({
          action: "REASSIGN",
          candidateClaimId: candidateId,
          reason: "Synthetic replacement for missed pickup.",
        });
        reassigned = true;
        await success(route, {
          ...candidate,
          allocatedQuantity: 2,
          state: "RESERVED",
          reservationExpiry: future,
        });
        return true;
      }
      return false;
    },
  });
  await page.goto(`/portal/claims/${contextId}`);
  await page
    .getByRole("button", { name: "Find eligible alternatives" })
    .click();
  await expect(
    page.getByRole("heading", {
      name: `Pending claim ${candidateId.slice(0, 8)}`,
    }),
  ).toBeVisible();
  await page
    .getByLabel(`Reason to select claim ${candidateId.slice(0, 8)}`)
    .fill("Synthetic replacement for missed pickup.");
  await page
    .getByRole("button", { name: "Request reassignment", exact: true })
    .click();
  await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();
  expect(reassigned).toBe(true);
});

test("administrator custody disposition never reoffers picked-up stock", async ({
  page,
}) => {
  let body: Record<string, unknown> | undefined;
  await isolateApi(page, {
    session: adminSession,
    handle: async (route, url) => {
      if (url.pathname === `/api/v1/claims/${contextId}/reassign`) {
        body = route.request().postDataJSON();
        await success(route, { ...claim, state: "QUARANTINED" });
        return true;
      }
      return false;
    },
  });
  await page.goto("/portal/moderation");
  await page.getByLabel("Custody allocation reference").fill(contextId);
  await page
    .getByLabel("Custody disposition", { exact: true })
    .selectOption("RETAIN_QUARANTINE");
  await page
    .getByLabel("Custody decision reason")
    .fill("Synthetic affected stock remains held.");
  await page
    .getByRole("button", { name: "Record custody disposition", exact: true })
    .click();
  await expect(
    page.getByText(/This does not return stock to availability/),
  ).toBeVisible();
  expect(body).toEqual({
    action: "DISPOSITION",
    disposition: "RETAIN_QUARANTINE",
    reason: "Synthetic affected stock remains held.",
  });
});

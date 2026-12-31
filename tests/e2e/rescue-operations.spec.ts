import { expect, test } from "@playwright/test";
import type {
  ClaimDTO,
  DonationDTO,
  NeedDTO,
  TaskDTO,
} from "../../src/contracts";
import {
  failure,
  individualSession,
  isolateApi,
  organizationId,
  success,
} from "./support/isolated-api";

// Handover tests exercise sensitive-token controls. Even synthetic test PINs
// are excluded from traces, screenshots and video recordings.
test.use({ trace: "off", screenshot: "off", video: "off" });

// Response overrides verify frontend behavior only; these do not establish
// real API, database, custody or rescue integration readiness.
const needId = "51000000-0000-4000-8000-000000000001";
const listingId = "52000000-0000-4000-8000-000000000001";
const claimId = "53000000-0000-4000-8000-000000000001";
const taskId = "54000000-0000-4000-8000-000000000001";
const future = "2050-01-01T12:00:00.000Z";
const need: NeedDTO = {
  id: needId,
  kind: "ITEM",
  category: "BOOKS",
  unit: "UNIT",
  targetQuantity: 10,
  fulfilledQuantity: 2,
  committedQuantity: 3,
  urgency: "NORMAL",
  deadline: future,
  area: "Synthetic North",
  publicPin: { latitude: 23.75, longitude: 90.38 },
  status: "OPEN",
  synthetic: true,
};
const donation: DonationDTO = {
  photos: [],
  id: listingId,
  kind: "ITEM",
  title: "Synthetic books",
  description: "Synthetic reusable books for browser testing.",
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
  id: claimId,
  listingId,
  requesterUserId: "55000000-0000-4000-8000-000000000001",
  organizationId: null,
  needId,
  requestedQuantity: 10,
  allocatedQuantity: 0,
  state: "REQUESTED",
  reservationExpiry: null,
  taskId: null,
};
const task: TaskDTO = {
  id: taskId,
  allocationId: claimId,
  method: "SELF_PICKUP",
  stage: "DELIVERED",
  assignee: null,
  schedule: null,
  pickupPoint: {
    id: "56000000-0000-4000-8000-000000000001",
    name: "Synthetic public collection point",
    area: "Synthetic North",
    latitude: 23.75,
    longitude: 90.38,
  },
  eligibleActions: ["REDEEM_RECEIPT_TOKEN"],
};

test("volunteer task shows the area used for availability and scheduled handover consistently", async ({ page }) => {
  const scheduled: TaskDTO = { ...task, method: "VOLUNTEER", stage: "ASSIGNED", serviceArea: "Synthetic East", schedule: { start: "2049-12-31T12:00:00.000Z", end: future } };
  await isolateApi(page, { session: individualSession, handle: async (route, url) => {
    if (url.pathname === `/api/v1/tasks/${taskId}`) { await success(route, scheduled); return true; }
    return false;
  } });
  await page.goto(`/portal/tasks/${taskId}`);
  await expect(page.getByText("Synthetic East")).toBeVisible();
  await expect(page.getByText("Scheduled", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Use handover PIN" }).click();
  await expect(page.getByText("Scheduled", { exact: true }).filter({ visible: true })).toBeVisible();
});

test("Need Board separates confirmed receipts from commitments and uses coarse location", async ({
  page,
}) => {
  await isolateApi(page, {
    handle: async (route, url) => {
      if (url.pathname === "/api/v1/needs") {
        await success(route, [need], null);
        return true;
      }
      return false;
    },
  });
  await page.goto("/needs");
  await expect(
    page.getByRole("heading", { name: "What communities need" }),
  ).toBeVisible();
  await expect(page.getByText("2 of 10 UNIT confirmed received")).toBeVisible();
  await expect(
    page.getByText(/3 UNIT committed in total, including confirmed receipts/),
  ).toBeVisible();
  await expect(
    page.getByRole("progressbar", { name: "Confirmed fulfilment" }),
  ).toHaveAttribute("value", "2");
  await expect(
    page.getByRole("heading", { name: "Books in Synthetic North" }),
  ).toBeVisible();
});

test("counted need units reject decimals before sending a request", async ({
  page,
}) => {
  let submitted = false;
  await isolateApi(page, {
    session: individualSession,
    handle: async (route, url) => {
      if (
        url.pathname === "/api/v1/needs" &&
        route.request().method() === "POST"
      ) {
        submitted = true;
        await success(route, need);
        return true;
      }
      return false;
    },
  });
  await page.goto("/portal/needs/new");
  await page.getByLabel("Category", { exact: true }).selectOption("BOOKS");
  await page.getByLabel("Required quantity", { exact: true }).fill("2.5");
  await page.getByLabel("Unit", { exact: true }).selectOption("UNIT");
  await page
    .getByLabel("Required by", { exact: true })
    .fill("2050-01-01T12:00");
  await page
    .getByLabel("Community area", { exact: true })
    .fill("Synthetic North");
  await page.getByLabel("Approximate latitude").fill("23.75");
  await page.getByLabel("Approximate longitude").fill("90.38");
  await page.getByRole("button", { name: "Post need", exact: true }).click();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Counted units require a whole number" }),
  ).toBeVisible();
  expect(submitted).toBe(false);
});

test("an assisted need requires organization authority and explicit consent", async ({
  page,
}) => {
  let body: Record<string, unknown> | undefined;
  await isolateApi(page, {
    session: {
      ...individualSession,
      roles: ["INDIVIDUAL", "NGO"],
      memberships: [{ organizationId, role: "OWNER", state: "ACTIVE" }],
    },
    handle: async (route, url) => {
      if (
        url.pathname === "/api/v1/needs" &&
        route.request().method() === "POST"
      ) {
        body = route.request().postDataJSON();
        await success(route, need);
        return true;
      }
      if (url.pathname === `/api/v1/needs/${needId}`) {
        await success(route, need);
        return true;
      }
      if (url.pathname === "/api/v1/matches") {
        await success(route, [], null);
        return true;
      }
      return false;
    },
  });
  await page.goto("/portal/needs/new");
  await page.getByLabel("Post on behalf of").selectOption(organizationId);
  await page
    .getByRole("checkbox", { name: /I am posting an aggregate/ })
    .check();
  await expect(
    page.getByRole("checkbox", { name: /I have authority and consent/ }),
  ).toBeVisible();
  await page.getByLabel("Category", { exact: true }).selectOption("BOOKS");
  await page.getByLabel("Required quantity", { exact: true }).fill("2");
  await page
    .getByLabel("Required by", { exact: true })
    .fill("2050-01-01T12:00");
  await page
    .getByLabel("Community area", { exact: true })
    .fill("Synthetic North");
  await page.getByLabel("Approximate latitude").fill("23.75");
  await page.getByLabel("Approximate longitude").fill("90.38");
  await page.getByRole("button", { name: "Post need", exact: true }).click();
  expect(body).toBeUndefined();
  await page
    .getByRole("checkbox", { name: /I have authority and consent/ })
    .check();
  await page.getByRole("button", { name: "Post need", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/needs/${needId}$`));
  expect(body).toMatchObject({
    organizationId,
    assisted: true,
    authorityConfirmed: true,
    quantity: 2,
  });
});

test("donor partial approval reconciles the reserved quantity returned by the server", async ({
  page,
}) => {
  let current = { ...claim };
  let body: Record<string, unknown> | undefined;
  await isolateApi(page, {
    session: individualSession,
    handle: async (route, url) => {
      if (url.pathname === `/api/v1/claims/${claimId}/actions`) {
        body = route.request().postDataJSON();
        current = {
          ...claim,
          state: "RESERVED",
          allocatedQuantity: 3,
          taskId,
          reservationExpiry: future,
        };
        await success(route, current);
        return true;
      }
      if (url.pathname === `/api/v1/donations/${listingId}`) {
        await success(route, donation);
        return true;
      }
      if (url.pathname === `/api/v1/claims/${claimId}`) {
        await success(route, current);
        return true;
      }
      return false;
    },
  });
  await page.goto(`/portal/claims/${claimId}`);
  await page.getByLabel("Quantity to approve").fill("3");
  await page
    .getByLabel("Reason", { exact: true })
    .fill("Synthetic partial allocation.");
  await page.getByRole("button", { name: "Request claim update" }).click();
  await expect(page.getByText("Reserved", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("definition").filter({ hasText: /^3 UNIT$/ }),
  ).toBeVisible();
  expect(body).toMatchObject({
    action: "APPROVE",
    quantity: 3,
    reason: "Synthetic partial allocation.",
  });
});

test("a conflicting approval refreshes the claim and removes stale approval controls", async ({
  page,
}) => {
  let current = { ...claim };
  await isolateApi(page, {
    session: individualSession,
    handle: async (route, url) => {
      if (url.pathname === `/api/v1/claims/${claimId}/actions`) {
        current = { ...claim, state: "EXPIRED" };
        await failure(route, 409, "CONFLICT", "The reservation expired.");
        return true;
      }
      if (url.pathname === `/api/v1/donations/${listingId}`) {
        await success(route, donation);
        return true;
      }
      if (url.pathname === `/api/v1/claims/${claimId}`) {
        await success(route, current);
        return true;
      }
      return false;
    },
  });
  await page.goto(`/portal/claims/${claimId}`);
  await page.getByLabel("Reason", { exact: true }).fill("Synthetic approval.");
  await page.getByRole("button", { name: "Request claim update" }).click();
  await expect(page.getByText("Expired", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Request claim update" }),
  ).toHaveCount(0);
});

test("a receiver confirms receipt through the PIN endpoint rather than a direct task action", async ({
  page,
}) => {
  let current = { ...task };
  let body: Record<string, unknown> | undefined;
  await isolateApi(page, {
    session: individualSession,
    handle: async (route, url) => {
      if (url.pathname === `/api/v1/tasks/${taskId}/redeem-handover`) {
        body = route.request().postDataJSON();
        current = { ...task, stage: "CONFIRMED", eligibleActions: [] };
        await success(route, current);
        return true;
      }
      if (url.pathname === `/api/v1/tasks/${taskId}`) {
        await success(route, current);
        return true;
      }
      return false;
    },
  });
  await page.goto(`/portal/tasks/${taskId}`);
  await expect(page.getByLabel("Task action")).toHaveCount(0);
  await page.getByRole("link", { name: "Use handover PIN" }).click();
  await page.getByLabel("Eight-digit PIN").fill("86753091");
  await page
    .getByRole("checkbox", { name: /I have completed the current stage/ })
    .check();
  await page
    .getByRole("button", { name: "Verify PIN and confirm stage" })
    .click();
  await expect(page.getByText(/This task is confirmed/)).toBeVisible();
  expect(body).toMatchObject({
    stage: "RECEIPT",
    token: "86753091",
    safetyConfirmed: true,
  });
});

test("a PIN expiry explanation survives task revalidation", async ({ page }) => {
  let reads = 0;
  await isolateApi(page, { session: individualSession, handle: async (route, url) => {
    if (url.pathname === `/api/v1/tasks/${taskId}`) {
      reads++;
      await success(route, { ...task, eligibleActions: ["ISSUE_RECEIPT_TOKEN"] });
      return true;
    }
    if (url.pathname === `/api/v1/tasks/${taskId}/handover-token`) {
      await failure(route, 410, "EXPIRED", "Collection window unavailable.");
      return true;
    }
    return false;
  } });
  await page.goto(`/portal/handover/${taskId}`);
  await page.getByRole("button", { name: "Request handover PIN", exact: true }).click();
  await expect.poll(() => reads).toBeGreaterThanOrEqual(2);
  await expect(page.getByRole("alert").filter({ hasText: "Handover PIN cannot be issued" })).toContainText("scheduled collection window");
  await expect(page.getByRole("button", { name: "Request handover PIN", exact: true })).toBeEnabled();
});

test("handover PIN can be hidden and is never written to browser storage", async ({
  page,
}) => {
  await isolateApi(page, {
    session: individualSession,
    handle: async (route, url) => {
      if (url.pathname === `/api/v1/tasks/${taskId}`) {
        await success(route, task);
        return true;
      }
      if (url.pathname === `/api/v1/tasks/${taskId}/handover-token`) {
        await success(route, {
          token: "86753091",
          expiresAt: future,
          stage: "RECEIPT",
        });
        return true;
      }
      return false;
    },
  });
  await page.goto(`/portal/handover/${taskId}`);
  await page.getByRole("button", { name: "Request handover PIN" }).click();
  await expect(page.getByText("86753091", { exact: true })).toBeVisible();
  expect(
    await page.evaluate(() =>
      JSON.stringify({
        local: { ...localStorage },
        session: { ...sessionStorage },
      }),
    ),
  ).not.toContain("86753091");
  await page.getByRole("button", { name: "Hide PIN", exact: true }).click();
  await expect(page.getByText("86753091", { exact: true })).toHaveCount(0);
});

test("quarantine discovered by handover polling removes the issued PIN and QR", async ({
  page,
}) => {
  await page.clock.install();
  let current = { ...task };
  await isolateApi(page, {
    session: individualSession,
    handle: async (route, url) => {
      if (url.pathname === `/api/v1/tasks/${taskId}`) {
        await success(route, current);
        return true;
      }
      if (url.pathname === `/api/v1/tasks/${taskId}/handover-token`) {
        await success(route, {
          token: "86753091",
          expiresAt: future,
          stage: "RECEIPT",
        });
        return true;
      }
      return false;
    },
  });
  await page.goto(`/portal/handover/${taskId}`);
  await page.getByRole("button", { name: "Request handover PIN" }).click();
  await expect(page.getByText("86753091", { exact: true })).toBeVisible();
  current = { ...task, stage: "QUARANTINED", eligibleActions: [] };
  await page.clock.fastForward(11_000);
  await expect(page.getByText(/This task is quarantined/)).toBeVisible();
  await expect(page.getByText("86753091", { exact: true })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Verify PIN and confirm stage" }),
  ).toHaveCount(0);
});

test("handover PIN is cleared when the active organization changes", async ({
  page,
}) => {
  const secondOrganizationId = "20000000-0000-4000-8000-000000000002";
  await isolateApi(page, {
    session: {
      ...individualSession,
      memberships: [
        { organizationId, role: "OWNER", state: "ACTIVE" },
        {
          organizationId: secondOrganizationId,
          role: "OWNER",
          state: "ACTIVE",
        },
      ],
    },
    handle: async (route, url) => {
      if (url.pathname === `/api/v1/tasks/${taskId}`) {
        await success(route, task);
        return true;
      }
      if (url.pathname === `/api/v1/tasks/${taskId}/handover-token`) {
        await success(route, {
          token: "86753091",
          expiresAt: future,
          stage: "RECEIPT",
        });
        return true;
      }
      return false;
    },
  });
  await page.goto(`/portal/handover/${taskId}`);
  await page.getByRole("button", { name: "Request handover PIN" }).click();
  await expect(page.getByText("86753091", { exact: true })).toBeVisible();
  await page
    .getByLabel("Active organization", { exact: true })
    .selectOption(secondOrganizationId);
  await expect(page.getByText("86753091", { exact: true })).toHaveCount(0);
});

test("unavailable backup service never fabricates candidates or confirms reassignment", async ({
  page,
}) => {
  let reassigned = false;
  await isolateApi(page, {
    session: individualSession,
    handle: async (route, url) => {
      if (url.pathname === `/api/v1/donations/${listingId}`) {
        await success(route, donation);
        return true;
      }
      if (url.pathname === `/api/v1/claims/${claimId}`) {
        await success(route, {
          ...claim,
          state: "RESERVED",
          allocatedQuantity: 10,
          reservationExpiry: future,
          taskId,
        });
        return true;
      }
      if (url.pathname === `/api/v1/claims/${claimId}/alternatives`) {
        await failure(
          route,
          503,
          "BACKEND_UNAVAILABLE",
          "Backup service unavailable.",
        );
        return true;
      }
      if (url.pathname === `/api/v1/claims/${claimId}/reassign`) {
        reassigned = true;
        await success(route, claim);
        return true;
      }
      return false;
    },
  });
  await page.goto(`/portal/claims/${claimId}`);
  await page
    .getByRole("button", { name: "Find eligible alternatives" })
    .click();
  await expect(
    page.getByText(/This service is not available yet/),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Request reassignment" }),
  ).toHaveCount(0);
  expect(reassigned).toBe(false);
});

test("a requester organization teammate is not shown donor or requester-only claim controls", async ({
  page,
}) => {
  await isolateApi(page, {
    session: {
      ...individualSession,
      memberships: [{ organizationId, role: "STAFF", state: "ACTIVE" }],
    },
    handle: async (route, url) => {
      if (url.pathname === `/api/v1/claims/${claimId}`) {
        await success(route, { ...claim, organizationId });
        return true;
      }
      if (url.pathname === `/api/v1/donations/${listingId}`) {
        await success(route, { ...donation, eligibleActions: ["CLAIM"] });
        return true;
      }
      return false;
    },
  });
  await page.goto(`/portal/claims/${claimId}`);
  await expect(
    page.getByRole("heading", { name: `Claim ${claimId.slice(0, 8)}` }),
  ).toBeVisible();
  await expect(page.getByText("10 UNIT", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Claim action")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Find eligible alternatives" }),
  ).toHaveCount(0);
});

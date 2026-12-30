import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import {
  expect,
  test,
  type Browser,
  type Page,
  type Response,
} from "@playwright/test";
import { z } from "zod";

const accountManifest = z.object({
  synthetic: z.literal(true),
  projectUrl: z.url(),
  accounts: z.array(
    z.object({
      key: z.string(),
      role: z.string(),
      email: z.email(),
      password: z.string().min(1),
      userId: z.uuid(),
    }),
  ),
});
type Account = z.output<typeof accountManifest>["accounts"][number];
let accounts: Account[] = [];
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";
const pickupPointId = "60000000-0000-4000-8000-000000000001";
const localTime = (minutes: number) => {
  const date = new Date(Date.now() + minutes * 60_000);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
};

test.use({ trace: "off", screenshot: "off", video: "off" });

// This suite never seeds, migrates, resets, uses maintenance credentials, mocks
// responses, or accesses a hosted project. The caller confirms the running app
// uses the same disposable local project as the pre-existing seed manifest.
test.describe("P2 real disposable synthetic rescue browser journey", () => {
  test.skip(
    !process.env.ORPON_TEST_ACCOUNT_FILE ||
      process.env.ORPON_LOCAL_API_TESTS !== "true",
    "Requires an existing disposable local synthetic manifest, ORPON_LOCAL_API_TESTS=true, and an app confirmed to use that local project.",
  );

  test.beforeAll(async () => {
    if (!["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname))
      throw new Error(
        "Real rescue browser tests require a local application URL.",
      );
    const manifest = accountManifest.parse(
      JSON.parse(await readFile(process.env.ORPON_TEST_ACCOUNT_FILE!, "utf8")),
    );
    if (
      !["localhost", "127.0.0.1"].includes(
        new URL(manifest.projectUrl).hostname,
      )
    )
      throw new Error(
        "Real rescue browser tests require a disposable local synthetic project.",
      );
    const declaredProject = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (
      !declaredProject ||
      !["localhost", "127.0.0.1"].includes(new URL(declaredProject).hostname) ||
      new URL(declaredProject).origin !== new URL(manifest.projectUrl).origin
    )
      throw new Error(
        "Declare the same local NEXT_PUBLIC_SUPABASE_URL used to launch the test app and produce its synthetic manifest.",
      );
    accounts = manifest.accounts;
  });

  async function persona(browser: Browser, key: string) {
    const account = accounts.find((value) => value.key === key);
    if (!account)
      throw new Error(
        `The local synthetic manifest is missing the ${key} persona.`,
      );
    const context = await browser.newContext({ baseURL });
    const page = await context.newPage();
    try {
      await page.goto("/login");
      await page.getByLabel("Email", { exact: true }).fill(account.email);
      await page.getByLabel("Password", { exact: true }).fill(account.password);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await expect(page).toHaveURL(/\/portal$/);
    } catch {
      await context.close();
      throw new Error(
        `Synthetic ${key} login failed. Credentials are omitted.`,
      );
    }
    return { context, page, account };
  }

  function mutation(page: Page, path: string, method = "POST") {
    return page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === path &&
        response.request().method() === method,
    );
  }
  async function checked(response: Response, expected: number) {
    expect(response.status()).toBe(expected);
    return response.json();
  }
  async function issuePin(
    page: Page,
    taskId: string,
    stage: "PICKUP" | "RECEIPT",
  ) {
    await page.goto(`/portal/handover/${taskId}`);
    await page
      .getByLabel("Handover stage", { exact: true })
      .selectOption(stage);
    const response = mutation(page, `/api/v1/tasks/${taskId}/handover-token`);
    await page
      .getByRole("button", { name: "Request handover PIN", exact: true })
      .click();
    const body = await checked(await response, 200);
    expect(body.data.stage).toBe(stage);
    expect(
      typeof body.data.token === "string" && /^[0-9]{8}$/.test(body.data.token),
    ).toBe(true);
    return body.data.token as string;
  }
  async function redeemPin(
    page: Page,
    taskId: string,
    stage: "PICKUP" | "RECEIPT",
    pin: string,
  ) {
    await page.goto(`/portal/handover/${taskId}`);
    await page
      .getByLabel("Handover stage", { exact: true })
      .selectOption(stage);
    await page.getByLabel("Eight-digit PIN", { exact: true }).fill(pin);
    await page
      .getByLabel("I have completed the current stage’s safety checks.", {
        exact: false,
      })
      .check();
    const response = mutation(page, `/api/v1/tasks/${taskId}/redeem-handover`);
    await page
      .getByRole("button", {
        name: "Verify PIN and confirm stage",
        exact: true,
      })
      .click();
    return (await checked(await response, 200)).data;
  }

  test("item publication, partial approval and independent volunteer pickup/delivery/receipt persist", async ({
    browser,
  }) => {
    test.setTimeout(180_000);
    const donor = await persona(browser, "donor");
    const receiver = await persona(browser, "receiver");
    const volunteer = await persona(browser, "volunteer");
    try {
      expect(
        new Set([
          donor.account.userId,
          receiver.account.userId,
          volunteer.account.userId,
        ]).size,
      ).toBe(3);
      const title = `Synthetic rescue books ${randomUUID().slice(0, 8)}`;
      await donor.page.goto("/portal/donations/new");
      await donor.page
        .getByLabel("Offer for", { exact: true })
        .selectOption("");
      await donor.page.getByLabel("Title", { exact: true }).fill(title);
      await donor.page
        .getByLabel("Description", { exact: true })
        .fill("Disposable local browser demonstration. Fictional books only.");
      await donor.page
        .getByLabel("Category", { exact: true })
        .filter({ visible: true })
        .selectOption("BOOKS");
      await donor.page.getByLabel("Quantity", { exact: true }).fill("4");
      await donor.page
        .getByLabel("Neighborhood or town", { exact: true })
        .fill("Demo North");
      await donor.page
        .getByLabel("Approximate latitude", { exact: true })
        .fill("23.81");
      await donor.page
        .getByLabel("Approximate longitude", { exact: true })
        .fill("90.41");
      await donor.page
        .getByLabel("Pickup opens", { exact: true })
        .fill(localTime(-5));
      await donor.page
        .getByLabel("Pickup closes", { exact: true })
        .fill(localTime(120));
      await donor.page
        .getByLabel("Approved pickup point reference", { exact: true })
        .fill(pickupPointId);
      await donor.page
        .getByRole("button", { name: "Review donation", exact: true })
        .click();
      await expect(
        donor.page.getByRole("heading", {
          name: "Review before saving",
          exact: true,
        }),
      ).toBeVisible();
      const creation = mutation(donor.page, "/api/v1/donations");
      await donor.page
        .getByRole("button", { name: "Save donation", exact: true })
        .click();
      const created = (await checked(await creation, 201)).data;
      expect(created.status).toBe("DRAFT");
      await donor.page
        .getByLabel("Available action", { exact: true })
        .selectOption("PUBLISH");
      await donor.page
        .getByLabel("Reason", { exact: true })
        .filter({ visible: true })
        .fill("Synthetic local browser publication.");
      const publication = mutation(
        donor.page,
        `/api/v1/donations/${created.id}/actions`,
      );
      await donor.page
        .getByRole("button", { name: "Apply action", exact: true })
        .click();
      expect((await checked(await publication, 200)).data.status).toBe(
        "PUBLISHED",
      );

      await receiver.page.goto(`/donations/${created.id}`);
      await receiver.page
        .getByLabel("Quantity (Unit)", { exact: true })
        .fill("3");
      await receiver.page
        .getByLabel("Pickup method", { exact: true })
        .selectOption("VOLUNTEER");
      const request = mutation(receiver.page, "/api/v1/claims");
      await receiver.page
        .getByRole("button", { name: "Request quantity", exact: true })
        .click();
      const claim = (await checked(await request, 201)).data;
      expect(claim.state).toBe("REQUESTED");
      await expect(
        receiver.page.getByText("A request is not a confirmed reservation.", {
          exact: false,
        }),
      ).toBeVisible();

      await donor.page.goto(`/portal/claims/${claim.id}`);
      await donor.page
        .getByLabel("Claim action", { exact: true })
        .selectOption("APPROVE");
      await donor.page
        .getByLabel("Quantity to approve", { exact: true })
        .fill("2");
      await donor.page
        .getByLabel("Reason", { exact: true })
        .filter({ visible: true })
        .fill("Synthetic partial approval of two books.");
      const approval = mutation(
        donor.page,
        `/api/v1/claims/${claim.id}/actions`,
      );
      await donor.page
        .getByRole("button", { name: "Request claim update", exact: true })
        .click();
      const allocated = (await checked(await approval, 200)).data;
      expect(allocated.state).toBe("RESERVED");
      expect(allocated.allocatedQuantity).toBe(2);
      expect(allocated.requestedQuantity).toBe(3);
      const taskId = z.uuid().parse(allocated.taskId);

      await donor.page.goto(`/portal/tasks/${taskId}`);
      await donor.page
        .getByLabel("Task action", { exact: true })
        .selectOption("SCHEDULE");
      const collectionStart = localTime(1);
      await donor.page
        .getByLabel("Collection starts", { exact: true })
        .fill(collectionStart);
      await donor.page
        .getByLabel("Collection ends", { exact: true })
        .fill(localTime(15));
      const schedule = mutation(donor.page, `/api/v1/tasks/${taskId}/actions`);
      await donor.page
        .getByRole("button", { name: "Confirm task action", exact: true })
        .click();
      await checked(await schedule, 200);

      await volunteer.page.goto("/portal/availability");
      await volunteer.page.getByLabel("Start time", { exact: true }).fill(localTime(-5));
      await volunteer.page.getByLabel("End time", { exact: true }).fill(localTime(30));
      await volunteer.page.getByLabel("Service area", { exact: true }).fill("Demo North");
      await volunteer.page.getByLabel("Resource category", { exact: true }).selectOption("BOOKS");
      await volunteer.page.getByLabel("Capacity unit", { exact: true }).selectOption("UNIT");
      await volunteer.page.getByLabel("Carrying quantity", { exact: true }).fill("10");
      const availability = mutation(volunteer.page, "/api/v1/availability");
      await volunteer.page.getByRole("button", { name: "Add availability", exact: true }).click();
      await checked(await availability, 201);

      await volunteer.page.goto(`/portal/tasks/${taskId}`);
      await volunteer.page
        .getByLabel("Task action", { exact: true })
        .selectOption("ACCEPT");
      const assignment = mutation(
        volunteer.page,
        `/api/v1/tasks/${taskId}/actions`,
      );
      await volunteer.page
        .getByRole("button", { name: "Confirm task action", exact: true })
        .click();
      expect((await checked(await assignment, 200)).data.stage).toBe(
        "ASSIGNED",
      );
      await expect
        .poll(() => Date.now(), { timeout: 65_000, intervals: [500] })
        .toBeGreaterThanOrEqual(Date.parse(collectionStart));
      const pickup = await issuePin(donor.page, taskId, "PICKUP");
      const forbiddenSelfConfirmation = await donor.page.request.post(
        `/api/v1/tasks/${taskId}/redeem-handover`,
        {
          headers: { origin: baseURL },
          data: { stage: "PICKUP", token: pickup, safetyConfirmed: true },
        },
      );
      expect(forbiddenSelfConfirmation.status()).toBe(403);
      expect(
        (await redeemPin(volunteer.page, taskId, "PICKUP", pickup)).stage,
      ).toBe("PICKED_UP");

      await volunteer.page.goto(`/portal/tasks/${taskId}`);
      await volunteer.page
        .getByLabel("Task action", { exact: true })
        .selectOption("MARK_DELIVERED");
      await volunteer.page
        .getByLabel("I have checked the batch, packaging, condition", {
          exact: false,
        })
        .check();
      const delivery = mutation(
        volunteer.page,
        `/api/v1/tasks/${taskId}/actions`,
      );
      await volunteer.page
        .getByRole("button", { name: "Confirm task action", exact: true })
        .click();
      expect((await checked(await delivery, 200)).data.stage).toBe("DELIVERED");
      const receipt = await issuePin(volunteer.page, taskId, "RECEIPT");
      expect(
        (await redeemPin(receiver.page, taskId, "RECEIPT", receipt)).stage,
      ).toBe("CONFIRMED");
      const replay = await receiver.page.request.post(
        `/api/v1/tasks/${taskId}/redeem-handover`,
        {
          headers: { origin: baseURL },
          data: { stage: "RECEIPT", token: receipt, safetyConfirmed: true },
        },
      );
      expect(replay.status()).not.toBe(200);
      const current = await donor.page.request.get(
        `/api/v1/donations/${created.id}`,
      );
      expect(current.status()).toBe(200);
      const stock = (await current.json()).data;
      expect(stock.availableQuantity).toBe(2);
      expect(stock.deliveredQuantity).toBe(2);
      expect(stock.inCustodyQuantity).toBe(0);
      expect(stock.reservedQuantity).toBe(0);
      const persistedClaim = await receiver.page.request.get(
        `/api/v1/claims/${claim.id}`,
      );
      expect(persistedClaim.status()).toBe(200);
      expect((await persistedClaim.json()).data.state).toBe("CONFIRMED");
    } finally {
      await Promise.all([
        donor.context.close(),
        receiver.context.close(),
        volunteer.context.close(),
      ]);
    }
  });
});

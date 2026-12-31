import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { z } from "zod";

const AccountManifestSchema = z.object({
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
type Account = z.infer<typeof AccountManifestSchema>["accounts"][number];
let accounts: Account[] = [];

test.use({ trace: "off", screenshot: "off", video: "off" });

// The manifest is produced by Naim's authorized disposable seed. These journeys
// use real HTTP cookies and UI actions, with no browser response overrides.
test.describe("P1 real disposable synthetic API browser journeys", () => {
  test.skip(
    !process.env.ORPON_TEST_ACCOUNT_FILE,
    "Requires ORPON_TEST_ACCOUNT_FILE from an approved isolated synthetic seed and a running app connected to that database.",
  );

  test.beforeAll(async () => {
    const manifest = AccountManifestSchema.parse(
      JSON.parse(await readFile(process.env.ORPON_TEST_ACCOUNT_FILE!, "utf8")),
    );
    if (
      !["127.0.0.1", "localhost"].includes(
        new URL(manifest.projectUrl).hostname,
      )
    ) {
      throw new Error(
        "This browser suite requires a disposable local synthetic database manifest.",
      );
    }
    accounts = manifest.accounts;
  });

  async function signIn(page: Page, account: Account) {
    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).waitFor();
    try {
      await page.getByLabel("Email", { exact: true }).fill(account.email);
      await page.getByLabel("Password", { exact: true }).fill(account.password);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await expect(page).toHaveURL(/\/portal$/);
    } catch {
      throw new Error(
        `Synthetic ${account.key} browser login failed. Credentials are omitted.`,
      );
    }
    await expect(
      page.getByRole("heading", { name: "Your workspace", exact: true }),
    ).toBeVisible();
  }

  async function personaPage(browser: Browser, key: string) {
    const account = accounts.find((candidate) => candidate.key === key);
    if (!account)
      throw new Error(`The synthetic manifest is missing the ${key} persona.`);
    const context = await browser.newContext({
      baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000",
    });
    const page = await context.newPage();
    await signIn(page, account);
    return { context, page };
  }

  test("all seeded personas use independent real browser sessions", async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    for (const key of [
      "businessA",
      "businessB",
      "ngo",
      "donor",
      "receiver",
      "volunteer",
      "admin", "sponsor", "community", "handler",
    ]) {
      const { context, page } = await personaPage(browser, key);
      const session = await page.request.get("/api/v1/me");
      expect(session.ok()).toBe(true);
      const body = await session.json();
      expect(body.data.demoMode).toBe(true);
      expect(body.data.roles).toContain(
        accounts.find((account) => account.key === key)!.role,
      );
      await page.getByRole("button", { name: "Sign out", exact: true }).click();
      await expect
        .poll(async () => (await page.request.get("/api/v1/me")).status())
        .toBe(401);
      await context.close();
    }
  });

  test("profile save persists through reload and an individual cannot review", async ({
    browser,
  }) => {
    const { context, page } = await personaPage(browser, "receiver");
    try {
      await page.goto("/portal/profile");
      await page
        .getByLabel("Display name", { exact: true })
        .fill("Synthetic browser receiver");
      await page.getByLabel("Area", { exact: true }).fill("Demo Browser South");
      await page
        .getByRole("button", { name: "Save profile", exact: true })
        .click();
      await expect(
        page.getByRole("status").filter({ hasText: /saved|updated/i }),
      ).toBeVisible();
      await page.reload();
      await expect(
        page.getByLabel("Display name", { exact: true }),
      ).toHaveValue("Synthetic browser receiver");
      await page.goto("/portal/admin");
      await expect(page.getByRole("button", { name: /approve/i })).toHaveCount(
        0,
      );
      expect(
        (await page.request.get("/api/v1/admin/verifications")).status(),
      ).toBe(403);
    } finally {
      await context.close();
    }
  });

  test("organization verification needs a separate admin session and becomes public after approval", async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const donor = await personaPage(browser, "donor");
    const admin = await personaPage(browser, "admin");
    try {
      const name = `Synthetic browser pantry ${randomUUID().slice(0, 8)}`;
      await donor.page.goto("/portal/organizations/new");
      await donor.page
        .getByLabel("Organization name", { exact: true })
        .fill(name);
      await donor.page
        .getByLabel("Organization type", { exact: true })
        .selectOption("NGO");
      await donor.page
        .getByLabel("Community area", { exact: true })
        .fill("Demo Browser South");
      await donor.page
        .getByLabel("Introduction", { exact: true })
        .fill("Synthetic browser verification journey.");
      await donor.page
        .getByLabel("Capabilities", { exact: true })
        .fill("PACKAGING");
      const created = donor.page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/api/v1/organizations" &&
          response.request().method() === "POST",
      );
      await donor.page
        .getByRole("button", { name: "Create organization", exact: true })
        .click();
      const createdResponse = await created;
      expect(createdResponse.ok()).toBe(true);
      const { data: organization } = await createdResponse.json();
      expect(organization.verificationState).toBe("PENDING");
      await donor.page.goto("/portal/verification");
      await donor.page.getByLabel("Request type").selectOption("ORGANIZATION");
      await donor.page
        .getByLabel("Organization", { exact: true })
        .selectOption(organization.id);
      await donor.page
        .getByLabel("Review details")
        .fill("Synthetic browser review details.");
      await donor.page
        .getByRole("button", { name: "Request verification", exact: true })
        .click();
      await expect(
        donor.page.getByRole("status").filter({ hasText: "Request received" }),
      ).toContainText("pending");
      await admin.page.goto("/portal/admin");
      const requestHeading = admin.page.getByRole("heading", {
        name: `Organization ${organization.id.slice(0, 8)}`,
        exact: true,
      });
      for (
        let pageNumber = 0;
        pageNumber < 20 && !(await requestHeading.isVisible());
        pageNumber += 1
      ) {
        const next = admin.page.getByRole("button", {
          name: "Next page",
          exact: true,
        });
        if (!(await next.isVisible())) break;
        await next.click();
        await admin.page.waitForLoadState("networkidle");
      }
      const request = admin.page
        .getByRole("article")
        .filter({ has: requestHeading });
      await request
        .getByLabel("Decision reason")
        .fill("Synthetic independent browser approval.");
      await request
        .getByRole("button", { name: "Approve request", exact: true })
        .click();
      await expect(
        admin.page
          .getByRole("status")
          .filter({ hasText: /Review list refreshed/i })
          .first(),
      ).toBeVisible();
      await donor.page.goto(`/partners/${organization.id}`);
      await expect(
        donor.page.getByRole("heading", { level: 1, name }),
      ).toBeVisible();
    } finally {
      await donor.context.close();
      await admin.context.close();
    }
  });
});

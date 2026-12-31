import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { z } from "zod";

// Explicitly opt in to existing synthetic accounts. This never seeds, grants
// roles, changes passwords, or runs destructive disposable-DB journeys.
test.use({ trace: "off", screenshot: "off", video: "off" });
test("configured synthetic accounts independently sign in and sign out", async ({ browser, baseURL }) => {
  test.skip(
    !process.env.ORPON_TEST_ACCOUNT_FILE ||
      (process.env.ORPON_CONFIGURED_PERSONAS !== "true" && process.env.ORPON_LOCAL_API_TESTS !== "true"),
    "Requires explicit existing-account verification or the disposable local runner.",
  );
  test.setTimeout(120_000);
  const manifest = z.object({
    synthetic: z.literal(true),
    projectUrl: z.url(),
    accounts: z.array(z.object({
      key: z.string(), userId: z.uuid(), role: z.string(),
      email: z.email().refine(email => email.endsWith("@demo.orpon.test")),
      password: z.string().min(1),
    })).min(1),
  }).parse(JSON.parse(await readFile(process.env.ORPON_TEST_ACCOUNT_FILE!, "utf8")));
  expect(new URL(manifest.projectUrl).origin).toBe(new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).origin);
  for (const account of manifest.accounts) {
    const context = await browser.newContext({ baseURL });
    let phase = "open sign-in page";
    try {
      const page = await context.newPage();
      await page.goto("/login");
      await page.getByLabel("Email", { exact: true }).fill(account.email);
      await page.getByLabel("Password", { exact: true }).fill(account.password);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      phase = "wait for workspace";
      await expect(page, `Synthetic ${account.key} sign-in`).toHaveURL(/\/portal$/);
      const session = await page.request.get("/api/v1/me");
      expect(session.status(), account.key).toBe(200);
      const current = (await session.json()).data;
      phase = "check identity and roles";
      expect(current.userId, account.key).toBe(account.userId);
      expect(current.roles, account.key).toContain(account.role);
      if (account.key === "handler") expect(current.capabilities).toContain("FOOD_REVIEW");
      phase = "sign out";
      await page.getByRole("button", { name: "Sign out", exact: true }).click();
      await expect(page).toHaveURL(/\/login$/);
      expect((await page.request.get("/api/v1/me")).status()).toBe(401);
    } catch {
      throw new Error(`Synthetic ${account.key} verification failed at ${phase}. Credentials are omitted.`);
    } finally { await context.close(); }
  }
});

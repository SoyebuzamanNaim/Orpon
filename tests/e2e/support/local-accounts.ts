import { readFile } from "node:fs/promises";
import { expect, type Browser, type Page } from "@playwright/test";
import { z } from "zod";
const manifestSchema = z.object({ synthetic: z.literal(true), projectUrl: z.url(), accounts: z.array(z.object({ key: z.string(), email: z.email(), password: z.string(), userId: z.uuid(), role: z.string() })) });
export const localIntegrationEnabled = process.env.ORPON_LOCAL_API_TESTS === "true" && !!process.env.ORPON_TEST_ACCOUNT_FILE;
export async function localPersonas(browser: Browser) {
  const baseURL = process.env.PLAYWRIGHT_BASE_URL;
  const project = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!baseURL || !project || ![baseURL,project].every(url => ["localhost","127.0.0.1"].includes(new URL(url).hostname))) throw new Error("Declare a local application and disposable local database.");
  const manifest = manifestSchema.parse(JSON.parse(await readFile(process.env.ORPON_TEST_ACCOUNT_FILE!, "utf8")));
  if (new URL(manifest.projectUrl).origin !== new URL(project).origin) throw new Error("The synthetic manifest must match the disposable project.");
  return async (key: string) => {
    const account = manifest.accounts.find(item => item.key === key);
    if (!account) throw new Error(`Missing synthetic ${key} persona.`);
    const context = await browser.newContext({ baseURL });
    const page = await context.newPage();
    try {
      await page.goto("/login");
      await page.getByLabel("Email",{exact:true}).fill(account.email);
      await page.getByLabel("Password",{exact:true}).fill(account.password);
      await page.getByRole("button",{name:"Sign in",exact:true}).click();
      await expect(page).toHaveURL(/\/portal$/);
      const response = await page.request.get("/api/v1/me"); expect(response.status()).toBe(200);
      const session = (await response.json()).data;
      const organizationId = session.memberships.find((member: {state:string}) => member.state === "ACTIVE")?.organizationId as string | undefined;
      return { page, context, account, organizationId };
    } catch { await context.close(); throw new Error(`Synthetic ${key} sign-in failed. Credentials are omitted.`); }
  };
}
export async function jsonRequest(page: Page, path: string, method = "GET", data?: unknown, status = 200) {
  const response = await page.request.fetch(`/api/v1${path}`, { method, headers: { origin: process.env.PLAYWRIGHT_BASE_URL! }, ...(data === undefined ? {} : { data }) });
  expect(response.status(), `${method} ${path}`).toBe(status);
  return (await response.json()).data;
}
export const future = (minutes: number) => new Date(Date.now()+minutes*60_000).toISOString();
export const localDateTime = (minutes: number) => { const time = new Date(Date.now()+minutes*60_000); return new Date(time.getTime()-time.getTimezoneOffset()*60_000).toISOString().slice(0,16); };

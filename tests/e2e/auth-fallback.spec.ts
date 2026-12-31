import { expect, test } from "@playwright/test";

test.use({ javaScriptEnabled: false });

for (const [path, button] of [["/login", "Sign in"], ["/register", "Create account"]] as const) {
  test(`${path} never places credentials in the URL before hydration`, async ({ page }) => {
    await page.goto(path);
    if (path === "/register") await page.getByLabel("Display name", { exact: true }).fill("Synthetic tester");
    await page.getByLabel("Email", { exact: true }).fill("fallback-check@example.test");
    await page.getByLabel("Password", { exact: true }).fill("fictional-password-123");
    const submission = page.waitForRequest((request) => request.isNavigationRequest() && new URL(request.url()).pathname === path);
    await page.getByRole("button", { name: button, exact: true }).click();
    const request = await submission;
    expect(request.method()).toBe("POST");
    expect(new URL(request.url()).search).toBe("");
    expect(page.url()).not.toContain("fallback-check");
    expect(page.url()).not.toContain("fictional-password");
  });
}

import { expect, test } from "@playwright/test";
import {
  failure,
  individualSession,
  isolateApi,
  success,
} from "./support/isolated-api";

test.describe("P1 isolated browser UI with explicit test response overrides", () => {
  test("mobile landing remains readable and keyboard skip navigation reaches content", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await isolateApi(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "waste",
    );
    await expect(page.locator("body")).not.toContainText(/\b(synthetic|demo)\b/i);
    await expect(page.getByText("No real food distribution", { exact: true })).toHaveCount(0);
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: "Skip to content" }),
    ).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await page.getByRole("link", { name: "Join the community" }).click();
    await expect(page).toHaveURL(/\/register$/);
  });

  test("documentation renders supplied content and available account status", async ({
    page,
  }) => {
    await isolateApi(page);
    await page.goto("/docs");
    await expect(page.locator("body")).not.toContainText(/\b(synthetic|demo)\b/i);
    await expect(
      page.getByRole("heading", { name: "Project documentation" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Tools and contributions" }),
    ).toBeVisible();
    await expect(
      page.getByText("npm run test:e2e", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText(/The local seed creates private throwaway accounts/),
    ).toBeVisible();
  });

  test("login surfaces server rejection and keeps the visitor outside the portal", async ({
    page,
  }) => {
    let loginRequests = 0;
    await isolateApi(page, {
      handle: async (route, url) => {
        if (url.pathname !== "/api/v1/auth/login") return false;
        loginRequests += 1;
        expect(route.request().postDataJSON()).toEqual({
          email: "synthetic@demo.orpon.test",
          password: "incorrect-synthetic-password",
        });
        await failure(
          route,
          401,
          "UNAUTHENTICATED",
          "Email or password did not match.",
        );
        return true;
      },
    });
    await page.goto("/login");
    await page
      .getByLabel("Email", { exact: true })
      .fill("synthetic@demo.orpon.test");
    await page
      .getByLabel("Password", { exact: true })
      .fill("incorrect-synthetic-password");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(
      page
        .getByRole("alert")
        .filter({ hasText: "Email or password did not match." }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
    expect(loginRequests).toBe(1);
  });

  test("successful sign-in refreshes the server session and workspace navigation", async ({
    page,
  }) => {
    let signedIn = false;
    await isolateApi(page, {
      handle: async (route, url) => {
        if (url.pathname === "/api/v1/auth/login") {
          signedIn = true;
          await success(route, individualSession);
          return true;
        }
        if (url.pathname === "/api/v1/me") {
          if (signedIn) await success(route, individualSession);
          else
            await failure(
              route,
              401,
              "UNAUTHENTICATED",
              "Sign in to continue.",
            );
          return true;
        }
        return false;
      },
    });
    await page.goto("/login");
    await page
      .getByLabel("Email", { exact: true })
      .fill("synthetic@demo.orpon.test");
    await page
      .getByLabel("Password", { exact: true })
      .fill("synthetic-password-123");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/portal$/);
    await expect(
      page.getByRole("heading", { name: "Your workspace", exact: true }),
    ).toBeVisible();
    const navigation = page.getByLabel("Workspace navigation");
    await expect(
      navigation.getByRole("link", { name: "Verification", exact: true }),
    ).toBeVisible();
    await expect(
      navigation.getByRole("link", { name: "Administration", exact: true }),
    ).toHaveCount(0);
  });

  test("expired session removes private workspace content on revalidation", async ({
    page,
  }) => {
    let expired = false;
    await isolateApi(page, {
      handle: async (route, url) => {
        if (url.pathname !== "/api/v1/me") return false;
        if (expired)
          await failure(route, 401, "UNAUTHENTICATED", "Your session expired.");
        else await success(route, individualSession);
        return true;
      },
    });
    await page.goto("/portal");
    await expect(
      page.getByRole("heading", { name: "Your workspace", exact: true }),
    ).toBeVisible();
    expired = true;
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(
      page.getByRole("heading", {
        name: "Sign in to your workspace",
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByLabel("Workspace navigation")).toHaveCount(0);
  });

  test("registration rejects a short password before sending a request", async ({
    page,
  }) => {
    let registerRequests = 0;
    await isolateApi(page, {
      handle: async (route, url) => {
        if (url.pathname !== "/api/v1/auth/register") return false;
        registerRequests += 1;
        await failure(route, 400, "VALIDATION_ERROR", "Invalid registration.");
        return true;
      },
    });
    await page.goto("/register");
    await page
      .getByLabel("Display name", { exact: true })
      .fill("Synthetic member");
    await page
      .getByLabel("Email", { exact: true })
      .fill("synthetic@demo.orpon.test");
    await page.getByLabel("Password", { exact: true }).fill("short");
    await page
      .getByRole("button", { name: "Create account", exact: true })
      .click();
    expect(registerRequests).toBe(0);
    await expect(page).toHaveURL(/\/register$/);
  });

  test("registration verification-required state gives the next action", async ({
    page,
  }) => {
    await isolateApi(page, {
      handle: async (route, url) => {
        if (url.pathname !== "/api/v1/auth/register") return false;
        expect(route.request().postDataJSON()).not.toHaveProperty("roles");
        await success(route, { state: "VERIFICATION_REQUIRED" });
        return true;
      },
    });
    await page.goto("/register");
    await page
      .getByLabel("Display name", { exact: true })
      .fill("Synthetic member");
    await page
      .getByLabel("Email", { exact: true })
      .fill("synthetic@demo.orpon.test");
    await page
      .getByLabel("Password", { exact: true })
      .fill("synthetic-password-123");
    await page
      .getByRole("button", { name: "Create account", exact: true })
      .click();
    await expect(
      page.getByRole("status").filter({ hasText: /verification link/i }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/register$/);
  });

  test("authenticated navigation uses server capabilities and denies review access", async ({
    page,
  }) => {
    let adminRequests = 0;
    await isolateApi(page, {
      session: individualSession,
      handle: async (route, url) => {
        if (!url.pathname.startsWith("/api/v1/admin/")) return false;
        adminRequests += 1;
        await failure(route, 403, "FORBIDDEN", "Review permission required.");
        return true;
      },
    });
    await page.goto("/portal/admin");
    await expect(
      page.getByText(/permission|access denied|not authorized/i).first(),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /approve/i })).toHaveCount(0);
    expect(adminRequests).toBe(0);
  });
});

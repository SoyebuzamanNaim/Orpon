import { expect, test } from "@playwright/test";
import { individualSession, isolateApi } from "./support/isolated-api";

test("mobile navigation supports keyboard dismissal and resets after a route change", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await isolateApi(page);
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Menu", exact: true });
  const navigation = page.getByRole("navigation", { name: "Main navigation" });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(navigation).toBeHidden();
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(navigation).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(
    navigation.getByRole("link", { name: "Find resources", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await expect(navigation).toBeHidden();
  await toggle.click();
  await navigation.getByRole("link", { name: "Partners", exact: true }).click();
  await expect(page).toHaveURL(/\/partners$/);
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(navigation).toBeHidden();
  await toggle.click();
  await expect(
    navigation.getByRole("link", { name: "Partners", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(navigation.locator('[aria-current="page"]')).toHaveCount(1);
});

test("desktop navigation stays visible after resizing from a closed mobile menu", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await isolateApi(page, { session: individualSession });
  await page.goto("/");
  const navigation = page.getByRole("navigation", { name: "Main navigation" });
  await expect(navigation).toBeHidden();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect(navigation).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Menu", exact: true }),
  ).toBeHidden();
  await expect(
    navigation.getByRole("link", { name: "Your workspace", exact: true }),
  ).toBeVisible();
  await navigation
    .getByRole("link", { name: "Find resources", exact: true })
    .click();
  await expect(page).toHaveURL(/\/explore$/);
  await expect(
    navigation.getByRole("link", { name: "Find resources", exact: true }),
  ).toHaveAttribute("aria-current", "page");
});

test("receipts expand their workspace group and identify the current page", async ({
  page,
}) => {
  await isolateApi(page, { session: individualSession });
  await page.goto("/portal/receipts");
  await expect(
    page.getByRole("heading", { name: "Confirmed handover receipts" }),
  ).toBeVisible();
  const navigation = page.getByLabel("Workspace navigation");
  const receipts = navigation.getByRole("link", {
    name: "Handover receipts",
    exact: true,
  });
  await expect(receipts).toBeVisible();
  await expect(receipts).toHaveAttribute("aria-current", "page");
  await expect(navigation.locator('[aria-current="page"]')).toHaveCount(1);
});

test("install orpon button renders inside the footer when install prompt fires", async ({
  page,
}) => {
  await isolateApi(page);
  await page.goto("/");
  await page.evaluate(() => {
    const event = new Event("beforeinstallprompt", { cancelable: true }) as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
    };
    event.prompt = async () => undefined;
    event.userChoice = Promise.resolve({ outcome: "dismissed" });
    window.dispatchEvent(event);
  });
  await expect(
    page.locator("footer").getByRole("button", { name: "Install Orpon", exact: true }),
  ).toBeVisible();
});

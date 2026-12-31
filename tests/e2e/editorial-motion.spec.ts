import { expect, test } from "@playwright/test";
import { isolateApi } from "./support/isolated-api";

test("scrolling the authored chapters advances the rescue scene in both directions", async ({
  page,
}) => {
  await isolateApi(page);
  await page.goto("/");
  const scene = page.locator("[data-story-step]");
  const chapters = page.locator("#how-it-works article");
  await chapters.nth(2).scrollIntoViewIfNeeded();
  await expect(scene).toHaveAttribute("data-story-step", "2");
  await expect(
    page.getByRole("img", { name: /Illustrative rescue, step 3:/ }),
  ).toBeVisible();
  await chapters.nth(3).scrollIntoViewIfNeeded();
  await expect(scene).toHaveAttribute("data-story-step", "3");
  await chapters.first().scrollIntoViewIfNeeded();
  await expect(scene).toHaveAttribute("data-story-step", "0");
});

test("reduced motion leaves content visible and manual scene controls usable", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await isolateApi(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("waste");
  await expect(
    page.getByRole("img", { name: /Illustrative connection:/ }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            .filter((animation) => animation.playState === "running").length,
      ),
    )
    .toBe(0);
  const story = page.getByRole("region", {
    name: "A donation is only the beginning.",
  });
  await story
    .getByRole("button", { name: "4 Confirm delivery", exact: true })
    .click();
  await expect(page.locator("[data-story-step]")).toHaveAttribute(
    "data-story-step",
    "3",
  );
  await expect(story.getByRole("button", { name: "Next step" })).toBeDisabled();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            .filter((animation) => animation.playState === "running").length,
      ),
    )
    .toBe(0);
});

for (const width of [320, 390, 1024]) {
  test(`editorial composition and role choices fit a ${width}px viewport`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await isolateApi(page);
    await page.goto("/");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const roles = page.getByRole("group", {
      name: "Choose how to participate",
    });
    await roles
      .getByRole("button", { name: "I can help with delivery" })
      .click();
    await expect(
      page.getByRole("link", { name: "Find pickup & delivery tasks" }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await roles.getByRole("button", { name: "We need resources" }).click();
    await expect(
      page.getByRole("link", { name: "Post a community need" }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}

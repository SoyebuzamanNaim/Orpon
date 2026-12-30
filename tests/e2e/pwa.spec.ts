import { expect, test } from "@playwright/test";
import { isolateApi } from "./support/isolated-api";

test.describe("production PWA privacy and offline behavior", () => {
  test.skip(
    process.env.ORPON_PWA_TEST !== "true",
    "Requires a production build/server with service-worker registration enabled.",
  );
  test.use({ serviceWorkers: "allow" });

  test("manifest and real worker cache only public assets; private offline navigation uses neutral fallback", async ({
    page,
    context,
  }) => {
    await isolateApi(page);
    const manifest = await page.request.get("/manifest.webmanifest");
    expect(manifest.ok()).toBe(true);
    const value = await manifest.json();
    expect(value).toMatchObject({
      short_name: "Orpon",
      start_url: "/explore",
      display: "standalone",
    });
    expect(
      value.icons.some(
        (icon: { sizes: string; purpose?: string }) =>
          icon.sizes === "512x512" && icon.purpose === "maskable",
      ),
    ).toBe(true);
    await page.goto("/");
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await expect
      .poll(() =>
        page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
      )
      .toBe(true);
    const paths = await page.evaluate(async () => {
      const names = (await caches.keys()).filter((name) =>
        name.startsWith("orpon-public-"),
      );
      const result: string[] = [];
      for (const name of names)
        for (const request of await (await caches.open(name)).keys())
          result.push(new URL(request.url).pathname);
      return result.sort();
    });
    expect(paths).toEqual([
      "/icons/orpon-192.png",
      "/icons/orpon-512.png",
      "/icons/orpon-maskable-512.png",
      "/offline.html",
    ]);
    await context.setOffline(true);
    await page.goto("/portal/messages");
    await expect(
      page.getByRole("heading", { name: "Reconnect to continue." }),
    ).toBeVisible();
    await expect(
      page.getByText("No requests, approvals or confirmations are queued.", {
        exact: false,
      }),
    ).toBeVisible();
    const privateCached = await page.evaluate(async () => {
      for (const name of await caches.keys())
        for (const request of await (await caches.open(name)).keys()) {
          if (/\/api\/|\/portal|tile\.openstreetmap/.test(request.url))
            return true;
        }
      return false;
    });
    expect(privateCached).toBe(false);
    await context.setOffline(false);
  });
});

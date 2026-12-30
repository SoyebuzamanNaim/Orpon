import { expect, test, type Page } from "@playwright/test";
import { individualSession, isolateApi, success } from "./support/isolated-api";

const taskId = "80000000-0000-4000-8000-000000000001";
const task = {
  id: taskId,
  allocationId: "90000000-0000-4000-8000-000000000001",
  method: "SELF_PICKUP",
  stage: "ASSIGNED",
  assignee: individualSession.userId,
  schedule: null,
  pickupPoint: {
    id: "60000000-0000-4000-8000-000000000001",
    name: "Synthetic scanner point",
    area: "Demo North",
    latitude: 23.81,
    longitude: 90.41,
  },
  eligibleActions: ["REDEEM_PICKUP_TOKEN"],
};

declare global {
  interface Window {
    __orponScannerQA: {
      cameraCalls: number;
      playCalls: number;
      trackStops: boolean[];
      codes: { rawValue: string }[];
      rejectFirstPlay?: (reason: Error) => void;
    };
  }
}

async function simulateCamera(
  page: Page,
  options: {
    supported?: boolean;
    pendingFirstPlay?: boolean;
    codes?: string[];
  } = {},
) {
  await page.addInitScript(
    ({ supported, pendingFirstPlay, codes }) => {
      const qa: Window["__orponScannerQA"] = {
        cameraCalls: 0,
        playCalls: 0,
        trackStops: [],
        codes: codes.map((rawValue) => ({ rawValue })),
      };
      window.__orponScannerQA = qa;
      // A canvas-generated stream exercises real srcObject handling and cleanup.
      // No physical camera or microphone is opened by these tests.
      Object.defineProperty(navigator, "mediaDevices", {
        configurable: true,
        value: {
          getUserMedia: async () => {
            qa.cameraCalls++;
            const canvas = document.createElement("canvas");
            canvas.width = 8;
            canvas.height = 8;
            canvas.getContext("2d")!.fillRect(0, 0, 8, 8);
            const stream = canvas.captureStream(1);
            const index = qa.trackStops.length;
            qa.trackStops.push(false);
            for (const track of stream.getTracks()) {
              const originalStop = track.stop.bind(track);
              track.stop = () => {
                qa.trackStops[index] = true;
                originalStop();
              };
            }
            return stream;
          },
        },
      });
      Object.defineProperty(window, "BarcodeDetector", {
        configurable: true,
        value: supported
          ? class {
              async detect() {
                return qa.codes;
              }
            }
          : undefined,
      });
      HTMLMediaElement.prototype.play = function () {
        qa.playCalls++;
        return pendingFirstPlay && qa.playCalls === 1
          ? new Promise<void>((_resolve, reject) => {
              qa.rejectFirstPlay = reject;
            })
          : Promise.resolve();
      };
    },
    {
      supported: options.supported ?? true,
      pendingFirstPlay: options.pendingFirstPlay ?? false,
      codes: options.codes ?? [],
    },
  );
}

async function openHandover(
  page: Page,
  onRedeem: () => void = () => undefined,
) {
  await isolateApi(page, {
    session: individualSession,
    handle: async (route, url) => {
      if (url.pathname === `/api/v1/tasks/${taskId}`) {
        await success(route, task);
        return true;
      }
      if (url.pathname.endsWith("/redeem-handover")) {
        onRedeem();
        return false;
      }
      return false;
    },
  });
  await page.goto(`/portal/handover/${taskId}`);
  await expect(
    page.getByRole("button", { name: "Scan a QR code", exact: true }),
  ).toBeVisible();
}

test.describe("isolated QR scanner camera lifecycle", () => {
  test("rejecting an old play request cannot stop a restarted camera", async ({
    page,
  }) => {
    await simulateCamera(page, { pendingFirstPlay: true });
    await openHandover(page);
    await page
      .getByRole("button", { name: "Scan a QR code", exact: true })
      .click();
    await page.waitForFunction(
      () =>
        window.__orponScannerQA.cameraCalls === 1 &&
        Boolean(window.__orponScannerQA.rejectFirstPlay),
    );
    await page
      .getByRole("button", { name: "Stop camera", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Scan a QR code", exact: true })
      .click();
    await page.waitForFunction(() => window.__orponScannerQA.playCalls === 2);
    await page.evaluate(async () => {
      window.__orponScannerQA.rejectFirstPlay?.(
        new Error("Synthetic old camera cancellation"),
      );
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(
      await page.evaluate(() => window.__orponScannerQA.trackStops),
    ).toEqual([true, false]);
    await expect(
      page.getByRole("button", { name: "Stop camera", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Camera access is unavailable.", { exact: false }),
    ).toHaveCount(0);
    await page
      .getByRole("button", { name: "Stop camera", exact: true })
      .click();
    expect(
      await page.evaluate(() => window.__orponScannerQA.trackStops),
    ).toEqual([true, true]);
  });

  test("scanning only fills an eight-digit PIN and never confirms handover", async ({
    page,
  }) => {
    let redeems = 0;
    await simulateCamera(page, {
      codes: ["https://invalid.example/unsafe", "00001234"],
    });
    await openHandover(page, () => redeems++);
    expect(await page.evaluate(() => window.__orponScannerQA.cameraCalls)).toBe(
      0,
    );
    await page
      .getByRole("button", { name: "Scan a QR code", exact: true })
      .click();
    await expect(
      page.getByLabel("Eight-digit PIN", { exact: true }),
    ).toHaveValue("00001234");
    await expect(
      page.getByText("PIN read. Check the handover stage", { exact: false }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => window.__orponScannerQA.trackStops),
    ).toEqual([true]);
    await expect(
      page.getByLabel("I have completed the current stage’s safety checks.", {
        exact: false,
      }),
    ).not.toBeChecked();
    expect(redeems).toBe(0);
  });

  test("unsupported scanning preserves manual entry without requesting camera access", async ({
    page,
  }) => {
    let redeems = 0;
    await simulateCamera(page, { supported: false });
    await openHandover(page, () => redeems++);
    await page
      .getByRole("button", { name: "Scan a QR code", exact: true })
      .click();
    await expect(
      page.getByText("QR scanning is unavailable in this browser.", {
        exact: false,
      }),
    ).toBeVisible();
    expect(await page.evaluate(() => window.__orponScannerQA.cameraCalls)).toBe(
      0,
    );
    await page.getByLabel("Eight-digit PIN", { exact: true }).fill("00001234");
    await expect(
      page.getByLabel("Eight-digit PIN", { exact: true }),
    ).toHaveValue("00001234");
    await expect(
      page.getByRole("button", { name: "Stop camera", exact: true }),
    ).toHaveCount(0);
    expect(redeems).toBe(0);
  });
});

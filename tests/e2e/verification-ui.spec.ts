import { expect, test } from "@playwright/test";
import {
  adminSession,
  failure,
  individualSession,
  isolateApi,
  pendingVerification,
  success,
  timestamp,
  verificationId,
} from "./support/isolated-api";

test.describe("P1 isolated verification and review browser interactions", () => {
  test("role applications exclude admin and render the persisted pending result", async ({
    page,
  }) => {
    let submitted = false;
    await isolateApi(page, {
      session: individualSession,
      handle: async (route, url) => {
        if (url.pathname !== "/api/v1/verification-requests") return false;
        if (route.request().method() === "POST") {
          expect(route.request().postDataJSON()).toEqual({
            target: { type: "ROLE", requestedRole: "VOLUNTEER" },
            details: "Synthetic availability and transport details.",
            evidenceIds: [],
          });
          submitted = true;
          await success(route, pendingVerification);
        } else
          await success(route, submitted ? [pendingVerification] : [], null);
        return true;
      },
    });
    await page.goto("/portal/verification");
    await expect(
      page.getByRole("heading", { name: "No verification requests yet" }),
    ).toBeVisible();
    await expect(
      page
        .getByLabel("Requested role")
        .getByRole("option", { name: "admin", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByLabel("Requested role").getByRole("option", { name: "individual", exact: true }),
    ).toHaveCount(0);
    await page.getByLabel("Requested role").selectOption("VOLUNTEER");
    await page
      .getByLabel("Review details")
      .fill("Synthetic availability and transport details.");
    await page
      .getByRole("button", { name: "Request verification", exact: true })
      .click();
    await expect(
      page.getByRole("status").filter({ hasText: "Request received" }),
    ).toContainText("pending");
    await expect(
      page.getByRole("heading", { name: "volunteer role", exact: true }),
    ).toBeVisible();
    expect(submitted).toBe(true);
  });

  test("an identical verification retry retains its idempotency key after an invalid success response", async ({
    page,
  }) => {
    const keys: Array<string | undefined> = [];
    let completed = false;
    await isolateApi(page, {
      session: individualSession,
      handle: async (route, url) => {
        if (url.pathname !== "/api/v1/verification-requests") return false;
        if (route.request().method() === "POST") {
          keys.push(route.request().headers()["idempotency-key"]);
          if (keys.length === 1) await success(route, { state: "PENDING" });
          else {
            completed = true;
            await success(route, pendingVerification);
          }
        } else
          await success(route, completed ? [pendingVerification] : [], null);
        return true;
      },
    });
    await page.goto("/portal/verification");
    await page.getByLabel("Requested role").selectOption("VOLUNTEER");
    await page.getByLabel("Review details").fill(pendingVerification.details);
    await page
      .getByRole("button", { name: "Request verification", exact: true })
      .click();
    await expect(
      page.getByRole("alert").filter({ hasText: "service response" }),
    ).toBeVisible();
    await expect(page.getByLabel("Review details")).toHaveValue(
      pendingVerification.details,
    );
    await page
      .getByRole("button", { name: "Request verification", exact: true })
      .click();
    await expect(
      page.getByRole("status").filter({ hasText: "Request received" }),
    ).toBeVisible();
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
  });

  test("admin can filter accounts by approved role and status", async ({ page }) => {
    let filters = "";
    await isolateApi(page, {
      session: adminSession,
      handle: async (route, url) => {
        if (url.pathname === "/api/v1/admin/users") {
          filters = url.searchParams.toString();
          await success(route, [], null);
          return true;
        }
        if (url.pathname === "/api/v1/admin/verifications") {
          await success(route, [], null);
          return true;
        }
        return false;
      },
    });
    await page.goto("/portal/admin");
    await page.getByLabel("Filter by role").selectOption("VOLUNTEER");
    await page.getByLabel("Filter by account status").selectOption("ACTIVE");
    await expect.poll(() => filters).toContain("role=VOLUNTEER");
    await expect.poll(() => filters).toContain("state=ACTIVE");
  });

  test("admin decision requires a reason and refreshes from server state", async ({
    page,
  }) => {
    let decision: unknown;
    let approved = false;
    let accountReads = 0;
    await isolateApi(page, {
      session: adminSession,
      handle: async (route, url) => {
        if (url.pathname === "/api/v1/admin/users") {
          accountReads++;
          await success(route, [], null);
          return true;
        }
        if (url.pathname === "/api/v1/admin/verifications") {
          const state = url.searchParams.get("state");
          const result = approved
            ? {
                ...pendingVerification,
                state: "APPROVED",
                reason: "Synthetic independent review.",
                reviewedBy: adminSession.userId,
                reviewedAt: timestamp,
              }
            : pendingVerification;
          await success(route, result.state === state ? [result] : [], null);
          return true;
        }
        if (
          url.pathname ===
          `/api/v1/admin/verifications/${verificationId}/decision`
        ) {
          decision = route.request().postDataJSON();
          approved = true;
          await success(route, {
            ...pendingVerification,
            state: "APPROVED",
            reason: "Synthetic independent review.",
            reviewedBy: adminSession.userId,
            reviewedAt: timestamp,
          });
          return true;
        }
        return false;
      },
    });
    await page.goto("/portal/admin");
    await expect(
      page.getByRole("heading", { name: "volunteer role" }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Approve request", exact: true })
      .click();
    expect(decision).toBeUndefined();
    await page
      .getByLabel("Decision reason")
      .fill("Synthetic independent review.");
    await page
      .getByRole("button", { name: "Approve request", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "No requests in this queue" }),
    ).toBeVisible();
    await expect.poll(() => accountReads).toBeGreaterThan(1);
    expect(decision).toEqual({
      action: "APPROVE",
      reason: "Synthetic independent review.",
    });
    await page.getByLabel("Verification status").selectOption("APPROVED");
    await expect(
      page.getByText("Previous review — Synthetic independent review."),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Suspend verification" }),
    ).toBeVisible();
  });

  test("a stale review conflict is shown and current state is refetched", async ({
    page,
  }) => {
    let conflicted = false;
    let queueReads = 0;
    await isolateApi(page, {
      session: { ...adminSession, capabilities: ["VERIFICATION_REVIEW"] },
      handle: async (route, url) => {
        if (url.pathname === "/api/v1/admin/verifications") {
          queueReads += 1;
          await success(route, [pendingVerification], null);
          return true;
        }
        if (
          url.pathname ===
          `/api/v1/admin/verifications/${verificationId}/decision`
        ) {
          conflicted = true;
          await failure(
            route,
            409,
            "CONFLICT",
            "This application changed. Review its current details.",
          );
          return true;
        }
        return false;
      },
    });
    await page.goto("/portal/admin");
    await page
      .getByLabel("Decision reason")
      .fill("Synthetic stale decision attempt.");
    await page
      .getByRole("button", { name: "Reject request", exact: true })
      .click();
    await expect(
      page.getByRole("alert").filter({ hasText: "This application changed." }),
    ).toBeVisible();
    expect(conflicted).toBe(true);
    expect(queueReads).toBeGreaterThanOrEqual(2);
  });
});

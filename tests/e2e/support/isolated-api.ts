import type { Page, Route } from "@playwright/test";
import type {
  SessionDTO,
  PublicOrganizationDTO,
  VerificationDTO,
} from "../../../src/contracts";

export const requestId = "10000000-0000-4000-8000-000000000001";
export const organizationId = "20000000-0000-4000-8000-000000000001";
export const verificationId = "30000000-0000-4000-8000-000000000001";
export const timestamp = "2026-12-30T20:00:00.000Z";

export const individualSession: SessionDTO = {
  userId: "40000000-0000-4000-8000-000000000001",
  displayName: "Synthetic neighbor",
  roles: ["INDIVIDUAL"],
  memberships: [],
  capabilities: ["PROFILE_UPDATE", "ORGANIZATION_CREATE", "VERIFICATION_APPLY"],
  demoMode: true,
};

export const adminSession: SessionDTO = {
  ...individualSession,
  userId: "40000000-0000-4000-8000-000000000002",
  displayName: "Synthetic reviewer",
  roles: ["INDIVIDUAL", "ADMIN"],
  capabilities: [
    ...individualSession.capabilities,
    "VERIFICATION_REVIEW",
    "USER_MODERATE",
  ],
};

export const publicOrganization: PublicOrganizationDTO = {
  id: organizationId,
  name: "Synthetic neighborhood pantry",
  type: "NGO",
  description: "A fictional community organization for browser tests.",
  area: "Demo South",
  capabilities: ["PACKAGING"],
  verificationState: "APPROVED",
};

export const pendingVerification: VerificationDTO = {
  id: verificationId,
  requesterUserId: individualSession.userId,
  target: { type: "ROLE", requestedRole: "VOLUNTEER" },
  details: "Synthetic availability and transport details.",
  evidenceIds: [],
  state: "PENDING",
  reason: null,
  reviewedBy: null,
  reviewedAt: null,
  createdAt: timestamp,
  updatedAt: timestamp,
};

export async function success(
  route: Route,
  data: unknown,
  nextCursor?: string | null,
) {
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      data,
      meta: { requestId, ...(nextCursor !== undefined && { nextCursor }) },
    }),
  });
}

export async function failure(
  route: Route,
  status: number,
  code: string,
  message: string,
) {
  await route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify({ error: { code, message, requestId } }),
  });
}

// These response overrides exist only inside Playwright. They establish isolated
// UI behavior and never establish real API, database or integration readiness.
export async function isolateApi(
  page: Page,
  options: {
    session?: SessionDTO | null;
    handle?: (route: Route, url: URL) => Promise<boolean>;
  } = {},
) {
  await page.route("**/api/v1/**", async (route) => {
    const url = new URL(route.request().url());
    if (options.handle && (await options.handle(route, url))) return;
    if (url.pathname === "/api/v1/me") {
      if (options.session) await success(route, options.session);
      else await failure(route, 401, "UNAUTHENTICATED", "Sign in to continue.");
      return;
    }
    await failure(
      route,
      503,
      "BACKEND_UNAVAILABLE",
      "This isolated browser test has no response for this operation.",
    );
  });
}

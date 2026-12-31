import { expect, test } from "@playwright/test";
import { foundationEndpoints } from "../../src/contracts/foundation";
import { rescueEndpoints } from "../../src/contracts/rescue";
import { partnershipEndpoints } from "../../src/contracts/partnerships";
import { coordinationEndpoints } from "../../src/contracts/coordination";
import { completionEndpoints } from "../../src/contracts/completion";

// These reads deliberately use the configured service with no response overrides.
// An isolated UI suite cannot establish that a deployment has its database RPCs.
const publicReads = [
  [
    "/api/v1/organizations?limit=1",
    foundationEndpoints.listOrganizations.output,
  ],
  ["/api/v1/donations?limit=1", rescueEndpoints.listDonations.output],
  ["/api/v1/needs?limit=1", rescueEndpoints.listNeeds.output],
  ["/api/v1/campaigns?limit=1", partnershipEndpoints.listCampaigns.output],
  ["/api/v1/impact", partnershipEndpoints.impact.output],
  [
    "/api/v1/pickup-points?limit=1",
    coordinationEndpoints.listPickupPoints.output,
  ],
  ["/api/v1/allocation-policy", completionEndpoints.allocationPolicy.output],
] as const;

for (const [path, schema] of publicReads) {
  test(`connected public service returns the real contract: ${path}`, async ({
    request,
  }) => {
    const response = await request.get(path);
    expect(
      response.status(),
      `${path} must reach the configured backend. Check its migrations and connection when this fails.`,
    ).toBe(200);
    const parsed = schema.safeParse(await response.json());
    expect(
      parsed.success,
      `The connected ${path} response must match its executable contract.`,
    ).toBe(true);
    expect(response.headers()["cache-control"]).toContain("no-store");
  });
}

test("connected private reads require a session", async ({ request }) => {
  for (const path of [
    "/me",
    "/me/profile",
    "/me/donations",
    "/me/needs",
    "/claims",
    "/tasks",
    "/partnerships",
    "/notifications",
    "/conversations",
    "/availability",
    "/recurrences",
    "/sponsor-offers",
    "/listing-templates",
    "/admin/users",
  ]) {
    const response = await request.get(`/api/v1${path}`);
    expect(response.status(), path).toBe(401);
    expect((await response.json()).error.code, path).toBe("UNAUTHENTICATED");
    expect(response.headers()["cache-control"], path).toContain("no-store");
  }
});

test("configured application origin accepts validation and rejects foreign origins", async ({
  request,
  baseURL,
}) => {
  expect(
    baseURL,
    "Set PLAYWRIGHT_BASE_URL to the exact application origin.",
  ).toBeTruthy();
  const accepted = await request.post("/api/v1/auth/login", {
    headers: { origin: new URL(baseURL!).origin },
    data: {},
  });
  // The empty body is rejected before auth or database writes. A 403 here means
  // APP_URL does not match this application's actual scheme, host and port.
  expect(
    accepted.status(),
    "APP_URL must match the application origin; otherwise every form submission can fail.",
  ).toBe(400);
  expect((await accepted.json()).error.code).toBe("VALIDATION_ERROR");
  const rejected = await request.post("/api/v1/auth/login", {
    headers: { origin: "https://foreign-origin.invalid" },
    data: {},
  });
  expect(rejected.status()).toBe(403);
  expect((await rejected.json()).error.code).toBe("FORBIDDEN");
});

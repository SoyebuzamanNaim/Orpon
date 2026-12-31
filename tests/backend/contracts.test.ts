import { describe, expect, it } from "vitest";
import {
  AdminUserActionInputSchema, CreateOrganizationInputSchema, CreateVerificationInputSchema,
  ERROR_HTTP_STATUS, ErrorEnvelopeSchema, LoginInputSchema, PaginationQuerySchema,
  PublicOrganizationSchema, RegisterInputSchema, SessionSchema, TimestampSchema,
  UpdateOrganizationInputSchema, UpdateProfileInputSchema, VerificationDecisionInputSchema,
  foundationEndpoints, pageSchema,
} from "@/contracts";
import { PublicDocsSchema, publicDocs } from "@/content/public-docs";

const userId = "6a0b62e9-b02e-4e45-b77a-3b810e87836e";
const session = {
  userId, displayName: "Synthetic Member", roles: ["INDIVIDUAL"], memberships: [],
  capabilities: ["PROFILE_UPDATE"], demoMode: true,
};
const organization = {
  id: userId, name: "Synthetic Community", type: "NGO", description: "Fictional demo organization",
  area: "Demo North", capabilities: ["PACKAGING"], verificationState: "APPROVED",
};

describe("P1 input boundaries", () => {
  const registration = { displayName: "নাইম", email: "member@example.test", password: "synthetic-password" };
  it("supports Unicode names and preserves password whitespace", () => {
    expect(RegisterInputSchema.parse(registration).displayName).toBe("নাইম");
    expect(LoginInputSchema.parse({ email: registration.email, password: " password " }).password).toBe(" password ");
  });
  it.each(["roles", "userId", "capabilities", "state"])("rejects injected registration field %s", (key) => {
    expect(RegisterInputSchema.safeParse({ ...registration, [key]: "ADMIN" }).success).toBe(false);
  });
  it("rejects weak registration and oversized payload fields", () => {
    expect(RegisterInputSchema.safeParse({ ...registration, password: "short" }).success).toBe(false);
    expect(RegisterInputSchema.safeParse({ ...registration, displayName: "x".repeat(101) }).success).toBe(false);
    expect(RegisterInputSchema.safeParse({ ...registration, email: "invalid" }).success).toBe(false);
  });
  it("allows bounded, coarse profile fields but rejects privilege and location injection", () => {
    expect(UpdateProfileInputSchema.safeParse({ area: "Demo North" }).success).toBe(true);
    for (const input of [{}, { roles: ["ADMIN"] }, { latitude: 23, longitude: 90 }, { displayName: " " }]) {
      expect(UpdateProfileInputSchema.safeParse(input).success).toBe(false);
    }
  });
  it("does not let organization creation grant verification or membership", () => {
    const input = { name: "Synthetic NGO", type: "NGO", description: "Demo only", capabilities: [], area: "Demo North" };
    expect(CreateOrganizationInputSchema.safeParse(input).success).toBe(true);
    expect(CreateOrganizationInputSchema.safeParse({ ...input, verificationState: "APPROVED" }).success).toBe(false);
    expect(CreateOrganizationInputSchema.safeParse({ ...input, ownerId: userId }).success).toBe(false);
    expect(UpdateOrganizationInputSchema.safeParse({}).success).toBe(false);
  });
  it("accepts role applications but excludes privileged authority and arbitrary document URLs", () => {
    const input = { target: { type: "ROLE", requestedRole: "VOLUNTEER" }, details: "Synthetic application" };
    expect(CreateVerificationInputSchema.parse(input).evidenceIds).toEqual([]);
    for (const requestedRole of ["ADMIN", "FOOD_REVIEWER"]) {
      expect(CreateVerificationInputSchema.safeParse({ ...input, target: { type: "ROLE", requestedRole } }).success).toBe(false);
    }
    expect(CreateVerificationInputSchema.safeParse({ ...input, evidenceIds: ["https://private.example.test/id"] }).success).toBe(false);
  });
  it("requires a documented reason for every administrative decision", () => {
    expect(VerificationDecisionInputSchema.safeParse({ action: "APPROVE", reason: "Synthetic review" }).success).toBe(true);
    expect(VerificationDecisionInputSchema.safeParse({ action: "APPROVE", reason: " " }).success).toBe(false);
    expect(AdminUserActionInputSchema.safeParse({ action: "REINSTATE" }).success).toBe(false);
    expect(AdminUserActionInputSchema.safeParse({ action: "DELETE", reason: "Demo" }).success).toBe(false);
  });
  it.each(["0", "101", "1.5", "NaN", ""])("rejects invalid page limit %j", (limit) => {
    expect(PaginationQuerySchema.safeParse({ limit }).success).toBe(false);
  });
  it("bounds pagination and requires UTC timestamps", () => {
    expect(PaginationQuerySchema.parse({ limit: "25" }).limit).toBe(25);
    expect(PaginationQuerySchema.parse({}).limit).toBe(20);
    expect(TimestampSchema.safeParse("2026-12-31T01:00:00+06:00").success).toBe(false);
    expect(TimestampSchema.safeParse("2026-12-30T19:00:00Z").success).toBe(true);
  });
});

describe("wire responses and public projections", () => {
  it("validates the session while rejecting unknown permissions", () => {
    expect(SessionSchema.safeParse(session).success).toBe(true);
    expect(SessionSchema.safeParse({ ...session, capabilities: ["BYPASS_SAFETY"] }).success).toBe(false);
  });
  it.each(["email", "exactAddress", "evidenceIds", "memberships"])("rejects private field %s in public organization output", (key) => {
    expect(PublicOrganizationSchema.safeParse({ ...organization, [key]: "private" }).success).toBe(false);
  });
  it("requires explicit pagination termination and safe error shape", () => {
    expect(pageSchema(PublicOrganizationSchema).safeParse({ data: [organization], meta: { nextCursor: null } }).success).toBe(true);
    expect(pageSchema(PublicOrganizationSchema).safeParse({ data: [organization] }).success).toBe(false);
    expect(ErrorEnvelopeSchema.safeParse({ error: { code: "FORBIDDEN", message: "Access denied", requestId: userId } }).success).toBe(true);
    expect(ErrorEnvelopeSchema.safeParse({ error: { code: "FORBIDDEN", message: "Access denied", requestId: userId, stack: "private" } }).success).toBe(false);
    expect(ERROR_HTTP_STATUS.CONFLICT).toBe(409);
    expect(ERROR_HTTP_STATUS.BACKEND_UNAVAILABLE).toBe(503);
  });
  it("covers all 15 documented P1 operations with wire schemas", () => {
    expect(Object.keys(foundationEndpoints)).toHaveLength(15);
    expect(new Set(Object.values(foundationEndpoints).map((endpoint) => `${endpoint.method} ${endpoint.path}`)).size).toBe(15);
    expect(foundationEndpoints.register.output.safeParse({ data: { state: "VERIFICATION_REQUIRED" } }).success).toBe(true);
    expect(foundationEndpoints.login.output.safeParse({ data: session }).success).toBe(true);
    expect(foundationEndpoints.logout.output.safeParse({ data: { sessionCleared: false } }).success).toBe(false);
  });
  it("keeps docs honest about unpublished credentials and pending hosted verification", () => {
    expect(PublicDocsSchema.safeParse(publicDocs).success).toBe(true);
    expect(publicDocs.demoAccounts).toEqual([]);
    expect(publicDocs.limitations.join(" ")).toContain("pending verification");
  });
});

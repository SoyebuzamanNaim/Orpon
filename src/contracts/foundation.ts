import { z } from "zod";
import {
  API_BASE, AccountStateSchema, AreaSchema, CapabilitySchema, DisplayNameSchema, IdSchema,
  OrganizationTypeSchema, PaginationQuerySchema, RoleSchema, TimestampSchema,
  VerificationStateSchema, pageSchema, successSchema,
} from "./common";

const DescriptionSchema = z.string().trim().max(2000);
const ReasonSchema = z.string().trim().min(3).max(1000);
const OrganizationCapabilitiesSchema = z.array(z.string().trim().min(1).max(80)).max(20);
const EmailSchema = z.email().max(254);

export const MembershipSchema = z.strictObject({
  organizationId: IdSchema,
  role: z.enum(["OWNER", "STAFF"]),
  state: z.enum(["PENDING", "ACTIVE", "REVOKED"]),
});
export const SessionSchema = z.strictObject({
  userId: IdSchema,
  displayName: DisplayNameSchema,
  roles: z.array(RoleSchema),
  memberships: z.array(MembershipSchema),
  capabilities: z.array(CapabilitySchema),
  demoMode: z.boolean(),
});
export const ProfileSchema = z.strictObject({
  userId: IdSchema,
  displayName: DisplayNameSchema,
  area: AreaSchema.nullable(),
  locale: z.literal("en"),
  state: AccountStateSchema,
  createdAt: TimestampSchema,
  updatedAt: TimestampSchema,
});
export const RegisterInputSchema = z.strictObject({
  displayName: DisplayNameSchema,
  email: EmailSchema,
  password: z.string().min(12).max(128),
});
export const LoginInputSchema = z.strictObject({ email: EmailSchema, password: z.string().min(1).max(128) });
export const RegisterResultSchema = z.discriminatedUnion("state", [
  z.strictObject({ state: z.literal("AUTHENTICATED"), session: SessionSchema }),
  z.strictObject({ state: z.literal("VERIFICATION_REQUIRED") }),
]);
export const LogoutInputSchema = z.strictObject({});
export const LogoutResultSchema = z.strictObject({ sessionCleared: z.literal(true) });
export const UpdateProfileInputSchema = z.strictObject({
  displayName: DisplayNameSchema.optional(),
  area: AreaSchema.optional(),
}).refine((data) => Object.keys(data).length > 0, { message: "Provide a profile field to update" });

export const PublicOrganizationSchema = z.strictObject({
  id: IdSchema,
  name: z.string().trim().min(2).max(160),
  type: OrganizationTypeSchema,
  description: DescriptionSchema,
  area: AreaSchema,
  capabilities: OrganizationCapabilitiesSchema,
  verificationState: VerificationStateSchema,
});
export const PrivateOrganizationSchema = PublicOrganizationSchema.extend({
  memberships: z.array(MembershipSchema.extend({ userId: IdSchema })),
  createdAt: TimestampSchema,
  updatedAt: TimestampSchema,
});
export const CreateOrganizationInputSchema = z.strictObject({
  name: z.string().trim().min(2).max(160),
  type: OrganizationTypeSchema,
  description: DescriptionSchema,
  capabilities: OrganizationCapabilitiesSchema,
  area: AreaSchema,
});
export const UpdateOrganizationInputSchema = CreateOrganizationInputSchema.omit({ type: true })
  .partial().refine((data) => Object.keys(data).length > 0, { message: "Provide an organization field to update" });
export const OrganizationDirectoryQuerySchema = PaginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  type: OrganizationTypeSchema.optional(),
  area: AreaSchema.optional(),
  capability: z.string().trim().min(1).max(80).optional(),
});

// Privileged administrator/reviewer authority is never available via an application.
export const RequestedRoleSchema = RoleSchema.exclude(["ADMIN"]);
export const DonorClassSchema = z.enum([
  "HOUSEHOLD_PACKAGED", "HOUSEHOLD_PRODUCE", "HOUSEHOLD_PREPARED", "BUSINESS_SURPLUS",
]);
export const VerificationTargetSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("ROLE"), requestedRole: RequestedRoleSchema }),
  z.strictObject({ type: z.literal("ORGANIZATION"), organizationId: IdSchema }),
  z.strictObject({ type: z.literal("FOOD_DONOR"), donorClass: DonorClassSchema, organizationId: IdSchema.optional() }),
]);
export const CreateVerificationInputSchema = z.strictObject({
  target: VerificationTargetSchema,
  details: z.string().trim().min(3).max(2000),
  evidenceIds: z.array(IdSchema).max(3).default([]),
});
export const VerificationSchema = z.strictObject({
  id: IdSchema,
  requesterUserId: IdSchema,
  target: VerificationTargetSchema,
  details: z.string().max(2000),
  evidenceIds: z.array(IdSchema).max(3),
  state: VerificationStateSchema,
  reason: ReasonSchema.nullable(),
  reviewedBy: IdSchema.nullable(),
  reviewedAt: TimestampSchema.nullable(),
  createdAt: TimestampSchema,
  updatedAt: TimestampSchema,
});
export const VerificationQuerySchema = PaginationQuerySchema.extend({ state: VerificationStateSchema.optional() });
export const VerificationDecisionInputSchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("APPROVE"), reason: ReasonSchema }),
  z.strictObject({ action: z.literal("REJECT"), reason: ReasonSchema }),
  z.strictObject({ action: z.literal("SUSPEND"), reason: ReasonSchema }),
]);
export const AdminUserSchema = z.strictObject({
  userId: IdSchema,
  displayName: DisplayNameSchema,
  state: AccountStateSchema,
  roles: z.array(RoleSchema),
  createdAt: TimestampSchema,
  updatedAt: TimestampSchema,
});
export const AdminUserQuerySchema = PaginationQuerySchema.extend({
  state: AccountStateSchema.optional(), role: RoleSchema.optional(),
});
export const AdminUserActionInputSchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("SUSPEND"), reason: ReasonSchema }),
  z.strictObject({ action: z.literal("REINSTATE"), reason: ReasonSchema }),
]);

// Schemas describe wire envelopes; they do not implement or authorize an endpoint.
export const foundationEndpoints = {
  register: { method: "POST", path: `${API_BASE}/auth/register`, input: RegisterInputSchema, output: successSchema(RegisterResultSchema) },
  login: { method: "POST", path: `${API_BASE}/auth/login`, input: LoginInputSchema, output: successSchema(SessionSchema) },
  logout: { method: "POST", path: `${API_BASE}/auth/logout`, input: LogoutInputSchema, output: successSchema(LogoutResultSchema) },
  me: { method: "GET", path: `${API_BASE}/me`, output: successSchema(SessionSchema) },
  updateProfile: { method: "PATCH", path: `${API_BASE}/me/profile`, input: UpdateProfileInputSchema, output: successSchema(ProfileSchema) },
  createVerification: { method: "POST", path: `${API_BASE}/verification-requests`, input: CreateVerificationInputSchema, output: successSchema(VerificationSchema) },
  listVerifications: { method: "GET", path: `${API_BASE}/verification-requests`, query: VerificationQuerySchema, output: pageSchema(VerificationSchema) },
  createOrganization: { method: "POST", path: `${API_BASE}/organizations`, input: CreateOrganizationInputSchema, output: successSchema(PrivateOrganizationSchema) },
  listOrganizations: { method: "GET", path: `${API_BASE}/organizations`, query: OrganizationDirectoryQuerySchema, output: pageSchema(PublicOrganizationSchema) },
  getOrganization: { method: "GET", path: `${API_BASE}/organizations/{id}`, output: successSchema(PublicOrganizationSchema) },
  updateOrganization: { method: "PATCH", path: `${API_BASE}/organizations/{id}`, input: UpdateOrganizationInputSchema, output: successSchema(PrivateOrganizationSchema) },
  reviewQueue: { method: "GET", path: `${API_BASE}/admin/verifications`, query: VerificationQuerySchema, output: pageSchema(VerificationSchema) },
  decideVerification: { method: "POST", path: `${API_BASE}/admin/verifications/{id}/decision`, input: VerificationDecisionInputSchema, output: successSchema(VerificationSchema) },
  listUsers: { method: "GET", path: `${API_BASE}/admin/users`, query: AdminUserQuerySchema, output: pageSchema(AdminUserSchema) },
  actOnUser: { method: "POST", path: `${API_BASE}/admin/users/{id}/actions`, input: AdminUserActionInputSchema, output: successSchema(AdminUserSchema) },
} as const;

export type SessionDTO = z.infer<typeof SessionSchema>;
export type ProfileDTO = z.infer<typeof ProfileSchema>;
export type PublicOrganizationDTO = z.infer<typeof PublicOrganizationSchema>;
export type PrivateOrganizationDTO = z.infer<typeof PrivateOrganizationSchema>;
export type VerificationDTO = z.infer<typeof VerificationSchema>;
export type RegisterInput = z.infer<typeof RegisterInputSchema>;
export type LoginInput = z.infer<typeof LoginInputSchema>;
export type UpdateProfileInput = z.infer<typeof UpdateProfileInputSchema>;
export type CreateOrganizationInput = z.infer<typeof CreateOrganizationInputSchema>;
export type UpdateOrganizationInput = z.infer<typeof UpdateOrganizationInputSchema>;
export type CreateVerificationInput = z.input<typeof CreateVerificationInputSchema>;
export type VerificationDecisionInput = z.infer<typeof VerificationDecisionInputSchema>;
export type AdminUserDTO = z.infer<typeof AdminUserSchema>;
export type AdminUserActionInput = z.infer<typeof AdminUserActionInputSchema>;

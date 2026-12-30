import { z } from "zod";

export const CONTRACT_REVISION = "1.0.0-p1" as const;
export const API_BASE = "/api/v1" as const;
export const IdSchema = z.uuid();
export const TimestampSchema = z.iso.datetime({ offset: false });
export const AreaSchema = z.string().trim().min(2).max(120);
export const DisplayNameSchema = z.string().trim().min(1).max(100);
export const RoleSchema = z.enum([
  "INDIVIDUAL", "FOOD_BUSINESS", "NGO", "COMMUNITY", "VOLUNTEER", "SPONSOR", "ADMIN",
]);
export const OrganizationTypeSchema = z.enum(["BUSINESS", "NGO", "COMMUNITY", "SPONSOR"]);
export const VerificationStateSchema = z.enum(["PENDING", "APPROVED", "REJECTED", "SUSPENDED"]);
export const AccountStateSchema = z.enum(["ACTIVE", "SUSPENDED"]);
export const CapabilitySchema = z.enum([
  "PROFILE_UPDATE", "ORGANIZATION_CREATE", "ORGANIZATION_UPDATE", "VERIFICATION_APPLY",
  "VERIFICATION_REVIEW", "USER_MODERATE", "FOOD_REVIEW",
]);
export const ErrorCodeSchema = z.enum([
  "VALIDATION_ERROR", "UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "CONFLICT",
  "EXPIRED", "INELIGIBLE", "RATE_LIMITED", "BACKEND_UNAVAILABLE",
]);
export const ERROR_HTTP_STATUS = {
  VALIDATION_ERROR: 400, UNAUTHENTICATED: 401, FORBIDDEN: 403, NOT_FOUND: 404,
  CONFLICT: 409, EXPIRED: 410, INELIGIBLE: 422, RATE_LIMITED: 429, BACKEND_UNAVAILABLE: 503,
} as const satisfies Record<z.infer<typeof ErrorCodeSchema>, number>;

export const ErrorEnvelopeSchema = z.strictObject({
  error: z.strictObject({
    code: ErrorCodeSchema,
    message: z.string().min(1).max(500),
    fieldErrors: z.record(z.string(), z.array(z.string())).optional(),
    requestId: IdSchema,
  }),
});

export const PaginationQuerySchema = z.strictObject({
  cursor: z.string().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export function successSchema<T extends z.ZodType>(data: T) {
  return z.strictObject({
    data,
    meta: z.strictObject({ requestId: IdSchema, nextCursor: z.string().nullable().optional() }).optional(),
  });
}

export function pageSchema<T extends z.ZodType>(item: T) {
  return z.strictObject({
    data: z.array(item),
    meta: z.strictObject({ requestId: IdSchema.optional(), nextCursor: z.string().nullable() }),
  });
}

export type Role = z.infer<typeof RoleSchema>;
export type ApiError = z.infer<typeof ErrorEnvelopeSchema>;

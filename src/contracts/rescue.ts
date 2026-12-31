import { z } from "zod";
import { API_BASE, AreaSchema, IdSchema, PaginationQuerySchema, TimestampSchema, pageSchema, successSchema } from "./common";
import { DonorClassSchema } from "./foundation";

export const RESCUE_CONTRACT_REVISION = "1.1.0-completion" as const;
export const QuantitySchema = z.number().positive().max(1_000_000).multipleOf(0.001);
export const UnitSchema = z.enum(["KG", "L", "UNIT", "PACK", "PORTION"]);
export const CategorySchema = z.enum(["PACKAGED_FOOD", "PRODUCE", "PREPARED_FOOD", "CLOTHING", "BOOKS", "FURNITURE", "HOUSEHOLD", "WORKING_ELECTRONICS"]);
export const PinSchema = z.strictObject({ latitude: z.number().min(-90).max(90).multipleOf(0.01), longitude: z.number().min(-180).max(180).multipleOf(0.01) });
const Reason = z.string().trim().min(3).max(1000);
const Window = z.strictObject({ start: TimestampSchema, end: TimestampSchema });
const Food = z.strictObject({
  source: DonorClassSchema, ingredients: z.string().trim().min(1).max(2000), allergens: z.string().trim().min(1).max(1000),
  preparedAt: TimestampSchema, bestBefore: TimestampSchema, storage: z.enum(["AMBIENT", "CHILLED", "HOT"]),
  storageHistory: z.string().trim().min(3).max(2000), historyKnown: z.literal(true), sealed: z.literal(true), contaminationFree: z.literal(true),
  temperatureCelsius: z.number().min(-30).max(100),
});
export const CreateDonationInputSchema = z.strictObject({
  kind: z.enum(["FOOD", "ITEM"]), organizationId: IdSchema.optional(), title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(3).max(3000), category: CategorySchema, unit: UnitSchema, quantity: QuantitySchema,
  area: AreaSchema, publicPin: PinSchema, pickupPointId: IdSchema, pickupWindow: Window, food: Food.optional(),
  condition: z.enum(["NEW", "GOOD", "FAIR"]).optional(),
}).superRefine((v, ctx) => {
  if (v.kind === "FOOD" ? !v.food || v.condition !== undefined || !["PACKAGED_FOOD", "PRODUCE", "PREPARED_FOOD"].includes(v.category) : !!v.food || !v.condition || ["PACKAGED_FOOD", "PRODUCE", "PREPARED_FOOD"].includes(v.category)) {
    ctx.addIssue({ code: "custom", message: "Supply matching food or item fields." });
  }
  if (!["KG", "L"].includes(v.unit) && !Number.isInteger(v.quantity)) ctx.addIssue({ code: "custom", path: ["quantity"], message: "Counted units require a whole number." });
  if (Date.parse(v.pickupWindow.end) <= Date.parse(v.pickupWindow.start)) ctx.addIssue({ code: "custom", path: ["pickupWindow"], message: "End must follow start." });
});
// Edits replace the complete draft, so stale review/safety fields cannot survive.
export const UpdateDonationInputSchema = CreateDonationInputSchema;
export const DonationActionInputSchema = z.strictObject({ action: z.enum(["SUBMIT", "PUBLISH", "CANCEL", "REJECT"]), reason: Reason });
export const DeleteDonationInputSchema = z.strictObject({ reason: Reason });
export const DeleteDonationSchema = z.strictObject({ deleted: z.literal(true), id: IdSchema });
export const FoodReviewInputSchema = z.strictObject({ decision: z.enum(["APPROVE", "REJECT"]), reason: Reason });
export const DonationPhotoSchema = z.strictObject({ id: IdSchema, width: z.number().int().min(1).max(1200), height: z.number().int().min(1).max(1200), byteLength: z.number().int().positive().max(800_000), contentType: z.literal("image/webp"), state: z.enum(["PENDING", "READY", "DELETING"]).default("READY"), canDelete: z.boolean().default(false) });
export const DonationSchema = z.strictObject({
  photos: z.array(DonationPhotoSchema).max(3).default([]),
  id: IdSchema, kind: z.enum(["FOOD", "ITEM"]), title: z.string(), description: z.string(), category: CategorySchema,
  unit: UnitSchema, offeredQuantity: z.number(), availableQuantity: z.number(), reservedQuantity: z.number(),
  inCustodyQuantity: z.number(), deliveredQuantity: z.number(), quarantinedQuantity: z.number(), withdrawnQuantity: z.number(),
  status: z.enum(["DRAFT", "PENDING_REVIEW", "PUBLISHED", "CANCELLED", "REJECTED", "EXPIRED", "QUARANTINED", "RECALLED"]),
  area: AreaSchema, publicPin: PinSchema, pickupWindow: Window, cutoff: TimestampSchema, batchId: IdSchema.nullable(),
  editDetails: z.strictObject({ organizationId: IdSchema.nullable(), pickupPointId: IdSchema }).optional(),
  food: Food.nullable(), condition: z.string().nullable(), synthetic: z.literal(true), eligibleActions: z.array(z.string()), reasons: z.array(z.string()),
});
export const ResourceQuerySchema = PaginationQuerySchema.extend({
  kind: z.enum(["FOOD", "ITEM"]).optional(), category: CategorySchema.optional(), area: AreaSchema.optional(),
  search: z.string().trim().max(120).optional(), minLatitude: z.coerce.number().min(-90).max(90).optional(),
  maxLatitude: z.coerce.number().min(-90).max(90).optional(), minLongitude: z.coerce.number().min(-180).max(180).optional(),
  maxLongitude: z.coerce.number().min(-180).max(180).optional(),
});
export const CreateNeedInputSchema = z.strictObject({
  organizationId: IdSchema.optional(), kind: z.enum(["FOOD", "ITEM"]), category: CategorySchema, unit: UnitSchema,
  quantity: QuantitySchema, urgency: z.enum(["NORMAL", "URGENT"]), deadline: TimestampSchema, area: AreaSchema, publicPin: PinSchema,
  assisted: z.boolean().default(false), authorityConfirmed: z.boolean().default(false),
}).superRefine((v, ctx) => {
  if ((v.kind === "FOOD") !== ["PACKAGED_FOOD", "PRODUCE", "PREPARED_FOOD"].includes(v.category)) ctx.addIssue({ code: "custom", message: "Category must match resource kind." });
  if (!["KG", "L"].includes(v.unit) && !Number.isInteger(v.quantity)) ctx.addIssue({ code: "custom", message: "Counted units require a whole number." });
  if (v.assisted && (!v.organizationId || !v.authorityConfirmed)) ctx.addIssue({ code: "custom", message: "Assisted needs require organization authority and consent." });
});
export const NeedSchema = z.strictObject({ id: IdSchema, kind: z.enum(["FOOD", "ITEM"]), category: CategorySchema, unit: UnitSchema,
  targetQuantity: z.number(), fulfilledQuantity: z.number(), committedQuantity: z.number(), urgency: z.enum(["NORMAL", "URGENT"]),
  editDetails: z.strictObject({ organizationId: IdSchema.nullable(), assisted: z.boolean(), authorityConfirmed: z.boolean() }).optional(),
  deadline: TimestampSchema, area: AreaSchema, publicPin: PinSchema, status: z.enum(["OPEN", "CLOSED", "CANCELLED", "FULFILLED", "EXPIRED"]), synthetic: z.literal(true) });
export const NeedActionInputSchema = z.strictObject({ action: z.enum(["CLOSE", "CANCEL"]), reason: Reason });
export const CapacityInputSchema = z.strictObject({ category: CategorySchema, unit: UnitSchema, quantity: QuantitySchema, window: Window });
export const CapacitySchema = CapacityInputSchema.extend({ organizationId: IdSchema });
export const CreateClaimInputSchema = z.strictObject({ listingId: IdSchema, quantity: QuantitySchema, organizationId: IdSchema.optional(), needId: IdSchema.optional(), method: z.enum(["SELF_PICKUP", "VOLUNTEER"]) });
export const ClaimActionInputSchema = z.strictObject({ action: z.enum(["APPROVE", "REJECT", "WITHDRAW", "CANCEL"]), quantity: QuantitySchema.optional(), reason: Reason });
export const ClaimSchema = z.strictObject({ id: IdSchema, listingId: IdSchema, requesterUserId: IdSchema, organizationId: IdSchema.nullable(), needId: IdSchema.nullable(),
  recommendation: z.strictObject({ reasons: z.array(z.string()), recentConfirmed: z.number().int().nonnegative() }).optional(),
  requestedQuantity: z.number(), allocatedQuantity: z.number(), state: z.enum(["REQUESTED", "RESERVED", "PICKED_UP", "DELIVERED", "CONFIRMED", "REJECTED", "CANCELLED", "EXPIRED", "QUARANTINED", "FAILED"]), reservationExpiry: TimestampSchema.nullable(), taskId: IdSchema.nullable() });
export const TaskActionInputSchema = z.strictObject({ action: z.enum(["SCHEDULE", "ACCEPT", "CONFIRM_PICKUP", "MARK_DELIVERED", "CONFIRM_RECEIPT", "REJECT", "FAIL"]),
  schedule: Window.optional(), reason: Reason.optional(), safetyConfirmed: z.boolean().optional() });
export const TaskSchema = z.strictObject({ id: IdSchema, allocationId: IdSchema, method: z.enum(["SELF_PICKUP", "VOLUNTEER"]),
  stage: z.enum(["RESERVED", "ASSIGNED", "PICKED_UP", "DELIVERED", "CONFIRMED", "CANCELLED", "EXPIRED", "QUARANTINED", "FAILED"]),
  assignee: IdSchema.nullable(), schedule: Window.nullable(), serviceArea: AreaSchema.optional(), pickupPoint: z.strictObject({ id: IdSchema, name: z.string(), area: AreaSchema, latitude: z.number(), longitude: z.number() }), eligibleActions: z.array(z.string()) });
export const TokenInputSchema = z.strictObject({ stage: z.enum(["PICKUP", "RECEIPT"]) });
export const RedeemInputSchema = TokenInputSchema.extend({ token: z.string().regex(/^[0-9]{8}$/), safetyConfirmed: z.literal(true) });
export const TokenSchema = z.strictObject({ token: z.string(), expiresAt: TimestampSchema, stage: z.enum(["PICKUP", "RECEIPT"]) });
export const ReportInputSchema = z.strictObject({ targetType: z.enum(["LISTING", "CLAIM", "TASK"]), targetId: IdSchema, category: z.enum(["SAFETY", "ABUSE", "NO_SHOW", "OTHER"]), reason: Reason });
export const ReportSchema = ReportInputSchema.extend({ id: IdSchema, state: z.enum(["OPEN", "MODERATED", "CLOSED"]), decisionReason: Reason.nullable() });
export const ReportDecisionSchema = z.strictObject({ action: z.enum(["MODERATE", "CLOSE", "SUSPEND"]), reason: Reason });
export const IncidentInputSchema = z.strictObject({ reason: Reason });
export const RecallInputSchema = z.strictObject({ action: z.enum(["QUARANTINE", "RECALL", "RESOLVE"]), reason: Reason, disposition: z.enum(["DISPOSE", "RETURN_TO_DONOR", "RETAIN_QUARANTINE"]).optional() });
export const IncidentSchema = z.strictObject({ id: IdSchema, batchId: IdSchema, state: z.enum(["QUARANTINED", "RECALLED", "RESOLVED"]), reason: Reason, disposition: z.string().nullable() });
export const MatchesQuerySchema = PaginationQuerySchema.extend({ needId: IdSchema.optional(), listingId: IdSchema.optional() }).refine(v => Number(!!v.needId) + Number(!!v.listingId) === 1, "Supply exactly one needId or listingId.");
export const MatchSchema = z.strictObject({ listing: DonationSchema, need: NeedSchema, distanceKm: z.number(), reasons: z.array(z.string()), timingAssumption: z.string() });

export const rescueEndpoints = {
  listDonations: { method: "GET", path: `${API_BASE}/donations`, query: ResourceQuerySchema, output: pageSchema(DonationSchema) },
  createDonation: { method: "POST", path: `${API_BASE}/donations`, input: CreateDonationInputSchema, output: successSchema(DonationSchema) },
  getDonation: { method: "GET", path: `${API_BASE}/donations/{id}`, output: successSchema(DonationSchema) },
  updateDonation: { method: "PATCH", path: `${API_BASE}/donations/{id}`, input: UpdateDonationInputSchema, output: successSchema(DonationSchema) },
  deleteDonation: { method: "DELETE", path: `${API_BASE}/donations/{id}`, input: DeleteDonationInputSchema, output: successSchema(DeleteDonationSchema) },
  donationAction: { method: "POST", path: `${API_BASE}/donations/{id}/actions`, input: DonationActionInputSchema, output: successSchema(DonationSchema) },
  myDonations: { method: "GET", path: `${API_BASE}/me/donations`, query: ResourceQuerySchema, output: pageSchema(DonationSchema) },
  reviewFood: { method: "POST", path: `${API_BASE}/donations/{id}/food-review`, input: FoodReviewInputSchema, output: successSchema(DonationSchema) },
  listNeeds: { method: "GET", path: `${API_BASE}/needs`, query: ResourceQuerySchema, output: pageSchema(NeedSchema) },
  createNeed: { method: "POST", path: `${API_BASE}/needs`, input: CreateNeedInputSchema, output: successSchema(NeedSchema) },
  getNeed: { method: "GET", path: `${API_BASE}/needs/{id}`, output: successSchema(NeedSchema) },
  updateNeed: { method: "PATCH", path: `${API_BASE}/needs/{id}`, input: CreateNeedInputSchema, output: successSchema(NeedSchema) },
  needAction: { method: "POST", path: `${API_BASE}/needs/{id}/actions`, input: NeedActionInputSchema, output: successSchema(NeedSchema) },
  myNeeds: { method: "GET", path: `${API_BASE}/me/needs`, query: ResourceQuerySchema, output: pageSchema(NeedSchema) },
  getCapacity: { method: "GET", path: `${API_BASE}/organizations/{id}/capacity`, output: successSchema(z.array(CapacitySchema)) },
  updateCapacity: { method: "PATCH", path: `${API_BASE}/organizations/{id}/capacity`, input: CapacityInputSchema, output: successSchema(CapacitySchema) },
  matches: { method: "GET", path: `${API_BASE}/matches`, query: MatchesQuerySchema, output: pageSchema(MatchSchema) },
  createClaim: { method: "POST", path: `${API_BASE}/claims`, input: CreateClaimInputSchema, output: successSchema(ClaimSchema) },
  listClaims: { method: "GET", path: `${API_BASE}/claims`, query: PaginationQuerySchema, output: pageSchema(ClaimSchema) },
  getClaim: { method: "GET", path: `${API_BASE}/claims/{id}`, output: successSchema(ClaimSchema) },
  claimAction: { method: "POST", path: `${API_BASE}/claims/{id}/actions`, input: ClaimActionInputSchema, output: successSchema(ClaimSchema) },
  listTasks: { method: "GET", path: `${API_BASE}/tasks`, query: PaginationQuerySchema.extend({ available: z.enum(["true", "false"]).optional() }), output: pageSchema(TaskSchema) },
  getTask: { method: "GET", path: `${API_BASE}/tasks/{id}`, output: successSchema(TaskSchema) },
  taskAction: { method: "POST", path: `${API_BASE}/tasks/{id}/actions`, input: TaskActionInputSchema, output: successSchema(TaskSchema) },
  handoverToken: { method: "POST", path: `${API_BASE}/tasks/{id}/handover-token`, input: TokenInputSchema, output: successSchema(TokenSchema) },
  redeemHandover: { method: "POST", path: `${API_BASE}/tasks/{id}/redeem-handover`, input: RedeemInputSchema, output: successSchema(TaskSchema) },
  createReport: { method: "POST", path: `${API_BASE}/reports`, input: ReportInputSchema, output: successSchema(ReportSchema) },
  listReports: { method: "GET", path: `${API_BASE}/admin/reports`, query: PaginationQuerySchema, output: pageSchema(ReportSchema) },
  decideReport: { method: "POST", path: `${API_BASE}/admin/reports/{id}/decision`, input: ReportDecisionSchema, output: successSchema(ReportSchema) },
  createIncident: { method: "POST", path: `${API_BASE}/food-batches/{id}/incident`, input: IncidentInputSchema, output: successSchema(IncidentSchema) },
  recallBatch: { method: "POST", path: `${API_BASE}/food-batches/{id}/recall`, input: RecallInputSchema, output: successSchema(IncidentSchema) },
  listIncidents: { method: "GET", path: `${API_BASE}/admin/incidents`, query: PaginationQuerySchema, output: pageSchema(IncidentSchema) },
} as const;
export type DonationDTO = z.infer<typeof DonationSchema>;
export type NeedDTO = z.infer<typeof NeedSchema>;
export type ClaimDTO = z.infer<typeof ClaimSchema>;
export type TaskDTO = z.infer<typeof TaskSchema>;

// Multipart uploads use the same cookie/origin boundary; the idempotency key is a UUID.
export const donationPhotoUploadEndpoint = { method: "POST", path: `${API_BASE}/donations/{id}/photos`, mediaType: "multipart/form-data", field: "file", maxBytes: 4 * 1024 * 1024, output: successSchema(DonationPhotoSchema) } as const;

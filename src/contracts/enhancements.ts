import { z } from "zod";
import { API_BASE, IdSchema, PaginationQuerySchema, TimestampSchema, pageSchema, successSchema } from "./common";
import { CategorySchema, CreateDonationInputSchema, DonationSchema, QuantitySchema, UnitSchema } from "./rescue";
import { SafeTemplateSchema } from "./coordination";

export const ENHANCEMENTS_CONTRACT_REVISION = "1.1.0-completion" as const;
const Reason = z.string().trim().min(3).max(1000);
const Amount = z.number().nonnegative().max(1_000_000).multipleOf(0.001);
const FoodCategory = z.enum(["PACKAGED_FOOD", "PRODUCE", "PREPARED_FOOD"]);
export const DateRangeSchema = z.strictObject({ from: z.iso.date(), to: z.iso.date() }).refine(v => v.from <= v.to && Date.parse(v.to) - Date.parse(v.from) <= 366 * 86_400_000, "Use an ordered period of at most 366 days, inclusive.");
export const WasteInputSchema = z.strictObject({ date: z.iso.date(), category: FoodCategory, unit: UnitSchema, basis: z.enum(["MEASURED", "DECLARED"]), produced: Amount, surplus: Amount, rescued: Amount, discarded: Amount }).superRefine((v, ctx) => {
  if (v.surplus > v.produced || v.rescued + v.discarded > v.surplus) ctx.addIssue({ code: "custom", message: "Rescued plus discarded cannot exceed surplus; surplus cannot exceed production." });
  if (!["KG", "L"].includes(v.unit) && [v.produced, v.surplus, v.rescued, v.discarded].some(q => !Number.isInteger(q))) ctx.addIssue({ code: "custom", message: "Counted units require whole quantities." });
});
export const WasteRecordSchema = WasteInputSchema.safeExtend({ id: IdSchema, organizationId: IdSchema, synthetic: z.literal(true) });
export const WasteTrendSchema = z.strictObject({ week: z.iso.date(), category: FoodCategory, unit: UnitSchema, basis: z.enum(["MEASURED", "DECLARED"]), produced: z.number(), surplus: z.number(), rescued: z.number(), discarded: z.number(), unaccountedSurplus: z.number() });
export const WasteAnalyticsSchema = z.strictObject({ from: z.iso.date(), to: z.iso.date(), weeks: z.array(WasteTrendSchema), definitions: z.array(z.string()), synthetic: z.literal(true) });
export const ReportQuerySchema = z.strictObject({ organizationId: IdSchema, campaignId: IdSchema.optional(), from: TimestampSchema, to: TimestampSchema }).refine(v => Date.parse(v.to) > Date.parse(v.from) && Date.parse(v.to) - Date.parse(v.from) <= 366 * 86_400_000, "Use a forward period of at most 366 days; end is exclusive.");
export const ImpactReportSchema = z.strictObject({ organizationId: IdSchema, campaignId: IdSchema.nullable(), from: TimestampSchema, to: TimestampSchema, units: z.array(z.strictObject({ kind: z.enum(["FOOD", "ITEM"]), category: CategorySchema, unit: UnitSchema, quantity: z.number(), confirmedEvents: z.number().int() })), definitions: z.array(z.string()), synthetic: z.literal(true) });
export const ReceiptSchema = z.strictObject({ allocationId: IdSchema, listingId: IdSchema, batchId: IdSchema.nullable(), donorUserId: IdSchema, recipientUserId: IdSchema, quantity: QuantitySchema, unit: UnitSchema, confirmedAt: TimestampSchema, notice: z.string(), synthetic: z.literal(true) });
export const SponsorOfferInputSchema = z.strictObject({ organizationId: IdSchema, category: z.enum(["TRANSPORT", "PACKAGING", "STORAGE", "VENUE", "EQUIPMENT"]), unit: z.enum(["TRIP", "BOX", "KG", "L", "HOUR", "UNIT"]), quantity: QuantitySchema, availableFrom: TimestampSchema, availableUntil: TimestampSchema, targetOrganizationId: IdSchema, campaignId: IdSchema.optional() }).refine(v => v.organizationId !== v.targetOrganizationId && Date.parse(v.availableUntil) > Date.parse(v.availableFrom) && (["KG", "L", "HOUR"].includes(v.unit) || Number.isInteger(v.quantity)), "Use a different recipient, forward availability and whole counted units.");
export const SponsorOfferSchema = z.strictObject({ ...SponsorOfferInputSchema.shape, id: IdSchema, campaignId: IdSchema.nullable(), state: z.enum(["OFFERED", "ACCEPTED", "FULFILMENT_REPORTED", "FULFILLED", "CANCELLED"]), synthetic: z.literal(true) });
export const SponsorOfferActionSchema = z.strictObject({ action: z.enum(["ACCEPT", "REPORT_FULFILMENT", "CONFIRM_FULFILMENT", "CANCEL"]), reason: Reason });
export const ListingTemplateInputSchema = z.strictObject({ name: z.string().trim().min(3).max(100), organizationId: IdSchema.optional(), template: SafeTemplateSchema });
export const ListingTemplateSchema = ListingTemplateInputSchema.extend({ id: IdSchema, organizationId: IdSchema.nullable() });
export const TeamMemberSchema = z.strictObject({ organizationId: IdSchema, userId: IdSchema, role: z.enum(["OWNER", "STAFF"]), state: z.enum(["PENDING", "ACTIVE", "REVOKED"]) });
export const AiListingInputSchema = z.strictObject({ kind: z.enum(["FOOD", "ITEM"]), category: CategorySchema, unit: UnitSchema, condition: z.enum(["NEW", "GOOD", "FAIR"]).optional() }).refine(v => (v.kind === "FOOD") === ["PACKAGED_FOOD", "PRODUCE", "PREPARED_FOOD"].includes(v.category) && (v.kind === "FOOD" ? !v.condition : !!v.condition), "Supply matching food or item facts only.");
export const AiListingSuggestionSchema = z.strictObject({ category: CategorySchema, description: z.string().min(3).max(1000), reviewRequired: z.literal(true), provider: z.literal("GROQ") });

export const enhancementEndpoints = {
  listWasteRecords: { method: "GET", path: `${API_BASE}/organizations/{id}/waste-records`, query: PaginationQuerySchema.extend({ from: z.iso.date(), to: z.iso.date() }).refine(v => DateRangeSchema.safeParse({ from: v.from, to: v.to }).success), output: pageSchema(WasteRecordSchema) },
  createWasteRecord: { method: "POST", path: `${API_BASE}/organizations/{id}/waste-records`, input: WasteInputSchema, output: successSchema(WasteRecordSchema) },
  wasteAnalytics: { method: "GET", path: `${API_BASE}/organizations/{id}/waste-analytics`, query: DateRangeSchema, output: successSchema(WasteAnalyticsSchema) },
  allocationReceipt: { method: "GET", path: `${API_BASE}/allocations/{id}/receipt`, output: successSchema(ReceiptSchema) },
  listSponsorOffers: { method: "GET", path: `${API_BASE}/sponsor-offers`, query: PaginationQuerySchema, output: pageSchema(SponsorOfferSchema) },
  createSponsorOffer: { method: "POST", path: `${API_BASE}/sponsor-offers`, input: SponsorOfferInputSchema, output: successSchema(SponsorOfferSchema) },
  sponsorOfferAction: { method: "POST", path: `${API_BASE}/sponsor-offers/{id}/actions`, input: SponsorOfferActionSchema, output: successSchema(SponsorOfferSchema) },
  listListingTemplates: { method: "GET", path: `${API_BASE}/listing-templates`, query: PaginationQuerySchema, output: pageSchema(ListingTemplateSchema) },
  createListingTemplate: { method: "POST", path: `${API_BASE}/listing-templates`, input: ListingTemplateInputSchema, output: successSchema(ListingTemplateSchema) },
  getListingTemplate: { method: "GET", path: `${API_BASE}/listing-templates/{id}`, output: successSchema(ListingTemplateSchema) },
  createTemplateDraft: { method: "POST", path: `${API_BASE}/listing-templates/{id}/create-draft`, input: CreateDonationInputSchema, output: successSchema(DonationSchema) },
  listMembers: { method: "GET", path: `${API_BASE}/organizations/{id}/members`, query: PaginationQuerySchema, output: pageSchema(TeamMemberSchema) },
  inviteMember: { method: "POST", path: `${API_BASE}/organizations/{id}/members`, input: z.strictObject({ userId: IdSchema, role: z.literal("STAFF") }), output: successSchema(TeamMemberSchema) },
  memberAction: { method: "POST", path: `${API_BASE}/organizations/{id}/members/{memberId}/actions`, input: z.strictObject({ action: z.enum(["ACCEPT", "REVOKE"]), reason: Reason }), output: successSchema(TeamMemberSchema) },
  aiListingDraft: { method: "POST", path: `${API_BASE}/ai/listing-draft`, input: AiListingInputSchema, output: successSchema(AiListingSuggestionSchema) },
} as const;
// Successful HTTP response is a CSV attachment; errors use the standard JSON envelope.
export const impactExportEndpoint = { method: "GET", path: `${API_BASE}/reports/impact-export`, query: ReportQuerySchema, output: z.string(), mediaType: "text/csv" } as const;

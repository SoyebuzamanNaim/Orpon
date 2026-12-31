import { z } from "zod";
import { API_BASE, IdSchema, PaginationQuerySchema, TimestampSchema, pageSchema, successSchema } from "./common";
import { CategorySchema, QuantitySchema, UnitSchema } from "./rescue";
export const PARTNERSHIP_CONTRACT_REVISION = "1.2.0-discovery" as const;
const Reason = z.string().trim().min(3).max(1000);
export const CreatePartnershipSchema = z.strictObject({ requesterOrgId: IdSchema, recipientOrgId: IdSchema, purpose: Reason, responsibilities: Reason }).refine(v => v.requesterOrgId !== v.recipientOrgId, "Choose two different organizations.");
export const PartnershipActionSchema = z.strictObject({ action: z.enum(["ACCEPT", "DECLINE", "WITHDRAW", "PAUSE", "RESUME", "END"]), reason: Reason });
export const PartnershipSchema = z.strictObject({ id: IdSchema, requesterOrgId: IdSchema, recipientOrgId: IdSchema, purpose: z.string(), responsibilities: z.string(), state: z.enum(["REQUESTED", "ACCEPTED", "DECLINED", "WITHDRAWN", "PAUSED", "ENDED"]), resumeRequestedBy: IdSchema.nullable(), history: z.array(z.strictObject({ action: z.string(), reason: z.string(), at: TimestampSchema })) });
export const CampaignTargetInputSchema = z.strictObject({ category: CategorySchema, unit: UnitSchema, quantity: QuantitySchema });
export const CreateCampaignSchema = z.strictObject({ organizerOrgId: IdSchema, title: z.string().trim().min(3).max(160), objective: z.string().trim().min(3).max(3000), deadline: TimestampSchema, targets: z.array(CampaignTargetInputSchema).min(1).max(10) }).refine(v => v.targets.every(t => ["KG", "L"].includes(t.unit) || Number.isInteger(t.quantity)), "Counted targets require whole quantities.");
export const CampaignActionSchema = z.strictObject({ action: z.enum(["PUBLISH", "JOIN", "INVITE", "CLOSE", "CANCEL"]), organizationId: IdSchema.optional(), reason: Reason });
export const CampaignTargetSchema = CampaignTargetInputSchema.extend({ id: IdSchema, pledged: z.number(), reserved: z.number(), confirmed: z.number() });
export const CampaignSchema = z.strictObject({ id: IdSchema, title: z.string(), objective: z.string(), organizerOrgId: IdSchema, deadline: TimestampSchema, status: z.enum(["DRAFT", "ACTIVE", "CLOSED", "COMPLETED", "CANCELLED", "EXPIRED"]), targets: z.array(CampaignTargetSchema), participantCount: z.number().int(), synthetic: z.literal(true) });
export const CreateContributionSchema = z.strictObject({ targetId: IdSchema, organizationId: IdSchema.optional(), listingId: IdSchema.optional(), quantity: QuantitySchema, unit: UnitSchema });
export const ContributionActionSchema = z.strictObject({ action: z.enum(["LINK_ALLOCATION", "WITHDRAW"]), allocationId: IdSchema.optional(), reason: Reason });
export const ContributionSchema = z.strictObject({ id: IdSchema, targetId: IdSchema, pledged: z.number(), reserved: z.number(), confirmed: z.number(), unit: UnitSchema, state: z.enum(["PLEDGED", "LINKED", "WITHDRAWN"]), allocationId: IdSchema.nullable() });
export const ImpactQuerySchema = z.strictObject({ from: TimestampSchema.optional(), to: TimestampSchema.optional(), organizationId: IdSchema.optional() });
export const ImpactSchema = z.strictObject({ units: z.array(z.strictObject({ kind: z.enum(["FOOD", "ITEM"]), category: CategorySchema, unit: UnitSchema, quantity: z.number() })), confirmedEvents: z.number().int(), activePartnerships: z.number().int(), completedCampaigns: z.number().int(), fulfilledNeeds: z.number().int(), failedFulfilments: z.number().int(), synthetic: z.literal(true), definitions: z.array(z.string()) });
export const DashboardSchema = z.strictObject({ donations: z.number().int(), needs: z.number().int(), pendingClaims: z.number().int(), assignedTasks: z.number().int(), pendingVerifications: z.number().int(), synthetic: z.literal(true) });
export const CampaignQuerySchema = PaginationQuerySchema.extend({ search: z.string().trim().max(120).optional(), category: CategorySchema.optional(), area: z.string().trim().min(2).max(120).optional(), organizationId: IdSchema.optional() });
export const partnershipEndpoints = {
  listPartnerships: { method: "GET", path: `${API_BASE}/partnerships`, query: PaginationQuerySchema, output: pageSchema(PartnershipSchema) },
  createPartnership: { method: "POST", path: `${API_BASE}/partnerships`, input: CreatePartnershipSchema, output: successSchema(PartnershipSchema) },
  getPartnership: { method: "GET", path: `${API_BASE}/partnerships/{id}`, output: successSchema(PartnershipSchema) },
  partnershipAction: { method: "POST", path: `${API_BASE}/partnerships/{id}/actions`, input: PartnershipActionSchema, output: successSchema(PartnershipSchema) },
  listCampaigns: { method: "GET", path: `${API_BASE}/campaigns`, query: CampaignQuerySchema, output: pageSchema(CampaignSchema) },
  createCampaign: { method: "POST", path: `${API_BASE}/campaigns`, input: CreateCampaignSchema, output: successSchema(CampaignSchema) },
  getCampaign: { method: "GET", path: `${API_BASE}/campaigns/{id}`, output: successSchema(CampaignSchema) },
  updateCampaign: { method: "PATCH", path: `${API_BASE}/campaigns/{id}`, input: CreateCampaignSchema, output: successSchema(CampaignSchema) },
  campaignAction: { method: "POST", path: `${API_BASE}/campaigns/{id}/actions`, input: CampaignActionSchema, output: successSchema(CampaignSchema) },
  createContribution: { method: "POST", path: `${API_BASE}/campaigns/{id}/contributions`, input: CreateContributionSchema, output: successSchema(ContributionSchema) },
  listContributions: { method: "GET", path: `${API_BASE}/campaigns/{id}/contributions`, query: PaginationQuerySchema, output: pageSchema(ContributionSchema) },
  contributionAction: { method: "POST", path: `${API_BASE}/contributions/{id}/actions`, input: ContributionActionSchema, output: successSchema(ContributionSchema) },
  impact: { method: "GET", path: `${API_BASE}/impact`, query: ImpactQuerySchema.omit({ organizationId: true }), output: successSchema(ImpactSchema) },
  myImpact: { method: "GET", path: `${API_BASE}/me/impact`, query: ImpactQuerySchema, output: successSchema(ImpactSchema) },
  dashboard: { method: "GET", path: `${API_BASE}/dashboard`, output: successSchema(DashboardSchema) },
} as const;

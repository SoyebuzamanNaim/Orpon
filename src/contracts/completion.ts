import { z } from "zod";
import { API_BASE, IdSchema, PaginationQuerySchema, TimestampSchema, pageSchema, successSchema } from "./common";
import { CampaignSchema } from "./partnerships";
import { DonationSchema } from "./rescue";
import { PickupPointSchema } from "./coordination";
import { MessageSchema } from "./coordination";
import { ProfileSchema } from "./foundation";

export const COMPLETION_CONTRACT_REVISION = "1.0.0-completion" as const;
export const ReliabilitySchema = z.strictObject({ organizationId: IdSchema, confirmed: z.number().int().nonnegative(), failed: z.number().int().nonnegative(), cancelledBeforePickup: z.number().int().nonnegative(), scheduledPickups: z.number().int().nonnegative(), onTimePickups: z.number().int().nonnegative(), synthetic: z.literal(true), definitions: z.array(z.string()) });
export const CampaignParticipantSchema = z.strictObject({ organizationId: IdSchema, name: z.string(), state: z.enum(["INVITED", "JOINED"]) });
export const ConversationReportSchema = z.strictObject({ id: IdSchema, conversationId: IdSchema, reason: z.string(), state: z.enum(["OPEN", "MODERATED", "CLOSED"]), createdAt: TimestampSchema, decisionReason: z.string().nullable() });
export const ConversationDecisionSchema = z.strictObject({ action: z.enum(["MODERATE", "CLOSE"]), reason: z.string().trim().min(3).max(1000) });
export const AllocationPolicySchema = z.strictObject({ maxActiveClaims: z.number().int().min(1).max(100), maxDailyConfirmations: z.number().int().min(1).max(1000), urgencyFirst: z.boolean(), recentDays: z.number().int().min(1).max(30) });
export const AllocationPolicyInputSchema = AllocationPolicySchema.extend({ reason: z.string().trim().min(3).max(1000) });
export const completionEndpoints = {
  allocationPolicy: { method: "GET", path: `${API_BASE}/allocation-policy`, output: successSchema(AllocationPolicySchema) },
  updateAllocationPolicy: { method: "PATCH", path: `${API_BASE}/admin/allocation-policy`, input: AllocationPolicyInputSchema, output: successSchema(AllocationPolicySchema) },
  pickupPointQueue: { method: "GET", path: `${API_BASE}/admin/pickup-points`, query: PaginationQuerySchema, output: pageSchema(PickupPointSchema) },
  myPickupPoints: { method: "GET", path: `${API_BASE}/me/pickup-points`, query: PaginationQuerySchema, output: pageSchema(PickupPointSchema) },
  getProfile: { method: "GET", path: `${API_BASE}/me/profile`, output: successSchema(ProfileSchema) },
  foodReviewQueue: { method: "GET", path: `${API_BASE}/admin/food-reviews`, query: PaginationQuerySchema, output: pageSchema(DonationSchema) },
  organizationReliability: { method: "GET", path: `${API_BASE}/organizations/{id}/reliability`, output: successSchema(ReliabilitySchema) },
  myCampaigns: { method: "GET", path: `${API_BASE}/me/campaigns`, query: PaginationQuerySchema, output: pageSchema(CampaignSchema) },
  campaignParticipants: { method: "GET", path: `${API_BASE}/campaigns/{id}/participants`, query: PaginationQuerySchema, output: pageSchema(CampaignParticipantSchema) },
  conversationReports: { method: "GET", path: `${API_BASE}/admin/conversation-reports`, query: PaginationQuerySchema, output: pageSchema(ConversationReportSchema) },
  reportedMessages: { method: "GET", path: `${API_BASE}/admin/conversation-reports/{id}/messages`, query: PaginationQuerySchema, output: pageSchema(MessageSchema) },
  decideConversationReport: { method: "POST", path: `${API_BASE}/admin/conversation-reports/{id}/decision`, input: ConversationDecisionSchema, output: successSchema(ConversationReportSchema) },
} as const;

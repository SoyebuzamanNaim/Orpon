import { z } from "zod";
import { API_BASE, AreaSchema, IdSchema, PaginationQuerySchema, TimestampSchema, pageSchema, successSchema } from "./common";
import { CategorySchema, ClaimSchema, CreateDonationInputSchema, DonationSchema, QuantitySchema, UnitSchema } from "./rescue";
export const COORDINATION_CONTRACT_REVISION = "1.1.0-completion" as const;
const Reason=z.string().trim().min(3).max(1000);
const Context=z.enum(["CLAIM","TASK","PARTNERSHIP","CAMPAIGN"]);
export const NotificationSchema=z.strictObject({id:IdSchema,eventType:z.string(),entityId:IdSchema,critical:z.boolean(),readAt:TimestampSchema.nullable(),resolvedAt:TimestampSchema.nullable(),createdAt:TimestampSchema});
export const ConversationInputSchema=z.strictObject({contextType:Context,contextId:IdSchema});
export const ConversationSchema=ConversationInputSchema.extend({id:IdSchema,unreadCount:z.number().int()});
export const MessageInputSchema=z.strictObject({body:z.string().trim().min(1).max(2000)});
export const MessageSchema=MessageInputSchema.extend({id:IdSchema,senderUserId:IdSchema,createdAt:TimestampSchema});
export const AvailabilityInputSchema=z.strictObject({start:TimestampSchema,end:TimestampSchema,area:AreaSchema,category:CategorySchema,unit:UnitSchema,quantity:QuantitySchema}).refine(v=>Date.parse(v.end)>Date.parse(v.start),"End must follow start.");
export const AvailabilitySchema=AvailabilityInputSchema.safeExtend({id:IdSchema});
const PickupDetails = {
  openingHours: z.string().trim().min(3).max(500).default("Arrange through the task coordinator"),
  contactAlias: z.string().trim().min(2).max(100).default("Community coordinator"),
  accessibility: z.string().trim().min(3).max(500).default("Not assessed; ask the coordinator"),
  allowedCategories: z.array(CategorySchema).min(1).max(8).default(CategorySchema.options),
};
export const PickupPointInputSchema=z.strictObject({name:z.string().trim().min(3).max(160),area:AreaSchema,latitude:z.number().min(-90).max(90),longitude:z.number().min(-180).max(180),foodAllowed:z.boolean(),publicManaged:z.literal(true),...PickupDetails});
export const PickupPointSchema=z.strictObject({id:IdSchema,name:z.string(),area:AreaSchema,latitude:z.number(),longitude:z.number(),foodAllowed:z.boolean(),approved:z.boolean(),synthetic:z.literal(true),...PickupDetails,reviewState:z.enum(["PENDING","APPROVED","REJECTED"]).optional()});
export const SafeTemplateSchema=z.strictObject({kind:z.enum(["FOOD","ITEM"]),title:z.string().trim().min(3).max(160),description:z.string().trim().min(3).max(3000),category:CategorySchema,unit:UnitSchema,condition:z.enum(["NEW","GOOD","FAIR"]).optional()});
export const RecurrenceInputSchema=z.strictObject({kind:z.enum(["DONATION","PARTNERSHIP"]),organizationId:IdSchema.optional(),partnershipId:IdSchema.optional(),frequency:z.enum(["DAILY","WEEKLY"]),nextDue:TimestampSchema,template:SafeTemplateSchema}).refine(v=>(v.kind==="PARTNERSHIP")===!!v.partnershipId,"Partnership schedules require an agreement.");
export const RecurrenceSchema=z.strictObject({id:IdSchema,kind:z.enum(["DONATION","PARTNERSHIP"]),organizationId:IdSchema.nullable(),partnershipId:IdSchema.nullable(),frequency:z.enum(["DAILY","WEEKLY"]),nextDue:TimestampSchema,template:SafeTemplateSchema,eligibleActions:z.array(z.string()).default([]),overduePeriods:z.number().int().nonnegative().default(0),history:z.array(z.strictObject({event:z.string(),reason:z.string().nullable(),at:TimestampSchema})).default([]),state:z.enum(["PROPOSED","ACTIVE","PAUSED","ENDED"])});
export const RecurrenceActionSchema=z.strictObject({action:z.enum(["PAUSE","RESUME","END","CREATE_DRAFT"]),reason:Reason,donation:CreateDonationInputSchema.optional()});
export const RecurrenceResultSchema=z.strictObject({recurrence:RecurrenceSchema,donation:DonationSchema.nullable()});
export const ReassignSchema=z.discriminatedUnion("action",[z.strictObject({action:z.literal("REASSIGN"),candidateClaimId:IdSchema,reason:Reason}),z.strictObject({action:z.literal("DISPOSITION"),disposition:z.enum(["DISPOSE","RETURN_TO_DONOR","RETAIN_QUARANTINE"]),reason:Reason})]);
export const coordinationEndpoints={
 listNotifications:{method:"GET",path:`${API_BASE}/notifications`,query:PaginationQuerySchema.extend({unread:z.enum(["true","false"]).optional()}),output:pageSchema(NotificationSchema)},
 readNotification:{method:"POST",path:`${API_BASE}/notifications/{id}/read`,input:z.strictObject({}),output:successSchema(NotificationSchema)},
 listConversations:{method:"GET",path:`${API_BASE}/conversations`,query:PaginationQuerySchema,output:pageSchema(ConversationSchema)},
 createConversation:{method:"POST",path:`${API_BASE}/conversations`,input:ConversationInputSchema,output:successSchema(ConversationSchema)},
 listMessages:{method:"GET",path:`${API_BASE}/conversations/{id}/messages`,query:PaginationQuerySchema,output:pageSchema(MessageSchema)},
 createMessage:{method:"POST",path:`${API_BASE}/conversations/{id}/messages`,input:MessageInputSchema,output:successSchema(MessageSchema)},
 reportConversation:{method:"POST",path:`${API_BASE}/conversations/{id}/report`,input:z.strictObject({reason:Reason}),output:successSchema(z.strictObject({id:IdSchema}))},
 conversationAction:{method:"POST",path:`${API_BASE}/conversations/{id}/actions`,input:z.strictObject({action:z.enum(["MUTE","BLOCK","UNMUTE","UNBLOCK"])}),output:successSchema(ConversationSchema)},
 listAvailability:{method:"GET",path:`${API_BASE}/availability`,query:PaginationQuerySchema,output:pageSchema(AvailabilitySchema)},
 createAvailability:{method:"POST",path:`${API_BASE}/availability`,input:AvailabilityInputSchema,output:successSchema(AvailabilitySchema)},
 updateAvailability:{method:"PATCH",path:`${API_BASE}/availability/{id}`,input:AvailabilityInputSchema,output:successSchema(AvailabilitySchema)},
 deleteAvailability:{method:"DELETE",path:`${API_BASE}/availability/{id}`,input:z.strictObject({}),output:successSchema(z.strictObject({deleted:z.literal(true)}))},
 listPickupPoints:{method:"GET",path:`${API_BASE}/pickup-points`,query:PaginationQuerySchema,output:pageSchema(PickupPointSchema)},
 createPickupPoint:{method:"POST",path:`${API_BASE}/pickup-points`,input:PickupPointInputSchema,output:successSchema(PickupPointSchema)},
 decidePickupPoint:{method:"POST",path:`${API_BASE}/pickup-points/{id}/decision`,input:z.strictObject({approve:z.boolean(),reason:Reason}),output:successSchema(PickupPointSchema)},
 getRecurrence:{method:"GET",path:`${API_BASE}/recurrences/{id}`,output:successSchema(RecurrenceSchema)},
 listRecurrences:{method:"GET",path:`${API_BASE}/recurrences`,query:PaginationQuerySchema,output:pageSchema(RecurrenceSchema)},
 createRecurrence:{method:"POST",path:`${API_BASE}/recurrences`,input:RecurrenceInputSchema,output:successSchema(RecurrenceSchema)},
 recurrenceAction:{method:"POST",path:`${API_BASE}/recurrences/{id}/actions`,input:RecurrenceActionSchema,output:successSchema(RecurrenceResultSchema)},
 claimAlternatives:{method:"GET",path:`${API_BASE}/claims/{id}/alternatives`,query:PaginationQuerySchema,output:pageSchema(ClaimSchema)},
 reassignClaim:{method:"POST",path:`${API_BASE}/claims/{id}/reassign`,input:ReassignSchema,output:successSchema(ClaimSchema)},
} as const;

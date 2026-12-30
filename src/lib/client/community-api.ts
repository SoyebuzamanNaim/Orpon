import { z } from "zod";
import {
  IdSchema,
  TimestampSchema,
  pageSchema,
  successSchema,
} from "@/contracts";
import { requestEndpoint } from "./api";
import {
  CampaignTargetSchema as targetSchema,
  PartnershipSchema as partnershipSchema,
  CampaignSchema as campaignSchema,
  ContributionSchema as contributionSchema,
  ImpactSchema as impactSchema,
  partnershipEndpoints,
} from "@/contracts/partnerships";
import {
  NotificationSchema as notificationSchema,
  ConversationSchema as conversationSchema,
  MessageSchema as messageSchema,
  AvailabilitySchema as availabilitySchema,
  PickupPointSchema as pickupPointSchema,
  RecurrenceSchema as recurrenceSchema,
  coordinationEndpoints,
} from "@/contracts/coordination";
export {
  targetSchema,
  partnershipSchema,
  campaignSchema,
  contributionSchema,
  impactSchema,
};
export {
  notificationSchema,
  conversationSchema,
  messageSchema,
  availabilitySchema,
  pickupPointSchema,
  recurrenceSchema,
};

// P3/P4 schemas above are imported from Naim's executable contracts. The
// remaining defensive P5 presentation schemas implement the documented baseline
// locally until Naim publishes its executable enhancement contract.
const text = z.string().max(5000);
const count = z.number().finite().nonnegative();
const actions = z.array(z.string().max(60)).max(30).default([]);
export const wasteRecordSchema = z.object({
  id: IdSchema,
  date: z.iso.date(),
  category: text,
  unit: text,
  produced: count,
  surplus: count,
  rescued: count,
  discarded: count,
  basis: z.enum(["MEASURED", "DECLARED"]),
  synthetic: z.boolean(),
});
export const wasteAnalyticsSchema = z.object({
  period: text,
  synthetic: z.boolean(),
  rows: z.array(
    z.object({
      date: text,
      category: text,
      unit: text,
      produced: count,
      surplus: count,
      rescued: count,
      discarded: count,
      basis: text,
    }),
  ),
});
export const sponsorSchema = z.object({
  id: IdSchema,
  organizationId: IdSchema,
  type: z.enum(["TRANSPORT", "PACKAGING", "EQUIPMENT", "STORAGE", "VENUE"]),
  description: text,
  quantity: count,
  unit: text,
  availableFrom: TimestampSchema,
  availableUntil: TimestampSchema,
  state: z.enum([
    "AVAILABLE",
    "OFFERED",
    "ACCEPTED",
    "PLEDGED",
    "FULFILLED",
    "CANCELLED",
  ]),
  eligibleActions: actions,
});
export const templateSchema = z.object({
  id: IdSchema,
  title: text,
  category: text,
  description: text,
  unit: text,
  eligibleActions: actions,
});
export const memberSchema = z.object({
  id: IdSchema,
  userId: IdSchema,
  displayName: text,
  role: z.enum(["OWNER", "STAFF"]),
  state: z.enum(["PENDING", "ACTIVE", "REVOKED"]),
  eligibleActions: actions,
});
export const receiptSchema = z.object({
  allocationId: IdSchema,
  batchId: IdSchema.nullable(),
  quantity: count,
  unit: text,
  confirmedAt: TimestampSchema,
  state: z.literal("CONFIRMED"),
  synthetic: z.boolean(),
});
export const aiDraftSchema = z.object({ description: text, category: text });
export const draftReferenceSchema = z.object({
  id: IdSchema,
  status: z.literal("DRAFT"),
});
export const acknowledgementSchema = z.object({ id: IdSchema });

export const communityPages = {
  partnerships: pageSchema(partnershipSchema),
  campaigns: pageSchema(campaignSchema),
  contributions: pageSchema(contributionSchema),
  notifications: pageSchema(notificationSchema),
  conversations: pageSchema(conversationSchema),
  messages: pageSchema(messageSchema),
  availability: pageSchema(availabilitySchema),
  pickupPoints: pageSchema(pickupPointSchema),
  recurrences: pageSchema(recurrenceSchema),
  waste: pageSchema(wasteRecordSchema),
  sponsors: pageSchema(sponsorSchema),
  templates: pageSchema(templateSchema),
  members: pageSchema(memberSchema),
};

const querySchema = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.boolean()]).optional(),
);
function safePath(path: string) {
  if (!path.startsWith("/") || path.includes("..") || /[?#\\]/.test(path))
    throw new Error("Invalid community endpoint path");
  return `/api/v1${path}`;
}
function frozenEndpoint(path: string, method: string) {
  const fullPath = safePath(path);
  return [
    ...Object.values(partnershipEndpoints),
    ...Object.values(coordinationEndpoints),
  ].find(
    (endpoint) =>
      endpoint.method === method &&
      new RegExp(
        `^${endpoint.path.replace(/\{[^}]+\}/g, "[0-9a-fA-F-]{36}")}$`,
      ).test(fullPath),
  );
}
export function communityGet<T extends z.ZodType>(
  path: string,
  output: T,
  query: Record<string, string | number | boolean | undefined> = {},
) {
  const frozen = frozenEndpoint(path, "GET");
  const queryContract =
    frozen && "query" in frozen ? frozen.query : querySchema;
  return requestEndpoint(
    { method: "GET", path: safePath(path), output, query: queryContract },
    { query },
  );
}
export async function communityWrite<T extends z.ZodType>(
  path: string,
  input: z.ZodType,
  output: T,
  body: unknown,
  method = "POST",
): Promise<{ data: z.output<T> }> {
  const frozen = frozenEndpoint(path, method);
  const frozenInput = frozen && "input" in frozen ? frozen.input : input;
  const result = await requestEndpoint(
    {
      method,
      path: safePath(path),
      input: frozenInput,
      output: successSchema(output),
    },
    { body },
  );
  // Zod's conditional generic object output obscures its known envelope key.
  // The transport has already validated this exact data schema.
  return result as { data: z.output<T> };
}
export function communityDetail<T extends z.ZodType>(path: string, output: T) {
  return communityGet(path, successSchema(output));
}

export type Partnership = z.output<typeof partnershipSchema>;
export type Campaign = z.output<typeof campaignSchema>;
export type Contribution = z.output<typeof contributionSchema>;
export type NotificationItem = z.output<typeof notificationSchema>;
export type Conversation = z.output<typeof conversationSchema>;
export type Message = z.output<typeof messageSchema>;
export type Impact = z.output<typeof impactSchema>;

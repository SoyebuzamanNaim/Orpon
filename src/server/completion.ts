import "server-only";
import { completionEndpoints } from "@/contracts/completion";
import { createDomainHandlers } from "@/server/domain-handler";
export const createCompletionHandler = createDomainHandlers("orpon_completion", completionEndpoints, {
  publicOperations: ["organizationReliability", "campaignParticipants", "allocationPolicy"],
  listOperations: ["entityHistory", "auditEvents", "pickupPointQueue", "myPickupPoints", "foodReviewQueue", "myCampaigns", "campaignParticipants", "conversationReports", "reportedMessages"],
});

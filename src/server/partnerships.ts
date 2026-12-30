import "server-only";
import { partnershipEndpoints } from "@/contracts/partnerships";
import { createDomainHandlers } from "@/server/domain-handler";
export const createPartnershipHandler = createDomainHandlers("orpon_partnerships", partnershipEndpoints, {
  publicOperations: ["listCampaigns", "getCampaign", "impact"],
  listOperations: ["listPartnerships", "listCampaigns", "listContributions"],
});

import "server-only";
import { enhancementEndpoints } from "@/contracts/enhancements";
import { createDomainHandlers } from "@/server/domain-handler";
export const createEnhancementHandler = createDomainHandlers("orpon_enhancements", enhancementEndpoints, {
  publicOperations: [],
  listOperations: ["listWasteRecords", "listSponsorOffers", "listListingTemplates", "listMembers"],
});

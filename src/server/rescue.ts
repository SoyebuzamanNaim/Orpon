import "server-only";
import { rescueEndpoints } from "@/contracts/rescue";
import { createDomainHandlers } from "@/server/domain-handler";
export const createRescueHandler = createDomainHandlers("orpon_rescue", rescueEndpoints, {
  publicOperations: ["listDonations", "getDonation", "listNeeds", "getNeed"],
  listOperations: ["listDonations", "myDonations", "listNeeds", "myNeeds", "matches", "listClaims", "listTasks", "listReports", "listIncidents"],
  noRetry: ["handoverToken", "redeemHandover"],
});

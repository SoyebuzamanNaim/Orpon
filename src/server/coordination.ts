import "server-only";
import { coordinationEndpoints } from "@/contracts/coordination";
import { createDomainHandlers } from "@/server/domain-handler";
export const createCoordinationHandler = createDomainHandlers("orpon_coordination", coordinationEndpoints, {
 publicOperations: ["listPickupPoints"],
 listOperations: ["listNotifications", "listConversations", "listMessages", "listAvailability", "listPickupPoints", "listRecurrences", "claimAlternatives"],
});

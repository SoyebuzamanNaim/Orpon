import { createPartnershipHandler } from "@/server/partnerships";
export const GET = createPartnershipHandler("getCampaign");
export const PATCH = createPartnershipHandler("updateCampaign");

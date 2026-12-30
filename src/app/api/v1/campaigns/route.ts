import { createPartnershipHandler } from "@/server/partnerships";
export const GET = createPartnershipHandler("listCampaigns");
export const POST = createPartnershipHandler("createCampaign");

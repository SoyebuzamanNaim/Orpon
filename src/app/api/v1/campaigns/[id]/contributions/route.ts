import { createPartnershipHandler } from "@/server/partnerships";
export const GET = createPartnershipHandler("listContributions");
export const POST = createPartnershipHandler("createContribution");

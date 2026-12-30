import { createPartnershipHandler } from "@/server/partnerships";
export const GET = createPartnershipHandler("listPartnerships");
export const POST = createPartnershipHandler("createPartnership");

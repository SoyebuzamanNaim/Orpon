import { createEnhancementHandler } from "@/server/enhancements";
export const GET = createEnhancementHandler("listSponsorOffers");
export const POST = createEnhancementHandler("createSponsorOffer");

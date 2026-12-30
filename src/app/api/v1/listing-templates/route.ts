import { createEnhancementHandler } from "@/server/enhancements";
export const GET = createEnhancementHandler("listListingTemplates");
export const POST = createEnhancementHandler("createListingTemplate");

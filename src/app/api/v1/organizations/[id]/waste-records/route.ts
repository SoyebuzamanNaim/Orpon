import { createEnhancementHandler } from "@/server/enhancements";
export const GET = createEnhancementHandler("listWasteRecords");
export const POST = createEnhancementHandler("createWasteRecord");

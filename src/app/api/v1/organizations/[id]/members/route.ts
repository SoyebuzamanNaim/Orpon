import { createEnhancementHandler } from "@/server/enhancements";
export const GET = createEnhancementHandler("listMembers");
export const POST = createEnhancementHandler("inviteMember");

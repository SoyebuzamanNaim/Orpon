import { createCoordinationHandler } from "@/server/coordination";
export const GET = createCoordinationHandler("listConversations");
export const POST = createCoordinationHandler("createConversation");

import { createRescueHandler } from "@/server/rescue";
export const GET = createRescueHandler("listNeeds");
export const POST = createRescueHandler("createNeed");

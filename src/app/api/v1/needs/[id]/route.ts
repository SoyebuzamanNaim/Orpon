import { createRescueHandler } from "@/server/rescue";
export const GET = createRescueHandler("getNeed");
export const PATCH = createRescueHandler("updateNeed");

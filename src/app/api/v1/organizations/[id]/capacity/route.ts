import { createRescueHandler } from "@/server/rescue";
export const GET = createRescueHandler("getCapacity");
export const PATCH = createRescueHandler("updateCapacity");

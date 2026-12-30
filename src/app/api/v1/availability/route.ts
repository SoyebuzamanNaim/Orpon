import { createCoordinationHandler } from "@/server/coordination";
export const GET = createCoordinationHandler("listAvailability");
export const POST = createCoordinationHandler("createAvailability");

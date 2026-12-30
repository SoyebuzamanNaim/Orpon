import { createCoordinationHandler } from "@/server/coordination";
export const PATCH = createCoordinationHandler("updateAvailability");
export const DELETE = createCoordinationHandler("deleteAvailability");

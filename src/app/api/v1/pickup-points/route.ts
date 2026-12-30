import { createCoordinationHandler } from "@/server/coordination";
export const GET = createCoordinationHandler("listPickupPoints");
export const POST = createCoordinationHandler("createPickupPoint");

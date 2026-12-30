import { createCoordinationHandler } from "@/server/coordination";
export const GET = createCoordinationHandler("listMessages");
export const POST = createCoordinationHandler("createMessage");

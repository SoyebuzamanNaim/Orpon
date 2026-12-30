import { createCoordinationHandler } from "@/server/coordination";
export const GET = createCoordinationHandler("listRecurrences");
export const POST = createCoordinationHandler("createRecurrence");

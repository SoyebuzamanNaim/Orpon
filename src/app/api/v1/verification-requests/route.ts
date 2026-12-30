import { createFoundationHandler } from "@/server/foundation";
export const GET = createFoundationHandler("listVerifications");
export const POST = createFoundationHandler("createVerification");

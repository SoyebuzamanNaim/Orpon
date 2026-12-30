import { createRescueHandler } from "@/server/rescue";
export const GET = createRescueHandler("listClaims");
export const POST = createRescueHandler("createClaim");

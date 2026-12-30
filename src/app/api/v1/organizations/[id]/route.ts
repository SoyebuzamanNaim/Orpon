import { createFoundationHandler } from "@/server/foundation";
export const GET = createFoundationHandler("getOrganization");
export const PATCH = createFoundationHandler("updateOrganization");

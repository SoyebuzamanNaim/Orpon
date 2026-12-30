import { createFoundationHandler } from "@/server/foundation";
export const GET = createFoundationHandler("listOrganizations");
export const POST = createFoundationHandler("createOrganization");

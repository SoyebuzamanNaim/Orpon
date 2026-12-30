import { createFoundationHandler } from "@/server/foundation";
export const PATCH = createFoundationHandler("updateProfile");
import { createCompletionHandler } from "@/server/completion";
export const GET = createCompletionHandler("getProfile");

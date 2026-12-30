import { createRescueHandler } from "@/server/rescue";
export const GET = createRescueHandler("getDonation");
export const PATCH = createRescueHandler("updateDonation");

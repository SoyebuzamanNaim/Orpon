import { createRescueHandler } from "@/server/rescue";
export const GET = createRescueHandler("listDonations");
export const POST = createRescueHandler("createDonation");

import type { Metadata } from "next";
import { CampaignList } from "@/features/community/campaigns";

export const metadata: Metadata = {
  title: "Campaigns",
};

export default function Page() {
  return <CampaignList />;
}

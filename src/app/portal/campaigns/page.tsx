import { CampaignList } from "@/features/community/campaigns";

// PortalShell intentionally omits children while loading or unauthenticated.
export const instant = false;

export default function Page() {
  return <CampaignList workspace />;
}

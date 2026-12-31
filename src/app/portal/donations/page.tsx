import { ExploreDonations } from "@/features/rescue/listings/discovery";

// PortalShell intentionally omits children while loading or unauthenticated.
export const instant = false;

export default function DonationsPage() {
  return <ExploreDonations mine />;
}

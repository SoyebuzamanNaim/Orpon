import { DonationEditor } from "@/features/rescue/listings/editor";

// PortalShell intentionally omits children while loading or unauthenticated.
export const instant = false;

export default function NewDonationPage() {
  return <DonationEditor />;
}

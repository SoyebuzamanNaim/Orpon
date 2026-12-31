import { VerificationPage } from "@/features/foundation/verification";

// PortalShell intentionally omits children while loading or unauthenticated.
export const instant = false;

export default function Page() {
  return <VerificationPage />;
}

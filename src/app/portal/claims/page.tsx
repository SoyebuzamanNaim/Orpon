import { ClaimsList } from "@/features/rescue/operations/claims";

// PortalShell intentionally omits children while loading or unauthenticated.
export const instant = false;

export default function Page() {
  return <ClaimsList />;
}

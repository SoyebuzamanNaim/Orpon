import { CapacityManager } from "@/features/rescue/operations/capacity";

// PortalShell intentionally omits children while loading or unauthenticated.
export const instant = false;

export default function Page() {
  return <CapacityManager />;
}

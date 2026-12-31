import { Notifications } from "@/features/community/coordination";

// PortalShell intentionally omits children while loading or unauthenticated.
export const instant = false;

export default function Page() {
  return <Notifications />;
}

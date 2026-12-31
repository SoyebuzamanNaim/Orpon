import { Partnerships } from "@/features/community/partnerships";

// PortalShell intentionally omits children while loading or unauthenticated.
export const instant = false;

export default function Page() {
  return <Partnerships />;
}

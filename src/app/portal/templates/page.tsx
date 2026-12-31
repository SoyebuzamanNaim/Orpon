import { Templates } from "@/features/community/business";

// PortalShell intentionally omits children while loading or unauthenticated.
export const instant = false;

export default function Page() {
  return <Templates />;
}

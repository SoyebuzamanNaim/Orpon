import { Moderation } from "@/features/rescue/operations/moderation";

// PortalShell intentionally omits children while loading or unauthenticated.
export const instant = false;

export default function Page() {
  return <Moderation />;
}

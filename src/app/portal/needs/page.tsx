import { NeedBoard } from "@/features/rescue/operations/needs";

// PortalShell intentionally omits children while loading or unauthenticated.
export const instant = false;

export default function Page() {
  return <NeedBoard own />;
}

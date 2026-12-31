import type { Metadata } from "next";
import { WorkspaceOverview } from "@/features/foundation/workspace";

// PortalShell intentionally omits children while loading or unauthenticated.
export const instant = false;

export const metadata: Metadata = {
  title: "Workspace",
};

export default function PortalPage() {
  return <WorkspaceOverview />;
}

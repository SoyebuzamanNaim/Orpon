import type { Metadata } from "next";
import { WorkspaceOverview } from "@/features/foundation/workspace";

export const metadata: Metadata = {
  title: "Workspace",
};

export default function PortalPage() {
  return <WorkspaceOverview />;
}

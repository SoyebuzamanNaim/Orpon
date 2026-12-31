import { OrganizationEditor } from "@/features/foundation/organizations";

// PortalShell intentionally omits children while loading or unauthenticated.
export const instant = false;

export default function NewOrganizationPage() {
  return <OrganizationEditor />;
}

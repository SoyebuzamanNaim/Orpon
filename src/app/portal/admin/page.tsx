import { AdminPage } from "@/features/foundation/admin";

// PortalShell intentionally omits children while loading or unauthenticated.
export const instant = false;

export default function Page() {
  return <AdminPage />;
}

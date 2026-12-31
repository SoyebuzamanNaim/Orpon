import { ProfileForm } from "@/features/foundation/workspace";

// PortalShell intentionally omits children while loading or unauthenticated.
export const instant = false;

export default function ProfilePage() {
  return <ProfileForm />;
}

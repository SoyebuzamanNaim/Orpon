import { Suspense } from "react";
import { LoadingState } from "@/components/ui";
import { OrganizationEditor } from "@/features/foundation/organizations";

// PortalShell intentionally omits children while loading or unauthenticated.
export const instant = false;

type OrganizationPageProps = { params: Promise<{ id: string }> };

async function OrganizationProfile({ params }: OrganizationPageProps) {
  const { id } = await params;
  return <OrganizationEditor key={id} id={id} />;
}

export default function EditOrganizationPage({
  params,
}: OrganizationPageProps) {
  return (
    <Suspense fallback={<LoadingState />}>
      <OrganizationProfile params={params} />
    </Suspense>
  );
}

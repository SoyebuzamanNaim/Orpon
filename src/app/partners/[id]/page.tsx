import { Suspense } from "react";
import { LoadingState } from "@/components/ui";
import { OrganizationDetail } from "@/features/foundation/organizations";

type PartnerPageProps = { params: Promise<{ id: string }> };

async function PartnerDetails({ params }: PartnerPageProps) {
  const { id } = await params;
  return <OrganizationDetail key={id} id={id} />;
}

export default function PartnerPage({ params }: PartnerPageProps) {
  return (
    <Suspense fallback={<LoadingState />}>
      <PartnerDetails params={params} />
    </Suspense>
  );
}

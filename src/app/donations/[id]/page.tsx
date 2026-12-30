import { Suspense } from "react";
import { LoadingState } from "@/components/ui";
import { DonationDetail } from "@/features/rescue/listings/detail";
async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DonationDetail key={id} id={id} />;
}
export default function DonationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<LoadingState />}>
      <Detail params={params} />
    </Suspense>
  );
}

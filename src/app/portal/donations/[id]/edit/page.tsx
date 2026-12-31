import { Suspense } from "react";
import { LoadingState } from "@/components/ui";
import { DonationEditor } from "@/features/rescue/listings/editor";

// PortalShell intentionally omits children while loading or unauthenticated.
export const instant = false;

async function Editor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DonationEditor key={id} id={id} />;
}
export default function EditDonationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<LoadingState />}>
      <Editor params={params} />
    </Suspense>
  );
}

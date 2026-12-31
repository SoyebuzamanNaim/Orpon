import { Suspense } from "react";
import { LoadingState } from "@/components/ui";
import { Handover } from "@/features/rescue/operations/handover";

// PortalShell intentionally omits children while loading or unauthenticated.
export const instant = false;

type Props = { params: Promise<{ id: string }> };
async function Details({ params }: Props) {
  const { id } = await params;
  return <Handover key={id} id={id} />;
}
export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<LoadingState />}>
      <Details params={params} />
    </Suspense>
  );
}

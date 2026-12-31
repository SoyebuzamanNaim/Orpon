import { Suspense } from "react";
import { LoadingState } from "@/components/ui";
import { NeedEditor } from "@/features/rescue/operations/needs";

// PortalShell intentionally omits children while loading or unauthenticated.
export const instant = false;

type Props = { params: Promise<{ id: string }> };
async function Details({ params }: Props) {
  const { id } = await params;
  return <NeedEditor key={id} id={id} />;
}
export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<LoadingState />}>
      <Details params={params} />
    </Suspense>
  );
}

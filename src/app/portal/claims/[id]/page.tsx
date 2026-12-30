import { Suspense } from "react";
import { LoadingState } from "@/components/ui";
import { ClaimDetail } from "@/features/rescue/operations/claims";

type Props = { params: Promise<{ id: string }> };
async function Details({ params }: Props) {
  const { id } = await params;
  return <ClaimDetail key={id} id={id} />;
}
export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<LoadingState />}>
      <Details params={params} />
    </Suspense>
  );
}

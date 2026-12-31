import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingState } from "@/components/ui";
import { ExploreDonations } from "@/features/rescue/listings/discovery";
export const metadata: Metadata = { title: "Explore resources" };
export default function ExplorePage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <ExploreDonations />
    </Suspense>
  );
}

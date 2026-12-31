import type { Metadata } from "next";
import { ImpactPage } from "@/features/community/impact";

export const metadata: Metadata = {
  title: "Shared impact",
};

export default function Page() {
  return <ImpactPage />;
}

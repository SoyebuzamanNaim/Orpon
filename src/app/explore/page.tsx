import type { Metadata } from "next";
import { ExploreDonations } from "@/features/rescue/listings/discovery";
export const metadata: Metadata = { title: "Explore resources" };
export default function ExplorePage() {
  return <ExploreDonations />;
}

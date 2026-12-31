import type { Metadata } from "next";
import { NeedBoard } from "@/features/rescue/operations/needs";

export const metadata: Metadata = {
  title: "Community needs",
};

export default function Page() {
  return <NeedBoard />;
}

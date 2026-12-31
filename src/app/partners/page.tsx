import type { Metadata } from "next";
import { OrganizationDirectory } from "@/features/foundation/organizations";

export const metadata: Metadata = {
  title: "Partners",
};

export default function PartnersPage() {
  return <OrganizationDirectory />;
}

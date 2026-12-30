import { PortalShell } from "@/features/foundation/workspace";
import { Suspense } from "react";
import { LoadingState } from "@/components/ui";

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<LoadingState />}>
      <PortalShell>{children}</PortalShell>
    </Suspense>
  );
}

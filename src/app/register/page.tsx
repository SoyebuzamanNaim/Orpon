import type { Metadata } from "next";
import { AuthForm } from "@/features/foundation/auth";
import { policy } from "@/server/config/env";

export const metadata: Metadata = {
  title: "Create account",
};

export default function RegisterPage() {
  return <AuthForm register demoMode={policy.demoMode} />;
}

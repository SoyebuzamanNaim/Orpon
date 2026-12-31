import type { Metadata } from "next";
import { AuthForm } from "@/features/foundation/auth";

export const metadata: Metadata = {
  title: "Create account",
};

export default function RegisterPage() {
  return <AuthForm register />;
}

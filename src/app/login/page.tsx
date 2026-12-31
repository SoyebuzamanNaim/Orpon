import type { Metadata } from "next";
import { AuthForm } from "@/features/foundation/auth";

export const metadata: Metadata = {
  title: "Sign in",
};

export default function LoginPage() {
  return <AuthForm />;
}

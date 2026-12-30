import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Orpon",
  description: "Cross-sector partnerships for safe food rescue and resource redistribution. Synthetic demo only.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

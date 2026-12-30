import type { Metadata } from "next";
import Link from "next/link";
import { SessionProvider } from "@/lib/client/session";
import { AccountNavigation } from "@/features/foundation/workspace";
import { PwaControls } from "@/components/pwa-controls";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Orpon | Share resources. Build partnerships.",
    template: "%s | Orpon",
  },
  description:
    "A community platform for cross-sector partnerships, safe food rescue and resource sharing. Synthetic demonstration only.",
  appleWebApp: { capable: true, title: "Orpon", statusBarStyle: "default" },
  icons: { icon: "/icons/orpon-192.png", apple: "/icons/orpon-192.png" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <SessionProvider>
          <a href="#main-content" className="skip-link">
            Skip to content
          </a>
          <div className="demo-banner">
            Synthetic demonstration · No real food distribution
          </div>
          <header className="site-header">
            <Link href="/" className="wordmark" aria-label="Orpon home">
              orpon<span aria-hidden="true">✳</span>
            </Link>
            <nav aria-label="Main navigation" className="site-nav">
              <Link href="/explore">Explore</Link>
              <Link href="/needs">Needs</Link>
              <Link href="/partners">Partners</Link>
              <Link href="/campaigns">Campaigns</Link>
              <Link href="/docs">Docs</Link>
              <AccountNavigation />
            </nav>
          </header>
          <main id="main-content" className="site-main" tabIndex={-1}>
            {children}
          </main>
          <PwaControls />
          <footer className="site-footer">
            <div>
              <Link href="/" className="wordmark">
                orpon<span aria-hidden="true">✳</span>
              </Link>
              <p>Resources shared. Communities connected.</p>
            </div>
            <nav aria-label="Footer navigation">
              <Link href="/safety">Safety & privacy</Link>
              <Link href="/docs">Project docs</Link>
              <Link href="/impact">Shared impact</Link>
            </nav>
            <p className="footer-note">
              Built around SDG 17, target 17.17. Synthetic demonstration only.
            </p>
          </footer>
        </SessionProvider>
      </body>
    </html>
  );
}

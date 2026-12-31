import type { Metadata } from "next";
import Link from "next/link";
import localFont from "next/font/local";
import { SessionProvider } from "@/lib/client/session";
import { SiteHeader } from "@/components/site-header";
import { ConnectivityBanner, PwaControls } from "@/components/pwa-controls";
import "./globals.css";

const cantarell = localFont({
  src: "../../public/fonts/Cantarell-VF.otf",
  display: "swap",
  weight: "100 900",
  variable: "--font-orpon",
});

const displayFont = localFont({
  src: "../../public/fonts/NotoSerif-Display.ttf",
  display: "swap",
  weight: "100 900",
  variable: "--font-display",
  preload: false,
});

export const metadata: Metadata = {
  title: {
    default: "Orpon | Share resources. Build partnerships.",
    template: "%s | Orpon",
  },
  description:
    "A community platform for cross-sector partnerships, safe food rescue and resource sharing.",
  appleWebApp: { capable: true, title: "Orpon", statusBarStyle: "default" },
  icons: { icon: "/icons/orpon-192.png", apple: "/icons/orpon-192.png" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={displayFont.variable}>
      <body className={cantarell.className}>
        <SessionProvider>
          <a href="#main-content" className="skip-link">
            Skip to content
          </a>
          <SiteHeader />
          <main id="main-content" className="site-main" tabIndex={-1}>
            {children}
          </main>
          <ConnectivityBanner />
          <footer className="site-footer">
            <div>
              <Link href="/" className="wordmark">
                orpon<span aria-hidden="true">✳</span>
              </Link>
              <p>Surplus resources. Shared responsibility.</p>
            </div>
            <div className="footer-links">
              <nav aria-label="Footer navigation">
                <Link href="/safety">Safety & privacy</Link>
                <Link href="/docs">Project docs</Link>
                <Link href="/impact">Shared impact</Link>
              </nav>
              <PwaControls />
            </div>
            <p className="footer-note">
              Built around SDG 17, target 17.17.
            </p>
          </footer>
        </SessionProvider>
      </body>
    </html>
  );
}

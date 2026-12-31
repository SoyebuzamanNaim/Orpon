"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { AccountNavigation } from "@/features/foundation/workspace";

const sections = [
  { href: "/explore", label: "Find resources" },
  { href: "/needs", label: "Community needs" },
  { href: "/partners", label: "Partners" },
  { href: "/campaigns", label: "Campaigns" },
];

export function SiteHeader() {
  return (
    <Suspense fallback={<HeaderNavigation path="" />}>
      <PathNavigation />
    </Suspense>
  );
}

function PathNavigation() {
  const path = usePathname();
  return <HeaderNavigation key={path} path={path} />;
}

function HeaderNavigation({ path }: { path: string }) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  return (
    <header
      className="site-header"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          setOpen(false);
          toggle.current?.focus();
        }
      }}
    >
      <Link href="/" className="wordmark" aria-label="Orpon home">
        orpon<span aria-hidden="true">✳</span>
      </Link>
      <button
        ref={toggle}
        type="button"
        className="site-menu-toggle"
        aria-expanded={open}
        aria-controls="main-navigation"
        onClick={() => setOpen((value) => !value)}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d={open ? "m6 6 12 12M6 18 18 6" : "M4 6h16M4 12h16M4 18h16"}
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
        Menu
      </button>
      <nav
        id="main-navigation"
        aria-label="Main navigation"
        className="site-nav"
        data-open={open}
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest("a"))
            setOpen(false);
        }}
      >
        {sections.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            aria-current={
              path === href || path.startsWith(`${href}/`) ? "page" : undefined
            }
          >
            {label}
          </Link>
        ))}
        <AccountNavigation path={path} />
        <Link href="/portal/donations/new" className="button">
          Share surplus
        </Link>
      </nav>
    </header>
  );
}

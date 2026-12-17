"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import ThemeToggle from "@/app/_components/ThemeToggle";

const BUSINESS_LINKS = [
  { label: "Features", href: "#features" },
  { label: "Pricing", href: "#pricing" },
  { label: "Managed by Xpacy", href: "#managed" },
  { label: "Book a stay", href: "/listings" },
];

export default function BusinessHeader({ isLoggedIn = false }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#0B1C31]/95 text-white backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Left brand: Xpacy FOR BUSINESS */}
        <Link href="/business" className="flex shrink-0 items-center gap-2.5">
          <img
            src="/logo-1.png"
            alt="Xpacy Logo"
            className="h-7 w-auto object-contain"
          />
          <span className="h-4 w-px bg-white/25" aria-hidden="true" />
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#C8A46B]">
            For Business
          </span>
        </Link>

        {/* Center anchor & marketplace nav */}
        <nav
          aria-label="Xpacy For Business Navigation"
          className="hidden !bg-transparent lg:flex lg:items-center lg:gap-7"
        >
          {BUSINESS_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-xs font-medium text-slate-300 transition-colors hover:text-white"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Right actions */}
        <div className="flex items-center gap-2.5">
          <ThemeToggle className="!h-9 !w-9 !border-white/15 !bg-white/10 !text-white hover:!bg-white/20" />
          <Link
            href={isLoggedIn ? "/dashboard" : "/auth/log-in"}
            className="hidden text-xs font-semibold text-slate-200 transition-colors hover:text-white sm:inline-flex"
          >
            {isLoggedIn ? "Dashboard" : "Sign in"}
          </Link>
          <Link
            href="/contact"
            className="hidden rounded-full bg-[#C8A46B] px-4 py-2 text-xs font-bold text-[#0B1C31] transition hover:bg-[#d6b680] sm:inline-flex"
          >
            Book a demo
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Close business menu" : "Open business menu"}
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white transition hover:bg-white/20 lg:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="border-t border-white/10 bg-[#0B1C31] px-4 py-4 lg:hidden">
          <nav className="flex flex-col gap-1 !bg-transparent">
            {BUSINESS_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="mt-3 flex flex-col gap-2 border-t border-white/10 pt-3">
            <Link
              href={isLoggedIn ? "/dashboard" : "/auth/log-in"}
              onClick={() => setMobileOpen(false)}
              className="inline-flex w-full items-center justify-center rounded-full border border-white/20 py-2 text-xs font-semibold text-white transition hover:bg-white/10"
            >
              {isLoggedIn ? "Go to Dashboard" : "Sign in"}
            </Link>
            <Link
              href="/contact"
              onClick={() => setMobileOpen(false)}
              className="inline-flex w-full items-center justify-center rounded-full bg-[#C8A46B] py-2 text-xs font-bold text-[#0B1C31] transition hover:bg-[#d6b680]"
            >
              Book a demo
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

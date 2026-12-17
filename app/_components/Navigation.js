"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Armchair, ChevronDown, Home } from "lucide-react";
import {
  getPublicNavigationLinks,
  getServiceNavigationItems,
  isPublicNavigationLinkActive,
} from "@/app/_lib/public-navigation";

export default function Navigation({ children, isLoggedIn = false }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const orgId = searchParams.get("organizationId");
  const currentType = searchParams.get("type") || "";
  const links = getPublicNavigationLinks(orgId, isLoggedIn);
  const serviceItems = getServiceNavigationItems(orgId);

  const [servicesOpen, setServicesOpen] = useState(false);
  const dropdownRef = useRef(null);

  const isServicesActive = serviceItems.some((item) =>
    isPublicNavigationLinkActive(pathname, item.href, currentType)
  );

  useEffect(() => {
    setServicesOpen(false);
  }, [pathname, currentType]);

  useEffect(() => {
    if (!servicesOpen) return;
    const handleOutsideClick = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setServicesOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setServicesOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [servicesOpen]);

  return (
    <nav aria-label="Main Navigation" className="!bg-transparent">
      <ul className="flex items-center gap-2 xl:gap-5">
        {links.map(({ label, href }) => {
          const active = isPublicNavigationLinkActive(pathname, href, currentType);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex items-center border-b-2 px-2 py-2 text-[14px] transition-colors ${
                  active
                    ? "border-[#B8925A] font-semibold text-ink"
                    : "border-transparent font-medium text-mute hover:text-ink"
                }`}
              >
                {label}
              </Link>
            </li>
          );
        })}

        <li ref={dropdownRef} className="relative">
          <button
            type="button"
            onClick={() => setServicesOpen((prev) => !prev)}
            aria-expanded={servicesOpen}
            aria-haspopup="menu"
            className={`inline-flex cursor-pointer items-center gap-1 border-b-2 px-2 py-2 text-[14px] transition-colors ${
              isServicesActive || servicesOpen
                ? "border-[#B8925A] font-semibold text-ink"
                : "border-transparent font-medium text-mute hover:text-ink"
            }`}
          >
            <span>Services</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-150 ${
                servicesOpen ? "rotate-180" : ""
              }`}
              aria-hidden="true"
            />
          </button>

          {servicesOpen && (
            <div
              role="menu"
              className="absolute left-0 top-full z-[60] mt-2 w-[360px] rounded-2xl border border-line bg-card p-2 shadow-xl"
            >
              <div className="flex flex-col gap-1">
                {serviceItems.map((item) => {
                  const active = isPublicNavigationLinkActive(pathname, item.href, currentType);
                  const Icon = item.id === "interior-design" ? Armchair : Home;
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      role="menuitem"
                      onClick={() => setServicesOpen(false)}
                      className={`flex items-start gap-3 rounded-xl p-3 transition-colors ${
                        active
                          ? "bg-soft text-ink"
                          : "hover:bg-soft/80 text-ink"
                      }`}
                    >
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink">
                          {item.label}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-mute">
                          {item.description}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </li>
      </ul>
      {children}
    </nav>
  );
}

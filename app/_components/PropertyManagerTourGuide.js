"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
    ArrowRight,
    Building2,
    CalendarCheck,
    ChevronLeft,
    ChevronRight,
    Compass,
    CreditCard,
    FileText,
    HelpCircle,
    LayoutDashboard,
    PlayCircle,
    UserPlus,
    Users,
    Wrench,
    X,
} from "lucide-react";

const TOUR_STORAGE_KEY = "xpacy-pm-tour-completed-v1";
const OVERVIEW_PATH = "/dashboard/property-manager/overview";
const POPOVER_WIDTH = 360;
const VIEWPORT_MARGIN = 16;

const TOUR_STEPS = [
    {
        id: "welcome",
        selector: null,
        title: "Welcome to your Property Manager Console",
        description:
            "Take a quick 1-minute tour to learn where to track properties, manage tenants and leases, coordinate maintenance, and jump between sections effortlessly.",
        quickHref: null,
    },
    {
        id: "sidebar",
        selector: '[data-tour="pm-sidebar"]',
        title: "Workspace Navigation",
        description:
            "Use this sidebar to move across every area of your portfolio — properties, tenants, leases, bookings, maintenance, payments, and reports. You can collapse or expand it anytime from the top button.",
        quickHref: null,
    },
    {
        id: "hero",
        selector: '[data-tour="pm-hero"]',
        title: "Live Portfolio Metrics & Quick Actions",
        description:
            "Monitor real-time KPIs including total properties, occupied and vacant units, occupancy rate, active bookings, and open maintenance — plus quick buttons to share listings, manage services, or invite staff.",
        quickHref: null,
    },
    {
        id: "properties",
        selector: '[data-tour="pm-nav-properties"]',
        title: "My Properties, Buildings & Units",
        description:
            "Add and manage properties, organize buildings and units, upload media, and publish or update listings from here.",
        quickHref: "/dashboard/property-manager/properties",
    },
    {
        id: "tenants",
        selector: '[data-tour="pm-nav-tenants"]',
        title: "Tenants, Leases & Bookings",
        description:
            "Review tenant profiles, track active leases, manage shortlet or rental bookings, and handle check-ins in one connected workflow.",
        quickHref: "/dashboard/property-manager/tenants",
    },
    {
        id: "maintenance",
        selector: '[data-tour="pm-nav-maintenance"]',
        title: "Maintenance, Inspections & Services",
        description:
            "Respond to work orders, schedule inspections, coordinate housekeeping and vendors, and track service requests from open to resolved.",
        quickHref: "/dashboard/property-manager/maintenance",
    },
    {
        id: "summaries",
        selector: '[data-tour="pm-summaries"]',
        title: "Occupancy & Operations Summaries",
        description:
            "Spot bottlenecks at a glance with the Units & Occupancy progress bar and the live breakdown for listings, active bookings, and open maintenance requests.",
        quickHref: null,
    },
    {
        id: "help-fab",
        selector: '[data-tour="pm-help-fab"]',
        title: "Need Help Anytime?",
        description:
            "Whenever you need a refresher or want to jump directly to a section, click this floating Guide button to restart the tour or use quick navigation shortcuts.",
        quickHref: null,
    },
];

const QUICK_NAV_ITEMS = [
    {
        label: "Dashboard Overview",
        description: "KPIs, occupancy & recent activity",
        href: "/dashboard/property-manager/overview",
        icon: LayoutDashboard,
    },
    {
        label: "My Properties",
        description: "Properties, buildings, units & listings",
        href: "/dashboard/property-manager/properties",
        icon: Building2,
    },
    {
        label: "Tenants",
        description: "Resident profiles & tenancy details",
        href: "/dashboard/property-manager/tenants",
        icon: Users,
    },
    {
        label: "Leases",
        description: "Active agreements & lease creation",
        href: "/dashboard/property-manager/leases",
        icon: FileText,
    },
    {
        label: "Bookings",
        description: "Reservations, check-ins & invoices",
        href: "/dashboard/property-manager/bookings",
        icon: CalendarCheck,
    },
    {
        label: "Maintenance & Services",
        description: "Work orders, repairs & service tickets",
        href: "/dashboard/property-manager/maintenance",
        icon: Wrench,
    },
    {
        label: "Payments & Rents",
        description: "Invoices, rent tracking & collections",
        href: "/dashboard/property-manager/payments",
        icon: CreditCard,
    },
    {
        label: "Invite Staff",
        description: "Add team members to your workspace",
        href: "/property-manager/invite-staff",
        icon: UserPlus,
    },
];

function getVisibleRect(selector) {
    if (!selector || typeof document === "undefined") return null;
    const el = document.querySelector(selector);
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
        top: rect.top,
        left: rect.left,
        right: rect.right,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
    };
}

function getPopoverPositionStyle(targetRect, estimatedHeight = 250) {
    if (typeof window === "undefined") return null;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    if (!targetRect || vw < 640) {
        return {
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            width: `${Math.min(POPOVER_WIDTH, vw - VIEWPORT_MARGIN * 2)}px`,
        };
    }

    const cardWidth = Math.min(POPOVER_WIDTH, vw - VIEWPORT_MARGIN * 2);
    const gap = 14;
    const clampLeft = (val) =>
        Math.max(VIEWPORT_MARGIN, Math.min(val, vw - cardWidth - VIEWPORT_MARGIN));
    const clampTop = (val) =>
        Math.max(VIEWPORT_MARGIN, Math.min(val, vh - estimatedHeight - VIEWPORT_MARGIN));

    // Prefer right side (works cleanly for sidebar items)
    if (targetRect.right + gap + cardWidth <= vw - VIEWPORT_MARGIN) {
        return {
            top: `${clampTop(targetRect.top + targetRect.height / 2 - estimatedHeight / 2)}px`,
            left: `${targetRect.right + gap}px`,
            width: `${cardWidth}px`,
        };
    }

    // Try below
    if (targetRect.bottom + gap + estimatedHeight <= vh - VIEWPORT_MARGIN) {
        return {
            top: `${targetRect.bottom + gap}px`,
            left: `${clampLeft(targetRect.left + targetRect.width / 2 - cardWidth / 2)}px`,
            width: `${cardWidth}px`,
        };
    }

    // Try above
    if (targetRect.top - gap - estimatedHeight >= VIEWPORT_MARGIN) {
        return {
            top: `${Math.max(VIEWPORT_MARGIN, targetRect.top - gap - estimatedHeight)}px`,
            left: `${clampLeft(targetRect.left + targetRect.width / 2 - cardWidth / 2)}px`,
            width: `${cardWidth}px`,
        };
    }

    // Fallback to left side
    if (targetRect.left - gap - cardWidth >= VIEWPORT_MARGIN) {
        return {
            top: `${clampTop(targetRect.top + targetRect.height / 2 - estimatedHeight / 2)}px`,
            left: `${targetRect.left - gap - cardWidth}px`,
            width: `${cardWidth}px`,
        };
    }

    return {
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        width: `${cardWidth}px`,
    };
}

export default function PropertyManagerTourGuide() {
    const pathname = usePathname();
    const router = useRouter();
    const [mounted, setMounted] = useState(false);
    const [tourOpen, setTourOpen] = useState(false);
    const [stepIndex, setStepIndex] = useState(0);
    const [menuOpen, setMenuOpen] = useState(false);
    const [targetRect, setTargetRect] = useState(null);
    const [popoverHeight, setPopoverHeight] = useState(250);
    const menuContainerRef = useRef(null);
    const popoverRef = useRef(null);

    const currentStep = TOUR_STEPS[stepIndex] || TOUR_STEPS[0];
    const isFirstStep = stepIndex === 0;
    const isLastStep = stepIndex === TOUR_STEPS.length - 1;
    const progressPct = ((stepIndex + 1) / TOUR_STEPS.length) * 100;

    const markTourComplete = useCallback(() => {
        try {
            window.localStorage.setItem(TOUR_STORAGE_KEY, "1");
        } catch {
            // ignore storage errors
        }
    }, []);

    const closeTour = useCallback(() => {
        markTourComplete();
        setTourOpen(false);
    }, [markTourComplete]);

    const startTour = useCallback(() => {
        setMenuOpen(false);
        setStepIndex(0);
        setTargetRect(null);
        setTourOpen(true);
        if (pathname !== OVERVIEW_PATH) {
            router.push(OVERVIEW_PATH);
        }
    }, [pathname, router]);

    useEffect(() => {
        setMounted(true);
    }, []);

    // Auto-launch once for first-time Property Manager visitors on the overview page
    useEffect(() => {
        if (!mounted || pathname !== OVERVIEW_PATH) return;
        let completed = false;
        try {
            completed = window.localStorage.getItem(TOUR_STORAGE_KEY) === "1";
        } catch {
            completed = true;
        }
        if (completed) return;

        const timer = window.setTimeout(() => {
            setStepIndex(0);
            setTourOpen(true);
        }, 500);

        return () => window.clearTimeout(timer);
    }, [mounted, pathname]);

    // Measure and track spotlight target rect while tour is open
    useEffect(() => {
        if (!tourOpen || !mounted) {
            setTargetRect(null);
            return;
        }

        const selector = currentStep?.selector;
        if (!selector) {
            setTargetRect(null);
            return;
        }

        const measure = () => {
            setTargetRect(getVisibleRect(selector));
        };

        const el = document.querySelector(selector);
        if (el) {
            const rect = el.getBoundingClientRect();
            const isOutOfView =
                rect.width > 0 &&
                rect.height > 0 &&
                (rect.top < 0 || rect.bottom > window.innerHeight);
            if (isOutOfView) {
                el.scrollIntoView({
                    behavior: "smooth",
                    block: "center",
                    inline: "nearest",
                });
            }
        }

        const rafId = window.requestAnimationFrame(measure);
        const settleTimer = window.setTimeout(measure, 280);

        window.addEventListener("resize", measure);
        window.addEventListener("scroll", measure, true);

        return () => {
            window.cancelAnimationFrame(rafId);
            window.clearTimeout(settleTimer);
            window.removeEventListener("resize", measure);
            window.removeEventListener("scroll", measure, true);
        };
    }, [tourOpen, mounted, stepIndex, currentStep, pathname]);

    // Track popover card height for accurate clamping
    useEffect(() => {
        if (!tourOpen || !popoverRef.current) return;
        const height = popoverRef.current.getBoundingClientRect().height;
        if (height > 0) setPopoverHeight(height);
    }, [tourOpen, stepIndex, targetRect]);

    // Keyboard controls for tour overlay
    useEffect(() => {
        if (!tourOpen) return;

        const onKeyDown = (event) => {
            if (event.key === "Escape") {
                closeTour();
            } else if (event.key === "ArrowRight") {
                event.preventDefault();
                if (stepIndex >= TOUR_STEPS.length - 1) {
                    closeTour();
                } else {
                    setStepIndex((prev) => Math.min(prev + 1, TOUR_STEPS.length - 1));
                }
            } else if (event.key === "ArrowLeft") {
                event.preventDefault();
                setStepIndex((prev) => Math.max(prev - 1, 0));
            }
        };

        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [tourOpen, stepIndex, closeTour]);

    // Close quick-help popover on outside click or Escape
    useEffect(() => {
        if (!menuOpen) return;

        const onMouseDown = (event) => {
            if (
                menuContainerRef.current &&
                !menuContainerRef.current.contains(event.target)
            ) {
                setMenuOpen(false);
            }
        };

        const onKeyDown = (event) => {
            if (event.key === "Escape") {
                setMenuOpen(false);
            }
        };

        document.addEventListener("mousedown", onMouseDown);
        window.addEventListener("keydown", onKeyDown);
        return () => {
            document.removeEventListener("mousedown", onMouseDown);
            window.removeEventListener("keydown", onKeyDown);
        };
    }, [menuOpen]);

    const spotlightStyle = targetRect
        ? {
              top: `${Math.max(4, targetRect.top - 6)}px`,
              left: `${Math.max(4, targetRect.left - 6)}px`,
              width: `${targetRect.width + 12}px`,
              height: `${targetRect.height + 12}px`,
              boxShadow: "0 0 0 9999px rgba(15, 23, 42, 0.68)",
          }
        : null;

    const popoverStyle = getPopoverPositionStyle(targetRect, popoverHeight);

    return (
        <>
            {/* Floating Navigation Help Button & Popover */}
            <div ref={menuContainerRef} className="fixed bottom-5 right-5 z-40">
                {menuOpen && (
                    <div
                        role="dialog"
                        aria-label="Property manager navigation guide"
                        className="mb-3 w-80 max-w-[calc(100vw-2.5rem)] overflow-hidden rounded-2xl border border-line bg-card text-ink shadow-2xl shadow-black/20"
                    >
                        <div className="flex items-start justify-between gap-3 border-b border-line bg-soft/40 px-4 py-3.5">
                            <div className="min-w-0">
                                <p className="font-sans text-[14.5px] font-bold text-ink">
                                    Navigation Guide
                                </p>
                                <p className="mt-0.5 font-mono text-[11.5px] text-mute">
                                    Quick help &amp; dashboard walkthrough
                                </p>
                            </div>
                            <button
                                type="button"
                                aria-label="Close navigation guide"
                                onClick={() => setMenuOpen(false)}
                                className="cursor-pointer rounded-lg p-1 text-mute transition-colors hover:bg-soft hover:text-ink"
                            >
                                <X className="h-4 w-4" aria-hidden="true" />
                            </button>
                        </div>

                        <div className="p-3">
                            <button
                                type="button"
                                onClick={startTour}
                                className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl bg-side px-3.5 py-2.5 text-left text-white transition-colors hover:bg-side-active"
                            >
                                <span className="flex items-center gap-2.5">
                                    <PlayCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                                    <span className="font-sans text-[13px] font-semibold">
                                        Start Guided Tour
                                    </span>
                                </span>
                                <ChevronRight className="h-4 w-4 shrink-0 text-white/80" aria-hidden="true" />
                            </button>
                        </div>

                        <div className="max-h-64 overflow-y-auto px-3 pb-3">
                            <p className="mb-1.5 px-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-mute">
                                Quick Jump
                            </p>
                            <div className="flex flex-col gap-1">
                                {QUICK_NAV_ITEMS.map((item) => {
                                    const Icon = item.icon;
                                    const isActive = pathname === item.href;
                                    return (
                                        <Link
                                            key={item.href}
                                            href={item.href}
                                            onClick={() => setMenuOpen(false)}
                                            className={`flex items-center gap-3 rounded-xl border px-3 py-2 transition-colors ${
                                                isActive
                                                    ? "border-side-active/40 bg-soft text-ink"
                                                    : "border-transparent hover:bg-soft/60"
                                            }`}
                                        >
                                            <span
                                                className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                                                    isActive
                                                        ? "bg-side-active text-white"
                                                        : "bg-soft text-mute"
                                                }`}
                                            >
                                                <Icon className="h-4 w-4" aria-hidden="true" />
                                            </span>
                                            <span className="min-w-0 flex-1">
                                                <span className="block truncate font-sans text-[13px] font-semibold text-ink">
                                                    {item.label}
                                                </span>
                                                <span className="block truncate font-mono text-[10.5px] text-mute">
                                                    {item.description}
                                                </span>
                                            </span>
                                        </Link>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="border-t border-line bg-soft/30 px-4 py-2.5">
                            <Link
                                href="/contact"
                                onClick={() => setMenuOpen(false)}
                                className="inline-flex items-center gap-1.5 font-mono text-[11.5px] font-medium text-side-active underline-offset-4 transition-colors hover:underline"
                            >
                                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Need more help? Contact Support</span>
                            </Link>
                        </div>
                    </div>
                )}

                <button
                    type="button"
                    data-tour="pm-help-fab"
                    aria-expanded={menuOpen}
                    aria-label="Navigation guide and tour"
                    onClick={() => setMenuOpen((prev) => !prev)}
                    className="ml-auto inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full border border-white/15 bg-side px-4 text-white shadow-xl shadow-black/25 transition-colors hover:bg-side-active"
                >
                    <Compass className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span className="hidden font-sans text-[13px] font-semibold sm:inline">
                        Guide
                    </span>
                </button>
            </div>

            {/* Guided Tour Spotlight Overlay */}
            {mounted &&
                tourOpen &&
                createPortal(
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="pm-tour-title"
                        className="fixed inset-0 z-50"
                    >
                        {/* Backdrop / spotlight cutout */}
                        {spotlightStyle ? (
                            <>
                                <div
                                    aria-hidden="true"
                                    className="fixed inset-0 z-50"
                                />
                                <div
                                    aria-hidden="true"
                                    style={spotlightStyle}
                                    className="pointer-events-none fixed z-50 rounded-xl border-2 border-side-active transition-all duration-200"
                                />
                            </>
                        ) : (
                            <div
                                aria-hidden="true"
                                className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px]"
                            />
                        )}

                        {/* Popover Card */}
                        <div
                            ref={popoverRef}
                            style={popoverStyle || undefined}
                            className="fixed z-[60] max-w-[calc(100vw-2rem)] rounded-2xl border border-line bg-card p-5 text-ink shadow-2xl shadow-black/30 transition-all duration-200"
                        >
                            <div className="flex items-center justify-between gap-3">
                                <span className="inline-flex rounded-full border border-line bg-soft px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-mute">
                                    Step {stepIndex + 1} of {TOUR_STEPS.length}
                                </span>
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={closeTour}
                                        className="cursor-pointer rounded-md px-2 py-1 font-mono text-[11px] font-medium text-mute transition-colors hover:bg-soft hover:text-ink"
                                    >
                                        Skip tour
                                    </button>
                                    <button
                                        type="button"
                                        aria-label="Close tour"
                                        onClick={closeTour}
                                        className="cursor-pointer rounded-lg p-1 text-mute transition-colors hover:bg-soft hover:text-ink"
                                    >
                                        <X className="h-4 w-4" aria-hidden="true" />
                                    </button>
                                </div>
                            </div>

                            {/* Progress bar */}
                            <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-soft">
                                <div
                                    className="h-full rounded-full bg-side-active transition-all duration-300"
                                    style={{ width: `${progressPct}%` }}
                                />
                            </div>

                            <div className="mt-4 space-y-2">
                                <h2
                                    id="pm-tour-title"
                                    className="font-sans text-[16px] font-bold leading-snug text-ink"
                                >
                                    {currentStep.title}
                                </h2>
                                <p className="font-mono text-[12.5px] leading-6 text-mute">
                                    {currentStep.description}
                                </p>
                            </div>

                            {currentStep.quickHref && (
                                <div className="mt-3">
                                    <Link
                                        href={currentStep.quickHref}
                                        onClick={closeTour}
                                        className="inline-flex items-center gap-1.5 font-mono text-[11.5px] font-semibold text-side-active underline-offset-4 transition-colors hover:underline"
                                    >
                                        <span>Open section</span>
                                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                                    </Link>
                                </div>
                            )}

                            <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
                                {/* Step indicator dots */}
                                <div className="flex items-center gap-1.5">
                                    {TOUR_STEPS.map((step, idx) => (
                                        <button
                                            key={step.id}
                                            type="button"
                                            aria-label={`Go to step ${idx + 1}: ${step.title}`}
                                            onClick={() => setStepIndex(idx)}
                                            className={`h-2 cursor-pointer rounded-full transition-all ${
                                                idx === stepIndex
                                                    ? "w-5 bg-side-active"
                                                    : "w-2 bg-line hover:bg-mute"
                                            }`}
                                        />
                                    ))}
                                </div>

                                <div className="flex items-center gap-2">
                                    {!isFirstStep && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setStepIndex((prev) =>
                                                    Math.max(prev - 1, 0)
                                                )
                                            }
                                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-soft px-3 py-1.5 font-mono text-[12px] font-medium text-ink transition-colors hover:bg-canvas"
                                        >
                                            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                                            Back
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (isLastStep) {
                                                closeTour();
                                            } else {
                                                setStepIndex((prev) =>
                                                    Math.min(prev + 1, TOUR_STEPS.length - 1)
                                                );
                                            }
                                        }}
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-side-active px-3.5 py-1.5 font-mono text-[12px] font-semibold text-white transition-opacity hover:opacity-90"
                                    >
                                        {isLastStep ? "Finish tour" : "Next"}
                                        {!isLastStep && (
                                            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                                        )}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}
        </>
    );
}

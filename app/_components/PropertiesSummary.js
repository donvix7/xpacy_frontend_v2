import Link from "next/link";
import {
    ArrowUpRight,
    Building2,
    CheckCircle2,
    Home,
    KeyRound,
    Star,
} from "lucide-react";

export default function PropertiesSummary({
    properties = [],
    totalProperties,
    showHeading = true,
    actionHref,
}) {
    const list = Array.isArray(properties) ? properties.filter(Boolean) : [];
    const total = Number(totalProperties ?? list.length);

    const counts = {
        shortlet: list.filter(
            (p) => String(p.property_status || "").toLowerCase() === "shortlet"
        ).length,
        rented: list.filter(
            (p) => String(p.property_status || "").toLowerCase() === "rent"
        ).length,
        featured: list.filter(
            (p) => Boolean(p.featured || p.isFeatured || p.is_featured)
        ).length,
        available: list.filter((p) =>
            ["active", "available", "vacant"].includes(
                String(p.availability_status || "").toLowerCase()
            )
        ).length,
    };

    const occupied = counts.rented + counts.shortlet;
    const occupancy =
        total > 0
            ? Math.min(100, Math.max(0, Math.round((occupied / total) * 100)))
            : 0;
    const share = (n) => (total > 0 ? Math.round((n / total) * 100) : 0);

    const items = [
        {
            label: "Total Properties",
            value: total,
            hint: "Properties in your portfolio",
            meta: `${occupancy}% occupied`,
            icon: Building2,
            badgeClass:
                "bg-primary-100 text-primary-700 dark:bg-primary-950/40 dark:text-primary-300",
        },
        {
            label: "Available",
            value: counts.available,
            hint: "Ready for rent or booking",
            meta: `${share(counts.available)}%`,
            icon: CheckCircle2,
            badgeClass:
                "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
        },
        {
            label: "Rented",
            value: counts.rented,
            hint: "Currently leased properties",
            meta: `${share(counts.rented)}%`,
            icon: KeyRound,
            badgeClass:
                "bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300",
        },
        {
            label: "Shortlet",
            value: counts.shortlet,
            hint: "Short-stay portfolio units",
            meta: `${share(counts.shortlet)}%`,
            icon: Home,
            badgeClass:
                "bg-violet-100 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300",
        },
        {
            label: "Featured",
            value: counts.featured,
            hint: "Highlighted across listings",
            meta: `${share(counts.featured)}%`,
            icon: Star,
            badgeClass:
                "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
        },
    ];

    return (
        <div className="flex flex-col gap-4">
            {showHeading && (
                <div className="flex items-center justify-between text-xs font-medium">
                    <span className="font-semibold uppercase tracking-wider text-mute">
                        Portfolio
                    </span>
                    <span className="font-mono font-bold text-ink">
                        {occupancy}% occupied
                    </span>
                </div>
            )}

            <div className="flex flex-col divide-y divide-line">
                {items.map((item) => {
                    const Icon = item.icon;
                    return (
                        <div
                            key={item.label}
                            className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                        >
                            <div className="flex min-w-0 items-center gap-3">
                                <div
                                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.badgeClass}`}
                                >
                                    <Icon className="h-5 w-5" aria-hidden="true" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold text-ink">
                                        {item.label}
                                    </p>
                                    <p className="truncate text-xs text-mute">
                                        {item.hint}
                                    </p>
                                </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-3">
                                <span className="font-mono text-xl font-bold tabular-nums text-ink">
                                    {item.value.toLocaleString()}
                                </span>
                                {actionHref ? (
                                    <Link
                                        href={actionHref}
                                        className="inline-flex items-center gap-1 rounded-lg border border-line bg-soft/50 px-2.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary"
                                    >
                                        <span>{item.meta}</span>
                                        <ArrowUpRight className="h-3.5 w-3.5" />
                                    </Link>
                                ) : (
                                    <span className="inline-flex items-center rounded-lg border border-line bg-soft/50 px-2.5 py-1.5 font-mono text-xs font-semibold tabular-nums text-mute">
                                        {item.meta}
                                    </span>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

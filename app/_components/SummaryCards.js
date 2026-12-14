import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getSummaryVisual } from "./summaryVisuals";

export default function SummaryCards({ cards = [], title = "Key metrics" }) {
    if (cards.length === 0) return null;

    return (
        <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-line bg-card p-4 sm:p-6">
            {title && (
                <div className="flex items-center justify-between gap-3">
                    <h2 className="min-w-0 truncate text-lg font-semibold text-ink">
                        {title}
                    </h2>
                    <span className="shrink-0 font-mono text-xs font-medium text-mute">
                        {cards.length} {cards.length === 1 ? "metric" : "metrics"}
                    </span>
                </div>
            )}

            <div className="flex flex-col divide-y divide-line">
                {cards.map((item, index) => {
                    const label = item.title || item.label;
                    const value = item.count ?? item.value;
                    const displayValue =
                        typeof value === "number"
                            ? value.toLocaleString()
                            : value ?? "—";

                    const visual = getSummaryVisual(label);
                    const resolvedIcon = visual?.icon || item.icon;
                    const resolvedIconBg =
                        visual?.background ||
                        item.iconBackground ||
                        item.bgColor ||
                        item.color ||
                        "bg-soft";

                    return (
                        <div
                            key={label || index}
                            className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                        >
                            <div className="flex min-w-0 items-center gap-3">
                                {resolvedIcon && (
                                    <div
                                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${resolvedIconBg}`}
                                        aria-hidden="true"
                                    >
                                        {resolvedIcon}
                                    </div>
                                )}
                                <div className="min-w-0">
                                    <p className="truncate text-sm font-semibold text-ink">
                                        {label}
                                    </p>
                                    {item.meta ? (
                                        <p className="truncate text-xs text-mute">
                                            {item.meta}
                                        </p>
                                    ) : null}
                                </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-3">
                                <span className="font-mono text-xl font-bold tabular-nums text-ink">
                                    {displayValue}
                                </span>
                                {item.href ? (
                                    <Link
                                        href={item.href}
                                        className="inline-flex items-center gap-1 rounded-lg border border-line bg-soft/50 px-2.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary"
                                    >
                                        <span>{item.cta || "View"}</span>
                                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                                    </Link>
                                ) : null}
                            </div>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}

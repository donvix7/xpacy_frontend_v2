import Link from "next/link";
import {
    ArrowUpRight,
    CheckCircle2,
    Clock,
    Timer,
    Users,
    Wrench,
    XCircle,
} from "lucide-react";

const getServiceStatus = (service) =>
    String(service?.service_status || service?.status || "").trim().toLowerCase();

export default function ServicesSummary({
    services = [],
    serviceProviders,
    showHeading = true,
    actionHref,
}) {
    const serviceList = Array.isArray(services) ? services.filter(Boolean) : [];
    const hasProviders = Array.isArray(serviceProviders);
    const providers = hasProviders ? serviceProviders.filter(Boolean) : [];

    const counts = {
        total: serviceList.length,
        pending: serviceList.filter((s) =>
            ["pending", "open", "new", "submitted", "requested"].includes(
                getServiceStatus(s)
            )
        ).length,
        inProgress: serviceList.filter((s) =>
            [
                "in_progress",
                "in-progress",
                "in progress",
                "inprogress",
                "assigned",
                "scheduled",
                "ongoing",
                "active",
            ].includes(getServiceStatus(s))
        ).length,
        completed: serviceList.filter((s) =>
            ["completed", "resolved", "closed", "done"].includes(
                getServiceStatus(s)
            )
        ).length,
        cancelled: serviceList.filter((s) =>
            ["cancelled", "canceled", "rejected", "declined"].includes(
                getServiceStatus(s)
            )
        ).length,
    };

    const completionRate =
        counts.total > 0
            ? Math.min(100, Math.max(0, Math.round((counts.completed / counts.total) * 100)))
            : 0;
    const share = (n) => (counts.total > 0 ? Math.round((n / counts.total) * 100) : 0);

    const items = [
        {
            label: "Total Requests",
            value: counts.total,
            hint: "All submitted service tickets",
            meta: `${completionRate}% done`,
            icon: Wrench,
            badgeClass:
                "bg-primary-100 text-primary-700 dark:bg-primary-950/40 dark:text-primary-300",
        },
        {
            label: "Completed",
            value: counts.completed,
            hint: "Resolved & closed requests",
            meta: `${share(counts.completed)}%`,
            icon: CheckCircle2,
            badgeClass:
                "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
        },
        {
            label: "In Progress",
            value: counts.inProgress,
            hint: "Currently being worked on",
            meta: `${share(counts.inProgress)}%`,
            icon: Clock,
            badgeClass:
                "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
        },
        {
            label: "Pending",
            value: counts.pending,
            hint: "Awaiting assignment or action",
            meta: `${share(counts.pending)}%`,
            icon: Timer,
            badgeClass:
                "bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300",
        },
        {
            label: "Cancelled",
            value: counts.cancelled,
            hint: "Closed without completion",
            meta: `${share(counts.cancelled)}%`,
            icon: XCircle,
            badgeClass:
                "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
        },
        ...(hasProviders
            ? [
                  {
                      label: "Service Providers",
                      value: providers.length,
                      hint: "Registered maintenance vendors",
                      meta: "Active",
                      icon: Users,
                      badgeClass:
                          "bg-violet-100 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300",
                  },
              ]
            : []),
    ];

    return (
        <div className="flex flex-col gap-4">
            {showHeading && (
                <div className="flex items-center justify-between text-xs font-medium">
                    <span className="font-semibold uppercase tracking-wider text-mute">
                        Service Requests
                    </span>
                    <span className="font-mono font-bold text-ink">
                        {counts.total.toLocaleString()} raised · {completionRate}% completed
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

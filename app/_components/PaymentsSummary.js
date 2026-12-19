import Link from "next/link";
import {
    AlertCircle,
    ArrowUpRight,
    CalendarCheck,
    CheckCircle2,
    Timer,
} from "lucide-react";
import { toRecordArray, formatCurrency } from "@/app/_lib/utils";

export default function PaymentsSummary({
    invoices = [],
    showHeading = true,
    actionHref,
}) {
    const invoiceList = toRecordArray(invoices);
    const getEffectiveStatus = (b) =>
        String(
            b?.paymentStatus || b?.payment_status || b?.status || ""
        ).toLowerCase();
    const isPaid = (b) =>
        ["paid", "completed", "active", "confirmed", "success", "successful"].includes(
            getEffectiveStatus(b)
        );
    const isPending = (b) =>
        ["pending", "processing", "partially_paid", "partially paid"].includes(
            getEffectiveStatus(b)
        );
    const isUnpaid = (b) => !isPaid(b) && !isPending(b);

    const counts = {
        totalRevenue: invoiceList
            .filter(isPaid)
            .reduce(
                (acc, curr) =>
                    acc + Number(curr.total ?? curr.subtotal ?? curr.amount ?? 0),
                0
            ),
        paidCount: invoiceList.filter(isPaid).length,
        pendingCount: invoiceList.filter(isPending).length,
        unpaidCount: invoiceList.filter(isUnpaid).length,
        totalInvoices: invoiceList.length,
    };

    const paidShare =
        counts.totalInvoices > 0
            ? Math.min(100, Math.max(0, Math.round((counts.paidCount / counts.totalInvoices) * 100)))
            : 0;
    const share = (n) =>
        counts.totalInvoices > 0 ? Math.round((n / counts.totalInvoices) * 100) : 0;

    const items = [
        {
            label: "Total Bookings",
            value: counts.totalInvoices,
            hint:
                counts.totalRevenue > 0
                    ? `${formatCurrency(counts.totalRevenue)} collected revenue`
                    : "All booking & invoice records",
            meta: `${paidShare}% paid`,
            icon: CalendarCheck,
            badgeClass:
                "bg-teal-100 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300",
        },
        {
            label: "Paid",
            value: counts.paidCount,
            hint: "Settled & confirmed bookings",
            meta: `${share(counts.paidCount)}%`,
            icon: CheckCircle2,
            badgeClass:
                "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
        },
        {
            label: "Pending",
            value: counts.pendingCount,
            hint: "Awaiting payment confirmation",
            meta: `${share(counts.pendingCount)}%`,
            icon: Timer,
            badgeClass:
                "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
        },
        {
            label: "Unpaid",
            value: counts.unpaidCount,
            hint: "Outstanding or overdue balance",
            meta: `${share(counts.unpaidCount)}%`,
            icon: AlertCircle,
            badgeClass:
                "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
        },
    ];

    return (
        <div className="flex flex-col gap-4">
            {showHeading && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium">
                    <span className="font-semibold uppercase tracking-wider text-mute">
                        Payments
                    </span>
                    <span className="font-mono font-bold text-ink">
                        {formatCurrency(counts.totalRevenue)} revenue · {paidShare}% paid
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

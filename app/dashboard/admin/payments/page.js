import Link from "next/link";
import AdminPaymentsTable from "@/app/_components/AdminPaymentsTable";
import DashboardGridItem from "@/app/_components/DashboardGridItems";
import EmptyState from "@/app/_components/EmptyState";
import HeroBand from "@/app/_components/HeroBand";
import AdminSubscriptionCheckoutModal from "@/app/_components/AdminSubscriptionCheckoutModal";
import RecordPaymentModal from "@/app/_components/RecordPaymentModal";
import { getSubscriptionPayments } from "@/app/_lib/data-services";
import { toRecordArray } from "@/app/_lib/utils";
import { Banknote, Clock, CheckCircle2, XCircle, Webhook } from "lucide-react";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import { getSettledErrorMessages } from "@/app/_lib/api-error";

export const metadata = {
    title: "Subscription Payments",
};

function formatCurrency(amount, currency = "NGN") {
    if (amount === undefined || amount === null || amount === "") return "—";
    const num = Number(amount);
    if (!Number.isFinite(num)) return "—";
    try {
        return new Intl.NumberFormat("en-NG", {
            style: "currency",
            currency: currency || "NGN",
            minimumFractionDigits: 0,
        }).format(num);
    } catch {
        return `${currency || "NGN"} ${num.toLocaleString()}`;
    }
}

function normalizeStatus(raw) {
    const val = String(raw || "").trim().toUpperCase();
    if (
        ["SUCCESS", "SUCCESSFUL", "PAID", "COMPLETED", "SETTLED", "ACTIVE"].includes(
            val
        )
    ) {
        return "SUCCESSFUL";
    }
    if (
        [
            "FAILED",
            "FAIL",
            "DECLINED",
            "CANCELLED",
            "CANCELED",
            "REVERSED",
            "ERROR",
            "EXPIRED",
        ].includes(val)
    ) {
        return "FAILED";
    }
    return "PENDING";
}

export default async function Page() {
    const results = await Promise.allSettled([getSubscriptionPayments()]);
    const dataErrorMessages = getSettledErrorMessages(results);

    const payments = toRecordArray(
        results[0].status === "fulfilled" ? results[0].value : []
    );

    const normalized = payments.map((p, idx) => {
        const rowPlan = p?.plan || p?.subscription?.plan || p || {};
        const currency = p?.currency || rowPlan?.currency || "NGN";
        const interval =
            p?.interval ||
            p?.subscription?.interval ||
            rowPlan?.interval ||
            "MONTHLY";
        const amount =
            Number(
                p?.amount ??
                    (interval === "YEARLY"
                        ? rowPlan?.yearlyPrice
                        : interval === "QUARTERLY"
                          ? rowPlan?.quarterlyPrice
                          : rowPlan?.monthlyPrice)
            ) || 0;

        return {
            ...p,
            _rowKey: p?.id || p?._id || rowPlan?.id || `payment-${idx}`,
            _status: normalizeStatus(p?.status),
            _rawStatus: p?.status || "PENDING",
            _amount: amount,
            _currency: currency,
            _planName: rowPlan?.name || p?.name || "Subscription Plan",
            _planSlug: rowPlan?.slug || p?.slug || "",
            _planType: rowPlan?.planType || p?.planType || "STANDARD",
            _interval: interval,
            _durationDays: rowPlan?.durationDays ?? p?.durationDays ?? null,
            _monthlyPrice: rowPlan?.monthlyPrice ?? p?.monthlyPrice ?? null,
            _quarterlyPrice: rowPlan?.quarterlyPrice ?? p?.quarterlyPrice ?? null,
            _yearlyPrice: rowPlan?.yearlyPrice ?? p?.yearlyPrice ?? null,
            _maxOrganizations:
                rowPlan?.maxOrganizations ?? p?.maxOrganizations ?? null,
            _maxProperties:
                rowPlan?.maxProperties ?? p?.maxProperties ?? null,
            _maxBuildings: rowPlan?.maxBuildings ?? p?.maxBuildings ?? null,
            _maxUnits: rowPlan?.maxUnits ?? p?.maxUnits ?? null,
            _paidAt: p?.paidAt || p?.createdAt || null,
        };
    });

    const primaryCurrency = normalized[0]?._currency || "NGN";
    const seenSubIds = new Set();
    const subscriptionOptions = [];
    for (const p of normalized) {
        const subId = String(p?.subscriptionId || p?.subscription?.id || "").trim();
        if (!subId || seenSubIds.has(subId)) continue;
        seenSubIds.add(subId);
        const userLabel =
            [p?.initiatedBy?.firstName, p?.initiatedBy?.lastName]
                .filter(Boolean)
                .join(" ")
                .trim() || p?.initiatedBy?.email || "";
        subscriptionOptions.push({
            id: subId,
            label: [p._planName, userLabel].filter(Boolean).join(" — "),
        });
    }

    const total = normalized.length;
    const successful = normalized.filter((p) => p._status === "SUCCESSFUL");
    const pending = normalized.filter((p) => p._status === "PENDING");
    const failed = normalized.filter((p) => p._status === "FAILED");
    const totalRevenue = successful.reduce((s, p) => s + p._amount, 0);
    const pendingValue = pending.reduce((s, p) => s + p._amount, 0);

    const heroStats = [
        {
            label: "Total Payments",
            value: total,
            hint: `${total} payment${total === 1 ? "" : "s"} recorded`,
        },
        {
            label: "Total Revenue",
            value: formatCurrency(totalRevenue, primaryCurrency),
            hint: `${successful.length} successful`,
        },
        {
            label: "Pending Value",
            value: formatCurrency(pendingValue, primaryCurrency),
            hint: `${pending.length} pending`,
        },
        {
            label: "Failed",
            value: failed.length,
            hint: "Declined or reversed",
        },
    ];

    const today = new Date().toLocaleDateString("en-NG", {
        weekday: "long",
        day: "numeric",
        month: "short",
        year: "numeric",
    });

    const statusItems = [
        {
            label: "Successful",
            hint: "Completed and active payments",
            value: successful.length.toLocaleString(),
            icon: CheckCircle2,
            badgeClass:
                "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
        },
        {
            label: "Pending",
            hint: "Awaiting confirmation or settlement",
            value: pending.length.toLocaleString(),
            icon: Clock,
            badgeClass:
                "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
        },
        {
            label: "Failed",
            hint: "Declined, expired, or reversed payments",
            value: failed.length.toLocaleString(),
            icon: XCircle,
            badgeClass:
                "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
        },
        {
            label: "Revenue",
            hint: "Successful subscription payments",
            value: formatCurrency(totalRevenue, primaryCurrency),
            icon: Banknote,
            badgeClass: "bg-primary/10 text-primary dark:bg-primary/20",
        },
    ];

    return (
        <div className="space-y-8 p-2">
            {dataErrorMessages.length > 0 ? (
                <DataErrorNotice messages={dataErrorMessages} />
            ) : null}

            {/* ---------- Hero summary ---------- */}
            <HeroBand
                tagline={`Admin console · ${today}`}
                title="Subscription Payments"
                description="Every plan payment, its channel, its status, and the user who initiated it — all in one place."
                stats={heroStats}
                actions={
                    <>
                        <Link
                            href="/dashboard/admin/payments/webhooks"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-[12px] font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
                        >
                            <Webhook className="h-3.5 w-3.5" aria-hidden="true" />
                            Nomba webhooks
                        </Link>
                        <AdminSubscriptionCheckoutModal
                            subscriptions={subscriptionOptions}
                        />
                        <RecordPaymentModal subscriptions={subscriptionOptions} />
                    </>
                }
            />

            {/* ---------- Payment status list ---------- */}
            <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-line bg-card p-4 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                    <h2 className="min-w-0 truncate text-lg font-semibold text-ink">
                        Payment Status
                    </h2>
                    <span className="shrink-0 font-mono text-xs font-medium text-mute">
                        {statusItems.length} metrics
                    </span>
                </div>

                <div className="flex flex-col divide-y divide-line">
                    {statusItems.map((item) => {
                        const Icon = item.icon;
                        return (
                            <div
                                key={item.label}
                                className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                            >
                                <div className="flex min-w-0 items-center gap-3">
                                    <div
                                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.badgeClass}`}
                                        aria-hidden="true"
                                    >
                                        <Icon className="h-5 w-5" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold text-ink">
                                            {item.label}
                                        </p>
                                        <p className="truncate text-xs text-mute">
                                            {item.hint}
                                        </p>
                                    </div>
                                </div>

                                <span className="shrink-0 font-mono text-xl font-bold tabular-nums text-ink">
                                    {item.value}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </section>

            {/* ---------- Payments table ---------- */}
            <DashboardGridItem title={`Payment history (${normalized.length})`}>
                {normalized.length === 0 ? (
                    <EmptyState
                        icon={<Banknote className="h-10 w-10 text-primary" aria-hidden="true" />}
                        title="No payment history found"
                        message="Subscription payments will appear here once recorded."
                    />
                ) : (
                    <AdminPaymentsTable payments={normalized} />
                )}
            </DashboardGridItem>
        </div>
    );
}

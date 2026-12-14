import Link from "next/link";
import AdminPaymentsTable from "@/app/_components/AdminPaymentsTable";
import DashboardGridItem from "@/app/_components/DashboardGridItems";
import EmptyState from "@/app/_components/EmptyState";
import HeroBand from "@/app/_components/HeroBand";
import RecordPaymentModal from "@/app/_components/RecordPaymentModal";
import {
    getAccountSubscriptions,
    getSubscriptionPayments,
} from "@/app/_lib/data-services";
import { toRecordArray } from "@/app/_lib/utils";
import { Banknote, Clock, CheckCircle2, XCircle, Webhook } from "lucide-react";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import { getSettledErrorMessages } from "@/app/_lib/api-error";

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
    const results = await Promise.allSettled([
        getSubscriptionPayments(),
        getAccountSubscriptions(),
    ]);
    const dataErrorMessages = getSettledErrorMessages(results.slice(0, 1));

    const payments = toRecordArray(
        results[0].status === "fulfilled" ? results[0].value : []
    );
    const subscriptionsRaw =
        results[1].status === "fulfilled" ? results[1].value : null;

    /* ---------- Subscription / Total Revenue (same logic as admin overview) ---------- */
    const subscription =
        subscriptionsRaw?.subscription ??
        subscriptionsRaw?.data?.subscription ??
        subscriptionsRaw?.data ??
        subscriptionsRaw ??
        null;

    const plan = subscription?.plan ?? null;
    const planCurrency = plan?.currency ?? "NGN";

    const planPrices = plan
        ? {
              monthly: Number(plan.monthlyPrice) || 0,
              quarterly: Number(plan.quarterlyPrice) || 0,
              yearly: Number(plan.yearlyPrice) || 0,
          }
        : { monthly: 0, quarterly: 0, yearly: 0 };

    const activeIntervalPrice = (() => {
        if (!plan) return 0;
        if (subscription?.interval === "MONTHLY") return planPrices.monthly;
        if (subscription?.interval === "QUARTERLY") return planPrices.quarterly;
        if (subscription?.interval === "YEARLY") return planPrices.yearly;
        return planPrices.monthly;
    })();

    const paymentCount = subscription?._count?.payments ?? payments.length;

    // Build table rows from subscription payments, falling back to the active subscription plan record
    const rawRows =
        payments.length > 0
            ? payments
            : plan
              ? [
                    {
                        id: subscription?.id || plan.id,
                        plan,
                        name: plan.name,
                        slug: plan.slug,
                        planType: plan.planType,
                        durationDays: plan.durationDays,
                        monthlyPrice: plan.monthlyPrice,
                        quarterlyPrice: plan.quarterlyPrice,
                        yearlyPrice: plan.yearlyPrice,
                        currency: plan.currency || "NGN",
                        interval: subscription?.interval || plan.interval || "MONTHLY",
                        maxOrganizations: plan.maxOrganizations,
                        maxProperties: plan.maxProperties,
                        maxBuildings: plan.maxBuildings,
                        maxUnits: plan.maxUnits,
                        amount: activeIntervalPrice,
                        status: subscription?.status || "ACTIVE",
                        paidAt: subscription?.startDate || subscription?.createdAt || null,
                        createdAt: subscription?.createdAt || null,
                        endDate: subscription?.endDate || null,
                    },
                ]
              : [];

    const normalized = rawRows.map((p, idx) => {
        const rowPlan = p?.plan || p?.subscription?.plan || p || {};
        const currency = p?.currency || rowPlan?.currency || planCurrency;
        const interval = p?.interval || p?.subscription?.interval || rowPlan?.interval || "MONTHLY";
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
            _rawStatus: p?.status || "ACTIVE",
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
            _maxOrganizations: rowPlan?.maxOrganizations ?? p?.maxOrganizations ?? null,
            _maxProperties: rowPlan?.maxProperties ?? p?.maxProperties ?? null,
            _maxBuildings: rowPlan?.maxBuildings ?? p?.maxBuildings ?? null,
            _maxUnits: rowPlan?.maxUnits ?? p?.maxUnits ?? null,
            _paidAt: p?.paidAt || p?.createdAt || null,
        };
    });

    const total = normalized.length;
    const successful = normalized.filter((p) => p._status === "SUCCESSFUL");
    const pending = normalized.filter((p) => p._status === "PENDING");
    const failed = normalized.filter((p) => p._status === "FAILED");
    const pendingValue = pending.reduce((s, p) => s + p._amount, 0);

    const heroStats = [
        {
            label: "Total Payments",
            value: total || paymentCount,
            hint: `${paymentCount} payment${paymentCount === 1 ? "" : "s"} recorded`,
        },
        {
            label: "Total Revenue",
            value: formatCurrency(activeIntervalPrice, planCurrency),
            hint: `${paymentCount} payment${paymentCount === 1 ? "" : "s"} recorded`,
        },
        {
            label: "Pending Value",
            value: formatCurrency(pendingValue, planCurrency),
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
            hint: "Active subscription plan revenue",
            value: formatCurrency(activeIntervalPrice, planCurrency),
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
                title="Subscription payments"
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
                        <RecordPaymentModal />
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
                        message="Subscription payments and active plan billing records will appear here."
                    />
                ) : (
                    <AdminPaymentsTable payments={normalized} />
                )}
            </DashboardGridItem>
        </div>
    );
}

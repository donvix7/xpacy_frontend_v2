import Link from "next/link";
import {
    ChevronLeft,
    CreditCard,
    CalendarDays,
    Layers,
    Building2,
    Boxes,
    Home,
    Users,
    AlertTriangle,
} from "lucide-react";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import HeroBand from "@/app/_components/HeroBand";
import { getSettledErrorMessages } from "@/app/_lib/api-error";
import { getAccountSubscriptions } from "@/app/_lib/data-services";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */
function formatDate(v) {
    if (!v) return "—";
    try {
        return new Date(v).toLocaleDateString(undefined, {
            year: "numeric",
            month: "short",
            day: "numeric",
        });
    } catch {
        return String(v);
    }
}

function formatPrice(amount, currency = "NGN") {
    const n = Number(amount);
    if (!Number.isFinite(n)) return "—";
    try {
        return new Intl.NumberFormat("en-NG", {
            style: "currency",
            currency,
            minimumFractionDigits: 0,
        }).format(n);
    } catch {
        return `${currency} ${n.toLocaleString()}`;
    }
}

function daysLeft(endDate) {
    if (!endDate) return null;
    const ms = new Date(endDate).getTime() - Date.now();
    if (Number.isNaN(ms)) return null;
    return Math.max(0, Math.ceil(ms / (1000 * 60 * 60 * 24)));
}

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */
export default async function SubscriptionPage() {
    const results = await Promise.allSettled([getAccountSubscriptions()]);
    const dataErrorMessages = getSettledErrorMessages(results);

    const raw = results[0].status === "fulfilled" ? results[0].value : null;

    /* ---------- Normalize response ---------- */
    const subscription =
        raw?.subscription ?? raw?.data?.subscription ?? raw?.data ?? null;
    const plan = subscription?.plan ?? null;
    const limits = raw?.limits ?? {};
    const ownedOrganizationCount = raw?.ownedOrganizationCount ?? 0;
    const canCreateOrganization = raw?.canCreateOrganization ?? false;

    const hasSubscription = !!subscription;

    const interval = subscription?.interval ?? plan?.interval ?? "MONTHLY";
    const status = subscription?.status ?? (hasSubscription ? "ACTIVE" : "NONE");
    const isActive = String(status).toUpperCase() === "ACTIVE";
    const isExpiringSoon = (() => {
        const d = daysLeft(subscription?.endDate);
        return d !== null && d <= 7 && d >= 0;
    })();

    const remainingDays = daysLeft(subscription?.endDate);

    const priceForInterval = (() => {
        if (!plan) return null;
        const normalizedInterval = String(interval || plan.interval || "MONTHLY").toUpperCase();
        const intervalPrice = normalizedInterval === "MONTHLY"
            ? plan.monthlyPrice ?? plan.monthly_price
            : normalizedInterval === "QUARTERLY"
              ? plan.quarterlyPrice ?? plan.quarterly_price
              : normalizedInterval === "YEARLY"
                ? plan.yearlyPrice ?? plan.yearly_price
                : null;
        const basePrice = plan.price ?? plan.amount;
        return Number(intervalPrice) > 0 || !(Number(basePrice) > 0)
            ? intervalPrice ?? basePrice ?? null
            : basePrice;
    })();

    const currency = plan?.currency ?? limits?.currency ?? "NGN";

    /* ---------- Hero stats ---------- */
    const heroStats = hasSubscription
        ? [
              {
                  label: "Plan",
                  value: plan?.name ?? "—",
                  hint: plan?.planType ?? "",
              },
              {
                  label: "Billing",
                  value: interval,
                  hint: `${formatPrice(priceForInterval, currency)} / cycle`,
              },
              {
                  label: "Status",
                  value: status,
                  hint:
                      remainingDays !== null
                          ? `${remainingDays} day${
                                remainingDays === 1 ? "" : "s"
                            } left`
                          : "—",
              },
              {
                  label: "Renews on",
                  value: formatDate(subscription?.endDate),
                  hint: `Started ${formatDate(subscription?.startDate)}`,
              },
          ]
        : [
              { label: "Plan", value: "None", hint: "No active subscription" },
              { label: "Billing", value: "—", hint: "—" },
              { label: "Status", value: "Inactive", hint: "—" },
              { label: "Renews on", value: "—", hint: "—" },
          ];

    /* ---------- Limit rows ---------- */
    const limitRows = [
        {
            icon: Building2,
            label: "Organizations",
            value: limits?.maxOrganizations,
            hint: `${ownedOrganizationCount} used`,
            badgeClass:
                "bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300",
        },
        {
            icon: Home,
            label: "Properties",
            value: limits?.maxProperties,
            hint: "Maximum properties allowed",
            badgeClass:
                "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
        },
        {
            icon: Boxes,
            label: "Buildings",
            value: limits?.maxBuildings,
            hint: "Maximum buildings allowed",
            badgeClass:
                "bg-violet-100 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300",
        },
        {
            icon: Users,
            label: "Units",
            value: limits?.maxUnits,
            hint: "Maximum units allowed",
            badgeClass:
                "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
        },
    ];

    return (
        <div className="space-y-8 p-2 sm:p-4">
            {dataErrorMessages.length > 0 ? (
                <DataErrorNotice messages={dataErrorMessages} />
            ) : null}

            <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-gray-500 transition-colors hover:text-primary"
            >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to dashboard
            </Link>

            <HeroBand
                actions={
                    <Link
                        href="/auth/subscriptions?mode=subscribe&returnTo=%2Fdashboard%2Fproperty-owner%2Fsubscriptions"
                        className="rounded-lg border border-white/25 bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20"
                    >
                        {hasSubscription ? "Manage plan" : "Subscribe"}
                    </Link>
                }
                tagline="Account billing"
                title={
                    hasSubscription
                        ? plan?.name
                            ? `${plan.name} plan`
                            : "Subscription"
                        : "Subscription"
                }
                description={
                    hasSubscription
                        ? `Your account is on the ${
                              plan?.name ?? "current"
                          } plan, billed ${String(
                              interval
                          ).toLowerCase()}. Review active plan limits and billing details below.`
                        : "No active subscription is linked to this account yet."
                }
                badge={
                    <>
                        {hasSubscription && isActive && (
                            <span
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider ${
                                    isExpiringSoon
                                        ? "bg-amber-500/15 text-amber-300"
                                        : "bg-emerald-500/15 text-emerald-300"
                                }`}
                            >
                                <span className="h-1 w-1 rounded-full bg-current" />
                                {isExpiringSoon ? "Expiring soon" : "Active"}
                            </span>
                        )}
                        {!hasSubscription && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-red-300">
                                <span className="h-1 w-1 rounded-full bg-current" />
                                No active plan
                            </span>
                        )}
                    </>
                }
                stats={heroStats}
            />

            {/* ---------- Limits ---------- */}
            {hasSubscription && (
                <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-line bg-card p-4 sm:p-6">
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2">
                            <Layers
                                className="h-4 w-4 shrink-0 text-primary"
                                aria-hidden="true"
                            />
                            <h2 className="min-w-0 truncate text-lg font-semibold text-ink">
                                Plan limits
                            </h2>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-soft px-2.5 py-1 font-mono text-xs font-semibold uppercase text-ink">
                            <span className="h-1.5 w-1.5 rounded-full bg-current" />
                            {currency}
                        </span>
                    </div>

                    <div className="flex flex-col divide-y divide-line">
                        {limitRows.map((row) => {
                            const Icon = row.icon;
                            return (
                                <div
                                    key={row.label}
                                    className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                                >
                                    <div className="flex min-w-0 items-center gap-3">
                                        <div
                                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${row.badgeClass}`}
                                            aria-hidden="true"
                                        >
                                            <Icon className="h-5 w-5" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-semibold text-ink">
                                                {row.label}
                                            </p>
                                            <p className="truncate text-xs text-mute">
                                                {row.hint}
                                            </p>
                                        </div>
                                    </div>

                                    <span className="shrink-0 font-mono text-xl font-bold tabular-nums text-ink">
                                        {row.value ?? "—"}
                                    </span>
                                </div>
                            );
                        })}
                    </div>

                    {canCreateOrganization ? (
                        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700 dark:text-emerald-300">
                            You can create {limits?.maxOrganizations ?? "more"}{" "}
                            organizations on this plan.
                        </div>
                    ) : (
                        <div className="flex items-start gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-xs text-amber-700 dark:text-amber-300">
                            <AlertTriangle
                                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                            />
                            <span>
                                You have reached your organization limit on this
                                plan.
                            </span>
                        </div>
                    )}
                </section>
            )}

            {/* ---------- Billing metadata ---------- */}
            {hasSubscription && (
                <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
                    <div className="flex items-center justify-between gap-3 border-b border-gray-200 bg-gray-50 px-5 py-3">
                        <div className="flex items-center gap-2">
                            <CalendarDays
                                className="h-4 w-4 text-primary"
                                aria-hidden="true"
                            />
                            <h2 className="text-[13.5px] font-semibold text-ink">
                                Billing details
                            </h2>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[560px] text-left text-[12.5px]">
                            <tbody className="divide-y divide-gray-100">
                                {[
                                    {
                                        label: "Plan",
                                        value: plan?.name,
                                    },
                                    {
                                        label: "Plan type",
                                        value: plan?.planType,
                                    },
                                    {
                                        label: "Interval",
                                        value: interval,
                                    },
                                    {
                                        label: "Status",
                                        value: status,
                                    },
                                    {
                                        label: "Start date",
                                        value: formatDate(
                                            subscription.startDate
                                        ),
                                    },
                                    {
                                        label: "End date",
                                        value: formatDate(
                                            subscription.endDate
                                        ),
                                    },
                                    {
                                        label: "Payments recorded",
                                        value:
                                            subscription?._count?.payments ??
                                            "—",
                                    },
                                ].map((row) => (
                                    <tr
                                        key={row.label}
                                        className="transition-colors hover:bg-primary-50/40"
                                    >
                                        <td className="whitespace-nowrap px-5 py-3 text-[11px] font-bold uppercase tracking-[0.14em] text-gray-500 sm:px-6">
                                            {row.label}
                                        </td>
                                        <td
                                            className={`px-5 py-3 text-ink sm:px-6 ${
                                                row.mono
                                                    ? "font-mono text-[11.5px] font-semibold"
                                                    : "text-[12.5px] font-medium"
                                            }`}
                                        >
                                            {row.value ?? "—"}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}

            {/* ---------- No-subscription empty state ---------- */}
            {!hasSubscription && (
                <section className="overflow-hidden rounded-2xl border border-dashed border-gray-300 bg-white">
                    <div className="px-5 py-10 text-center sm:px-6">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gray-100">
                            <CreditCard
                                className="h-6 w-6 text-gray-400"
                                aria-hidden="true"
                            />
                        </div>
                        <h2 className="mt-3 text-[15px] font-semibold text-ink">
                            No active subscription
                        </h2>
                        <p className="mx-auto mt-1 max-w-sm text-[12.5px] text-gray-500">
                            Active subscription plan and billing cycle details will appear here once assigned.
                        </p>
                    </div>
                </section>
            )}
        </div>
    );
}

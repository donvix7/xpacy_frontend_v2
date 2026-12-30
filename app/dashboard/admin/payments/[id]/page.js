import Link from "next/link";
import {
    ArrowUpRight,
    Building2,
    CalendarDays,
    CheckCircle2,
    ChevronLeft,
    Clock,
    CreditCard,
    FileText,
    Globe,
    Hash,
    Home,
    Landmark,
    Layers,
    LayoutGrid,
    Link2,
    Mail,
    RotateCcw,
    User,
    Wallet,
    XCircle,
} from "lucide-react";
import CopyButton from "@/app/_components/CopyButton";
import DashboardGridItem from "@/app/_components/DashboardGridItems";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import KeyValueDataTable from "@/app/_components/KeyValueDataTable";
import RefundPaymentModal from "@/app/_components/RefundPaymentModal";
import UpdateSubscriptionPaymentModal from "@/app/_components/UpdateSubscriptionPaymentModal";
import { getSettledErrorMessages } from "@/app/_lib/api-error";
import { getSubscriptionPaymentById } from "@/app/_lib/data-services";

export const metadata = {
    title: "Subscription Payments",
};

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */
function formatCurrency(amount, currency = "NGN") {
    if (amount === undefined || amount === null || amount === "") return "—";
    const n = Number(amount);
    if (!Number.isFinite(n)) return "—";
    try {
        return new Intl.NumberFormat("en-NG", {
            style: "currency",
            currency: currency || "NGN",
            minimumFractionDigits: 0,
        }).format(n);
    } catch {
        return `${currency || "NGN"} ${n.toLocaleString()}`;
    }
}

function formatLimit(value) {
    if (value === null || value === undefined || value === "") return "Unlimited";
    const num = Number(value);
    return Number.isFinite(num) ? num.toLocaleString() : String(value);
}

function formatDateTime(v) {
    if (!v) return "—";
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return "—";
    try {
        return d.toLocaleString("en-NG", {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
    } catch {
        return String(v);
    }
}

function formatDate(v, fallback = "—") {
    if (!v) return fallback;
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return fallback;
    try {
        return d.toLocaleDateString("en-NG", {
            day: "numeric",
            month: "short",
            year: "numeric",
        });
    } catch {
        return String(v);
    }
}

function titleCase(value) {
    if (!value) return "—";
    return String(value)
        .replace(/[_-]+/g, " ")
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase());
}

function getInitials(firstName, lastName, email) {
    const parts = [firstName, lastName]
        .filter(Boolean)
        .map((p) => String(p).trim()[0])
        .filter(Boolean);
    if (parts.length > 0) return parts.slice(0, 2).join("").toUpperCase();
    if (email) return String(email).trim()[0].toUpperCase();
    return "U";
}

function normalizeStatus(raw) {
    const s = String(raw || "").trim().toUpperCase();
    if (
        ["SUCCESSFUL", "SUCCESS", "PAID", "COMPLETED", "SETTLED", "ACTIVE"].includes(
            s
        )
    ) {
        return "SUCCESSFUL";
    }
    if (["PENDING", "PROCESSING", "AWAITING"].includes(s)) return "PENDING";
    if (["CANCELLED", "CANCELED"].includes(s)) return "CANCELLED";
    if (["REFUNDED"].includes(s)) return "REFUNDED";
    if (["FAILED", "FAIL", "DECLINED", "EXPIRED", "REVERSED"].includes(s)) {
        return "FAILED";
    }
    return s || "UNKNOWN";
}

const STATUS_STYLES = {
    SUCCESSFUL: {
        pill: "bg-emerald-50 text-emerald-700 ring-emerald-200",
        icon: CheckCircle2,
    },
    PENDING: {
        pill: "bg-amber-50 text-amber-700 ring-amber-200",
        icon: Clock,
    },
    FAILED: {
        pill: "bg-red-50 text-red-700 ring-red-200",
        icon: XCircle,
    },
    CANCELLED: {
        pill: "bg-gray-100 text-gray-700 ring-gray-200",
        icon: XCircle,
    },
    REFUNDED: {
        pill: "bg-sky-50 text-sky-700 ring-sky-200",
        icon: RotateCcw,
    },
    UNKNOWN: {
        pill: "bg-gray-100 text-gray-700 ring-gray-200",
        icon: Clock,
    },
};

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */
export default async function Page({ params }) {
    const pageParam = await params;
    let targetId = String(pageParam?.id || "").trim();
    try {
        targetId = decodeURIComponent(targetId).trim();
    } catch {
        // Keep raw trimmed param if malformed URI sequence
    }

    const results = await Promise.allSettled([
        targetId ? getSubscriptionPaymentById(targetId) : Promise.resolve(null),
    ]);
    const dataErrorMessages = getSettledErrorMessages(results);

    const payment =
        results[0].status === "fulfilled" &&
        results[0].value &&
        typeof results[0].value === "object" &&
        !Array.isArray(results[0].value)
            ? results[0].value
            : null;

    const subscription = payment?.subscription ?? null;
    const plan = subscription?.plan ?? payment?.plan ?? null;
    const payer = payment?.initiatedBy ?? null;

    const currency = payment?.currency || plan?.currency || "NGN";
    const interval = subscription?.interval || plan?.interval || "MONTHLY";
    const amount = Number(payment?.amount ?? 0);
    const paidAt = payment?.paidAt || null;
    const endDate = subscription?.endDate || null;

    const planName = plan?.name || "Subscription Plan";
    const planSlug = plan?.slug || "";
    const planType = plan?.planType || "";
    const durationDays = plan?.durationDays ?? null;

    const hasLimits =
        plan &&
        (plan.maxOrganizations !== undefined ||
            plan.maxProperties !== undefined ||
            plan.maxBuildings !== undefined ||
            plan.maxUnits !== undefined);

    const hasPrices =
        plan &&
        (plan.monthlyPrice !== undefined ||
            plan.quarterlyPrice !== undefined ||
            plan.yearlyPrice !== undefined);

    const status = normalizeStatus(payment?.status);
    const statusMeta = STATUS_STYLES[status] ?? STATUS_STYLES.UNKNOWN;
    const StatusIcon = statusMeta.icon;
    const canRefund = ["CANCELLED", "FAILED", "REFUNDED"].includes(status);

    const payerName =
        payer?.firstName || payer?.lastName
            ? `${payer?.firstName ?? ""} ${payer?.lastName ?? ""}`.trim()
            : payer?.email || "—";
    const payerInitials = getInitials(
        payer?.firstName,
        payer?.lastName,
        payer?.email
    );

    const heroStats = [
        {
            label: "Plan",
            value: planName,
            hint: planType
                ? `${titleCase(planType)}${planSlug ? ` · ${planSlug}` : ""}`
                : planSlug || "Subscription tier",
        },
        {
            label: "Interval",
            value: titleCase(interval),
            hint: endDate ? `Ends ${formatDate(endDate)}` : "Billing cycle",
        },
        {
            label: "Channel",
            value: titleCase(payment?.channel || "—"),
            hint: currency,
        },
        {
            label: "Paid On",
            value: formatDate(paidAt, "Awaiting payment"),
            hint: payment?.createdAt
                ? `Initiated ${formatDate(payment.createdAt)}`
                : "Payment date",
        },
    ];

    return (
        <div className="flex h-full min-h-screen w-full flex-col gap-6 px-2 pb-16">
            <Link
                href="/dashboard/admin/payments"
                className="inline-flex w-fit items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-mute transition-colors hover:text-primary"
            >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to subscription payments
            </Link>

            {dataErrorMessages.length > 0 ? (
                <DataErrorNotice messages={dataErrorMessages} />
            ) : null}

            {!payment ? (
                <div className="flex h-[55vh] flex-col items-center justify-center rounded-2xl border border-line bg-white p-12 text-center text-mute">
                    <CreditCard
                        className="mb-3 h-8 w-8 text-gray-300"
                        aria-hidden="true"
                    />
                    <p className="mb-2 text-xl font-bold text-ink">
                        Subscription payment not found
                    </p>
                    <p className="max-w-md text-sm">
                        Could not load this subscription payment. It may have
                        been removed or is unavailable.
                    </p>
                </div>
            ) : (
                <div className="flex flex-col gap-6">
                    {/* ---------- Hero header ---------- */}
                    <section className="relative overflow-hidden rounded-2xl border border-line bg-side text-side-ink">
                        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/20 blur-3xl" />

                        <div className="relative z-10 flex flex-col gap-6 p-5 sm:p-7">
                            <div className="flex items-start justify-between gap-4">
                                <div className="min-w-0 flex-1">
                                    <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-side-mute">
                                        Subscription Payments
                                    </p>
                                    <h1 className="mt-1.5 font-sans text-[24px] font-semibold leading-tight text-white sm:text-[30px]">
                                        {formatCurrency(amount, currency)}{" "}
                                        <span className="text-[15px] font-normal text-side-mute">
                                            · {planName}
                                        </span>
                                    </h1>

                                    {payment.reference ? (
                                        <div className="mt-2 inline-flex max-w-full flex-wrap items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-xs backdrop-blur-sm">
                                            <span className="text-side-mute">
                                                Reference
                                            </span>
                                            <span className="break-all font-mono font-semibold text-white">
                                                {payment.reference}
                                            </span>
                                            <CopyButton
                                                value={String(payment.reference)}
                                                label="Reference"
                                            />
                                        </div>
                                    ) : null}

                                    {payment.notes ? (
                                        <p className="mt-2.5 max-w-2xl text-[13px] leading-relaxed text-side-mute">
                                            {payment.notes}
                                        </p>
                                    ) : null}
                                </div>

                                <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-2">
                                    <span
                                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider ring-1 ${statusMeta.pill}`}
                                    >
                                        <StatusIcon
                                            className="h-3.5 w-3.5"
                                            aria-hidden="true"
                                        />
                                        {status}
                                    </span>

                                    <UpdateSubscriptionPaymentModal
                                        payment={payment}
                                    />

                                    {canRefund && payment.id ? (
                                        <RefundPaymentModal
                                            paymentId={payment.id}
                                            amount={amount}
                                            currency={currency}
                                            reference={payment.reference}
                                        />
                                    ) : null}
                                </div>
                            </div>

                            {/* Hero stats */}
                            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                                {heroStats.map((stat) => (
                                    <div
                                        key={stat.label}
                                        className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm"
                                    >
                                        <dt className="text-[11px] font-medium uppercase tracking-[0.12em] text-side-mute">
                                            {stat.label}
                                        </dt>
                                        <dd className="mt-1 truncate text-[16px] font-semibold text-white">
                                            {stat.value}
                                        </dd>
                                        <p className="mt-1 truncate text-[11.5px] text-side-mute">
                                            {stat.hint}
                                        </p>
                                    </div>
                                ))}
                            </dl>
                        </div>
                    </section>

                    {/* ---------- 2-Column Content Grid ---------- */}
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                        {/* Left column */}
                        <div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
                            <DashboardGridItem title="Subscription Payment Details">
                                <KeyValueDataTable
                                    rows={[
                                        {
                                            icon: Link2,
                                            label: "Reference",
                                            value: payment.reference,
                                            mono: true,
                                            action: payment.reference ? (
                                                <CopyButton
                                                    value={String(
                                                        payment.reference
                                                    )}
                                                    label="Reference"
                                                />
                                            ) : null,
                                        },
                                        {
                                            icon: Link2,
                                            label: "Transaction Ref",
                                            value: payment.transactionRef,
                                            mono: true,
                                            action: payment.transactionRef ? (
                                                <CopyButton
                                                    value={String(
                                                        payment.transactionRef
                                                    )}
                                                    label="Transaction Ref"
                                                />
                                            ) : null,
                                        },
                                        {
                                            icon: Hash,
                                            label: "Order Reference",
                                            value: payment.orderId,
                                            mono: true,
                                            action: payment.orderId ? (
                                                <CopyButton
                                                    value={String(
                                                        payment.orderId
                                                    )}
                                                    label="Order Reference"
                                                />
                                            ) : null,
                                        },
                                        {
                                            icon: Wallet,
                                            label: "Amount",
                                            value: formatCurrency(
                                                amount,
                                                currency
                                            ),
                                            mono: true,
                                        },
                                        {
                                            icon: Globe,
                                            label: "Currency",
                                            value: currency,
                                            mono: true,
                                        },
                                        {
                                            icon: Landmark,
                                            label: "Channel",
                                            value: payment.channel
                                                ? titleCase(payment.channel)
                                                : null,
                                        },
                                        {
                                            icon: FileText,
                                            label: "Notes",
                                            value: payment.notes,
                                        },
                                    ]}
                                />
                            </DashboardGridItem>

                            <DashboardGridItem title="Timeline & Status">
                                <KeyValueDataTable
                                    rows={[
                                        {
                                            icon: StatusIcon,
                                            label: "Status",
                                            value: (
                                                <span
                                                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider ring-1 ${statusMeta.pill}`}
                                                >
                                                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                                                    {status}
                                                </span>
                                            ),
                                        },
                                        {
                                            icon: Clock,
                                            label: "Initiated",
                                            value: formatDateTime(
                                                payment.createdAt
                                            ),
                                        },
                                        {
                                            icon: CheckCircle2,
                                            label: "Paid",
                                            value: paidAt
                                                ? formatDateTime(paidAt)
                                                : "Awaiting payment",
                                        },
                                        {
                                            icon: Clock,
                                            label: "Last Updated",
                                            value: formatDateTime(
                                                payment.updatedAt
                                            ),
                                        },
                                        {
                                            icon: CalendarDays,
                                            label: "Period Ends",
                                            value: endDate
                                                ? formatDateTime(endDate)
                                                : null,
                                        },
                                    ]}
                                />
                            </DashboardGridItem>
                        </div>

                        {/* Right column */}
                        <div className="flex min-w-0 flex-col gap-6 lg:col-span-5">
                            {/* Initiated By */}
                            <DashboardGridItem title="Initiated By">
                                {payer ? (
                                    <div className="space-y-4">
                                        <div className="flex items-center gap-3.5 rounded-xl border border-line bg-soft/40 p-4">
                                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary ring-1 ring-primary/20">
                                                {payerInitials}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                {payer.id ? (
                                                    <Link
                                                        href={`/dashboard/admin/users/${encodeURIComponent(
                                                            String(payer.id)
                                                        )}`}
                                                        className="group inline-flex max-w-full items-center gap-1 text-[15px] font-semibold text-ink transition-colors hover:text-primary"
                                                    >
                                                        <span className="truncate">
                                                            {payerName}
                                                        </span>
                                                        <ArrowUpRight
                                                            className="h-4 w-4 shrink-0 text-mute transition-transform group-hover:-translate-y-0.5 group-hover:text-primary"
                                                            aria-hidden="true"
                                                        />
                                                    </Link>
                                                ) : (
                                                    <p className="truncate text-[15px] font-semibold text-ink">
                                                        {payerName}
                                                    </p>
                                                )}

                                                {payer.email ? (
                                                    <div className="mt-1 flex items-center gap-2 text-xs text-mute">
                                                        <Mail
                                                            className="h-3.5 w-3.5 shrink-0"
                                                            aria-hidden="true"
                                                        />
                                                        <span className="truncate">
                                                            {payer.email}
                                                        </span>
                                                        <CopyButton
                                                            value={String(
                                                                payer.email
                                                            )}
                                                            label="Email"
                                                        />
                                                    </div>
                                                ) : null}
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-2 rounded-xl border border-dashed border-line bg-soft/30 px-4 py-6 text-sm text-mute">
                                        <User
                                            className="h-4 w-4"
                                            aria-hidden="true"
                                        />
                                        <span>
                                            Payer information unavailable.
                                        </span>
                                    </div>
                                )}
                            </DashboardGridItem>

                            {/* Subscription & Plan */}
                            <DashboardGridItem title="Subscription & Plan">
                                <div className="space-y-4">
                                    {/* Plan Header */}
                                    <div className="flex items-start justify-between gap-3 rounded-xl border border-line bg-soft/40 p-4">
                                        <div className="flex min-w-0 items-center gap-3">
                                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                                <CreditCard
                                                    className="h-5 w-5"
                                                    aria-hidden="true"
                                                />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="truncate text-[15px] font-semibold text-ink">
                                                    {planName}
                                                </p>
                                                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-mute">
                                                    {planSlug ? (
                                                        <span className="rounded-md bg-white px-1.5 py-0.5 font-mono text-[10.5px] ring-1 ring-line">
                                                            {planSlug}
                                                        </span>
                                                    ) : null}
                                                    {planType ? (
                                                        <span>
                                                            {titleCase(planType)}
                                                        </span>
                                                    ) : null}
                                                </div>
                                            </div>
                                        </div>

                                        {plan?.id ? (
                                            <Link
                                                href={`/dashboard/admin/subscriptions/${encodeURIComponent(
                                                    String(plan.id)
                                                )}`}
                                                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-soft"
                                            >
                                                View plan
                                                <ArrowUpRight
                                                    className="h-3.5 w-3.5"
                                                    aria-hidden="true"
                                                />
                                            </Link>
                                        ) : null}
                                    </div>

                                    {/* Billing summary */}
                                    <dl className="divide-y divide-line rounded-xl border border-line bg-white px-4 text-xs">
                                        <div className="flex items-center justify-between gap-4 py-2.5">
                                            <dt className="text-mute">
                                                Billing Interval
                                            </dt>
                                            <dd className="font-semibold text-ink">
                                                {titleCase(interval)}
                                            </dd>
                                        </div>
                                        {durationDays ? (
                                            <div className="flex items-center justify-between gap-4 py-2.5">
                                                <dt className="text-mute">
                                                    Duration
                                                </dt>
                                                <dd className="font-mono font-semibold text-ink">
                                                    {durationDays} days
                                                </dd>
                                            </div>
                                        ) : null}
                                        {endDate ? (
                                            <div className="flex items-center justify-between gap-4 py-2.5">
                                                <dt className="text-mute">
                                                    Period Ends
                                                </dt>
                                                <dd className="font-mono font-medium text-ink">
                                                    {formatDateTime(endDate)}
                                                </dd>
                                            </div>
                                        ) : null}
                                        {hasPrices ? (
                                            <>
                                                <div className="flex items-center justify-between gap-4 py-2.5">
                                                    <dt className="text-mute">
                                                        Monthly Price
                                                    </dt>
                                                    <dd className="font-mono font-medium text-ink">
                                                        {formatCurrency(
                                                            plan.monthlyPrice,
                                                            currency
                                                        )}
                                                    </dd>
                                                </div>
                                                <div className="flex items-center justify-between gap-4 py-2.5">
                                                    <dt className="text-mute">
                                                        Quarterly Price
                                                    </dt>
                                                    <dd className="font-mono font-medium text-ink">
                                                        {formatCurrency(
                                                            plan.quarterlyPrice,
                                                            currency
                                                        )}
                                                    </dd>
                                                </div>
                                                <div className="flex items-center justify-between gap-4 py-2.5">
                                                    <dt className="text-mute">
                                                        Yearly Price
                                                    </dt>
                                                    <dd className="font-mono font-medium text-ink">
                                                        {formatCurrency(
                                                            plan.yearlyPrice,
                                                            currency
                                                        )}
                                                    </dd>
                                                </div>
                                            </>
                                        ) : null}
                                    </dl>

                                    {/* 2x2 Limits Grid */}
                                    {hasLimits ? (
                                        <div className="grid grid-cols-2 gap-2.5">
                                            {[
                                                {
                                                    label: "Organizations",
                                                    value: formatLimit(
                                                        plan.maxOrganizations
                                                    ),
                                                    icon: Layers,
                                                },
                                                {
                                                    label: "Properties",
                                                    value: formatLimit(
                                                        plan.maxProperties
                                                    ),
                                                    icon: Building2,
                                                },
                                                {
                                                    label: "Buildings",
                                                    value: formatLimit(
                                                        plan.maxBuildings
                                                    ),
                                                    icon: Home,
                                                },
                                                {
                                                    label: "Units",
                                                    value: formatLimit(
                                                        plan.maxUnits
                                                    ),
                                                    icon: LayoutGrid,
                                                },
                                            ].map((limit) => {
                                                const Icon = limit.icon;
                                                return (
                                                    <div
                                                        key={limit.label}
                                                        className="rounded-xl border border-line bg-soft/35 p-3 text-center"
                                                    >
                                                        <Icon
                                                            className="mx-auto h-4 w-4 text-primary"
                                                            aria-hidden="true"
                                                        />
                                                        <p className="mt-1.5 font-mono text-base font-bold text-ink tabular-nums">
                                                            {limit.value}
                                                        </p>
                                                        <p className="text-[10.5px] font-medium uppercase tracking-wide text-mute">
                                                            {limit.label}
                                                        </p>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : null}
                                </div>
                            </DashboardGridItem>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

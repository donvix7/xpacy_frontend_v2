import { IoCardOutline } from "react-icons/io5";
import { FaHandshake, FaTag, FaUsers, FaHouse } from "react-icons/fa6";
import { TrendingUp } from "lucide-react";
import { formatCurrency } from "../_lib/utils";

function readMetric(item, key) {
    if (!item || typeof item !== "object") return 0;
    if (key.includes(".")) {
        const direct = item[key];
        if (direct != null) return Number(direct || 0);
        const nested = key
            .split(".")
            .reduce((obj, part) => obj?.[part], item);
        return Number(nested || 0);
    }
    return Number(item[key] || 0);
}

const PAID_STATUSES = new Set(["paid", "completed", "success", "successful"]);
const CLOSED_UNPAID_STATUSES = new Set(["cancelled", "canceled", "void", "refunded"]);
const SERVICE_TYPES = new Set(["maintenance", "service_charge", "utility", "service"]);
const BOOKING_TYPES = new Set(["booking", "shortlet"]);

function readAmount(item) {
    const n = Number(item?.total ?? item?.amount ?? item?.subtotal ?? item?.total_amount ?? 0);
    return Number.isFinite(n) ? n : 0;
}

export default async function InvoiceSummary({ invoices = [] }) {
    const invoiceList = Array.isArray(invoices) ? invoices.filter(Boolean) : [];
    const displayCurrency = invoiceList[0]?.currency || "NGN";

    const hasLegacySummary = invoiceList.some(
        (item) =>
            item &&
            typeof item === "object" &&
            ("total_paid" in item || "total_unpaid" in item || "totals_by_reasons" in item)
    );

    const sum = (list, key) =>
        list.reduce((acc, curr) => acc + readMetric(curr, key), 0);

    let totalPaid = 0;
    let totalUnpaid = 0;
    let totalServices = 0;
    let totalShortlets = 0;
    let totalRent = 0;

    if (hasLegacySummary) {
        totalPaid = sum(invoiceList, "total_paid");
        totalUnpaid = sum(invoiceList, "total_unpaid");
        totalServices = sum(invoiceList, "totals_by_reasons.services");
        totalShortlets = sum(invoiceList, "totals_by_reasons.shortlets");
        totalRent = sum(invoiceList, "totals_by_reasons.rent");
    } else {
        for (const item of invoiceList) {
            const amount = readAmount(item);
            const status = String(item?.status || "").trim().toLowerCase();
            const type = String(item?.type || item?.invoice_reason || "").trim().toLowerCase();

            if (PAID_STATUSES.has(status)) {
                totalPaid += amount;
            } else if (!CLOSED_UNPAID_STATUSES.has(status)) {
                totalUnpaid += amount;
            }

            if (SERVICE_TYPES.has(type)) {
                totalServices += amount;
            } else if (BOOKING_TYPES.has(type)) {
                totalShortlets += amount;
            } else if (type === "rent") {
                totalRent += amount;
            }
        }
    }

    const paidShare =
        totalPaid + totalUnpaid > 0
            ? Math.round((totalPaid / (totalPaid + totalUnpaid)) * 100)
            : 0;

    const statusItems = [
        {
            label: "Total Paid",
            hint: "Settled invoices collected",
            value: formatCurrency(totalPaid, displayCurrency),
            icon: <IoCardOutline size={18} aria-hidden="true" />,
            badgeClass:
                "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
        },
        {
            label: "Unpaid",
            hint: "Outstanding & overdue balance",
            value: formatCurrency(totalUnpaid, displayCurrency),
            icon: <FaHandshake size={18} aria-hidden="true" />,
            badgeClass:
                "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
        },
        {
            label: "Services",
            hint: "Maintenance & service charges",
            value: formatCurrency(totalServices, displayCurrency),
            icon: <FaUsers size={18} aria-hidden="true" />,
            badgeClass:
                "bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300",
        },
        {
            label: "Bookings",
            hint: "Booking & shortlet invoices",
            value: formatCurrency(totalShortlets, displayCurrency),
            icon: <FaHouse size={18} aria-hidden="true" />,
            badgeClass:
                "bg-violet-100 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300",
        },
        {
            label: "Rent",
            hint: "Lease & rent invoices",
            value: formatCurrency(totalRent, displayCurrency),
            icon: <FaTag size={18} aria-hidden="true" />,
            badgeClass:
                "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
        },
    ];

    return (
        <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-line bg-card p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="min-w-0 truncate text-lg font-semibold text-ink">
                    Payment Status
                </h2>
                <div className="flex shrink-0 items-center gap-2.5">
                    {paidShare > 0 && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
                            <TrendingUp className="h-3 w-3" aria-hidden="true" />
                            {paidShare}% paid
                        </span>
                    )}
                    <span className="font-mono text-xs font-medium text-mute">
                        {invoiceList.length.toLocaleString()} total
                    </span>
                </div>
            </div>

            <div className="flex flex-col divide-y divide-line">
                {statusItems.map((item) => (
                    <div
                        key={item.label}
                        className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                    >
                        <div className="flex min-w-0 items-center gap-3">
                            <div
                                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.badgeClass}`}
                                aria-hidden="true"
                            >
                                {item.icon}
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

                        <span className="shrink-0 font-mono text-lg font-bold tabular-nums text-ink sm:text-xl">
                            {item.value}
                        </span>
                    </div>
                ))}
            </div>
        </section>
    );
}
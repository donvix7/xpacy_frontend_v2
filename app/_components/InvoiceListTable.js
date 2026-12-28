import Link from "next/link";
import { cookies } from "next/headers";
import { format } from "date-fns";
import { GiReceiveMoney } from "react-icons/gi";
import { IoCalendarOutline } from "react-icons/io5";

import EmptyState from "./EmptyState";
import UserFilterMenu from "./UserFilterMenu";
import { getInvoiceList } from "@/app/_lib/data-services";
import { formatCurrency } from "../_lib/utils";
import DataTable from "./DataTable";

const tableHeadings = [
    { heading: "Invoice No" },
    { heading: "Type" },
    { heading: "Description" },
    { heading: "Issued Date" },
    { heading: "Due Date" },
    { heading: "Payment Amount" },
    { heading: "Status", center: true },
    { heading: "" }
];

const statusBg = {
    paid: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
    completed: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
    successful: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
    issued: "bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300",
    pending: "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
    partially_paid: "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
    incomplete: "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
    draft: "bg-soft text-mute",
    unpaid: "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
    overdue: "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
    past_due: "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
    cancelled: "bg-soft text-mute",
    canceled: "bg-soft text-mute",
    void: "bg-soft text-mute",
    refunded: "bg-violet-100 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300",
};

function formatSafeDate(value) {
    if (!value) return "—";
    try {
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return String(value);
        return format(date, "dd/MM/yy");
    } catch {
        return String(value);
    }
}

export default async function InvoiceListTable({invoices}) {
    const invoiceList = Array.isArray(invoices)
        ? invoices
        : Array.isArray(invoices?.data)
          ? invoices.data
          : Array.isArray(invoices?.invoices)
            ? invoices.invoices
            : [];
    if (invoiceList?.length === 0) return <div className="grid place-content-center p-6 border border-line bg-card rounded-lg"><EmptyState message={"Oops... No invoices available"} /></div>

    const getInvoiceNumber = (invoice) =>
        invoice?.invoiceNumber ||
        invoice?.invoice_number ||
        (invoice?.id ? `INV-${String(invoice.id).slice(0, 8).toUpperCase()}` : "—");
    const getInvoiceType = (invoice) =>
        String(invoice?.type || invoice?.invoice_reason || "OTHER").trim();
    const getInvoiceDescription = (invoice) =>
        invoice?.description || invoice?.items?.[0]?.description || "—";
    const getInvoiceAmount = (invoice) =>
        invoice?.total ?? invoice?.amount ?? invoice?.subtotal ?? 0;

    const renderRow = (invoice) => {
        const rawType = getInvoiceType(invoice);
        const typeLower = rawType.toLowerCase();
        const typeLabel = rawType.replace(/_/g, " ").toLowerCase();
        const statusKey = String(invoice?.status || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
        return (
            <tr key={invoice.id} className="border-b border-line text-sm font-mono text-ink hover:bg-soft/60 transition-colors last:border-0">
                <td className="p-4">{getInvoiceNumber(invoice)}</td>
                <td className="p-4">
                    <div className="flex items-center space-x-1.5">
                        <div className="flex items-center justify-center w-8 h-8 rounded-full border border-line ">
                            {typeLower === "rent" && <span className="text-base w-6 h-6 text-primary bg-secondary-100 rounded-full flex items-center justify-center"><GiReceiveMoney /></span>}
                            {(typeLower === "shortlet" || typeLower === "booking") && <span className="text-base w-6 h-6 text-primary bg-[#C3E5C4] rounded-full flex items-center justify-center "><GiReceiveMoney /></span>}
                            {(typeLower === "service" || typeLower === "maintenance" || typeLower === "service_charge" || typeLower === "utility" || typeLower === "other") && <span className="text-base w-6 h-6 text-primary bg-primary-100 rounded-full flex items-center justify-center "><IoCalendarOutline /></span>}
                        </div>
                        <span className="capitalize">{typeLabel}</span>
                    </div>
                </td>
                <td className="p-4 truncate max-w-[150px] text-mute" title={getInvoiceDescription(invoice)}>{getInvoiceDescription(invoice)}</td>
                <td className="p-4 text-mute">{formatSafeDate(invoice.issuedAt || invoice.issuedDate || invoice.createdAt)}</td>
                <td className="p-4 text-mute">{formatSafeDate(invoice.dueDate)}</td>
                <td className="p-4 font-bold text-ink">{formatCurrency(getInvoiceAmount(invoice), invoice.currency || "NGN")}</td>
                <td className="p-4">
                    <div className="flex justify-center">
                        <span className={`${statusBg[statusKey] || "bg-soft text-mute"} w-max px-2.5 py-1 rounded-full text-[10px] font-bold uppercase`}>
                            {String(invoice.status || "—").replace(/_/g, " ")}
                        </span>
                    </div>
                </td>
                <td className="p-4 text-primary font-bold">
                    <Link href={`/invoice/${invoice.id}`} className="hover:underline">View</Link>
                </td>
            </tr>
        );
    };

    const renderMobileCard = (invoice) => {
        const rawType = getInvoiceType(invoice);
        const typeLower = rawType.toLowerCase();
        const typeLabel = rawType.replace(/_/g, " ").toLowerCase();
        const statusKey = String(invoice?.status || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
        return (
            <div key={invoice.id} className="border-b border-line p-4 font-mono text-ink last:border-0">
                <div className="flex justify-between items-start mb-3">
                    <p className="font-bold text-ink">{getInvoiceNumber(invoice)}</p>
                    <span className={`${statusBg[statusKey] || "bg-soft text-mute"} px-2 py-0.5 rounded-full text-[10px] font-bold uppercase`}>
                        {String(invoice.status || "—").replace(/_/g, " ")}
                    </span>
                </div>
                
                <div className="flex items-center space-x-2 mb-4">
                    <div className="flex items-center justify-center w-6 h-6 rounded-full border border-line">
                        {typeLower === "rent" && <GiReceiveMoney className="text-sm text-secondary-600" />}
                        {(typeLower === "shortlet" || typeLower === "booking") && <GiReceiveMoney className="text-sm text-green-600" />}
                        {(typeLower === "service" || typeLower === "maintenance" || typeLower === "service_charge" || typeLower === "utility" || typeLower === "other") && <IoCalendarOutline className="text-sm text-primary-600" />}
                    </div>
                    <span className="capitalize text-xs font-semibold text-ink">{typeLabel}</span>
                </div>

                <p className="text-xs text-mute mb-4 line-clamp-1">{getInvoiceDescription(invoice)}</p>
                
                <div className="grid grid-cols-2 gap-3 mb-4 bg-soft/60 p-3 rounded-lg text-xs">
                    <div className="flex flex-col">
                        <span className="text-mute uppercase font-bold text-[9px] mb-1">Amount</span>
                        <span className="font-bold text-ink">{formatCurrency(getInvoiceAmount(invoice), invoice.currency || "NGN")}</span>
                    </div>
                    <div className="flex flex-col">
                        <span className="text-mute uppercase font-bold text-[9px] mb-1">Due Date</span>
                        <span className="text-ink">{formatSafeDate(invoice.dueDate)}</span>
                    </div>
                </div>

                <div className="flex justify-end">
                    <Link href={`/invoice/${invoice.id}`} className="text-primary font-bold text-xs underline">View Full Invoice</Link>
                </div>
            </div>
        );
    };

    return (
        <DataTable
            title="Invoice list"
            headers={tableHeadings}
            data={invoiceList}
            renderRow={renderRow}
            renderMobileCard={renderMobileCard}
            showPagination={false}
            headerActions={<UserFilterMenu />}
        />
    );
}


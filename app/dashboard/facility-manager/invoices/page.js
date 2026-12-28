import { Suspense } from "react";
import HeroBand from "@/app/_components/HeroBand";
import InvoiceListTable from "@/app/_components/InvoiceListTable";
import InvoiceSummary from "@/app/_components/InvoiceSummary";
import MobileDashboardHeader from "@/app/_components/MobileDashboardHeader";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import { getAllInvoices } from "@/app/_lib/data-services";
import { getSettledErrorMessages } from "@/app/_lib/api-error";
import { formatCurrency } from "@/app/_lib/utils";

const PAID_STATUSES = new Set(["paid", "completed", "success", "successful"]);
const CLOSED_UNPAID_STATUSES = new Set([
  "cancelled",
  "canceled",
  "void",
  "refunded",
]);
const OVERDUE_STATUSES = new Set(["overdue", "past_due", "past due"]);

function getStatus(inv) {
  return String(inv?.status || "").trim().toLowerCase();
}

function parseAmount(inv) {
  const n = Number(inv?.total ?? inv?.amount ?? inv?.subtotal ?? inv?.total_amount ?? 0);
  return Number.isFinite(n) ? n : 0;
}

export default async function Page() {
  const results = await Promise.allSettled([getAllInvoices()]);
  const dataErrorMessages = getSettledErrorMessages(results);
  const rawInvoices =
    results[0].status === "fulfilled" ? results[0].value : [];
  const list = Array.isArray(rawInvoices) ? rawInvoices : [];

  const displayCurrency = list[0]?.currency || "NGN";
  const paid = list.filter((inv) => PAID_STATUSES.has(getStatus(inv)));
  const outstanding = list.filter((inv) => {
    const status = getStatus(inv);
    return !PAID_STATUSES.has(status) && !CLOSED_UNPAID_STATUSES.has(status);
  });
  const overdue = list.filter((inv) => OVERDUE_STATUSES.has(getStatus(inv)));

  const collected = paid.reduce((sum, inv) => sum + parseAmount(inv), 0);
  const outstandingAmount = outstanding.reduce(
    (sum, inv) => sum + parseAmount(inv),
    0
  );

  const heroStats = [
    { label: "Invoices", value: list.length, hint: "All invoices created" },
    {
      label: "Collected",
      value: formatCurrency(collected, displayCurrency),
      hint: `${paid.length} paid`,
    },
    {
      label: "Outstanding",
      value: formatCurrency(outstandingAmount, displayCurrency),
      hint: `${outstanding.length} unpaid`,
    },
    {
      label: "Overdue",
      value: overdue.length,
      hint: overdue.length ? "Needs follow-up" : "All clear",
    },
  ];

  const today = new Date().toLocaleDateString("en-NG", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="flex flex-col gap-6 p-2 lg:gap-8">
      {dataErrorMessages.length > 0 ? (
        <DataErrorNotice messages={dataErrorMessages} />
      ) : null}
      <MobileDashboardHeader />

      <HeroBand
        tagline={`Billing console · ${today}`}
        title="Invoices"
        description="All invoices created across your organization — track draft, issued, paid, and overdue balances."
        stats={heroStats}
      />

      <InvoiceSummary invoices={list} />

      <Suspense fallback={<div className="spinner" />}>
        <InvoiceListTable invoices={list} />
      </Suspense>
    </div>
  );
}

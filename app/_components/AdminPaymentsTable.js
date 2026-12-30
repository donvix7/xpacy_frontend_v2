"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Building2,
  Calendar,
  CreditCard,
  Eye,
  Layers,
  Pencil,
  Receipt,
  Search,
  X,
} from "lucide-react";
import DataTable from "./DataTable";
import Modal from "./Modal";
import StatusChips from "./StatusChips";
import TableItemOptionsMenu from "./TableItemOptionsMenu";
import UpdateSubscriptionPaymentModal from "./UpdateSubscriptionPaymentModal";

const STATUS_FILTERS = [
  { key: "ALL", label: "All" },
  { key: "SUCCESSFUL", label: "Successful" },
  { key: "PENDING", label: "Pending" },
  { key: "FAILED", label: "Failed" },
];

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

function formatLimit(value) {
  if (value === null || value === undefined || value === "") return "Unlimited";
  const num = Number(value);
  return Number.isFinite(num) ? num.toLocaleString() : String(value);
}

function formatDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString("en-NG", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

function titleCase(value) {
  if (!value) return "—";
  return String(value)
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function getPaymentDetailsHref(row) {
  const targetId = row?.id || row?._id || row?._rowKey;
  return `/dashboard/admin/payments/${encodeURIComponent(String(targetId || ""))}`;
}

function formatPayerLabel(initiatedBy) {
  if (!initiatedBy) return "";
  if (typeof initiatedBy === "string") return initiatedBy;
  const fullName = [initiatedBy.firstName, initiatedBy.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();
  if (fullName && initiatedBy.email) return `${fullName} (${initiatedBy.email})`;
  return fullName || initiatedBy.email || "";
}

export default function AdminPaymentsTable({ payments = [] }) {
  const [previewPayment, setPreviewPayment] = useState(null);
  const [editingPayment, setEditingPayment] = useState(null);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const statusCounts = useMemo(() => {
    const counts = { ALL: payments.length, SUCCESSFUL: 0, PENDING: 0, FAILED: 0 };
    for (const row of payments) {
      const key = String(row?._status || "").toUpperCase();
      if (key in counts) counts[key] += 1;
    }
    return counts;
  }, [payments]);

  const filteredPayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return payments.filter((row) => {
      if (statusFilter !== "ALL" && row?._status !== statusFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          row?._planName,
          row?._planSlug,
          row?._planType,
          row?._interval,
          row?._rawStatus,
          row?.id,
          row?.reference,
          row?.transactionRef,
          row?._amount,
        ]
          .filter((v) => v !== null && v !== undefined && v !== "")
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [payments, statusFilter, searchQuery]);

  const hasActiveFilters = statusFilter !== "ALL" || searchQuery.trim() !== "";

  const clearFilters = () => {
    setStatusFilter("ALL");
    setSearchQuery("");
  };

  const columns = [
    {
      heading: "Plan",
      render: (row) => (
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-ink">{row._planName}</span>
            {row._planSlug ? (
              <span className="rounded-md bg-soft px-1.5 py-0.5 font-mono text-[10.5px] text-mute">
                {row._planSlug}
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 text-xs text-mute">
            {titleCase(row._planType)}
            {row._durationDays ? ` · ${row._durationDays} days` : ""}
          </p>
        </div>
      ),
    },
    {
      heading: "Amount",
      render: (row) => (
        <div className="space-y-0.5 whitespace-nowrap">
          <p className="font-mono text-sm font-semibold text-ink tabular-nums">
            {formatCurrency(row._amount, row._currency)}
          </p>
          <p className="text-[11px] text-mute">{titleCase(row._interval)}</p>
        </div>
      ),
    },
    {
      heading: "Orgs",
      align: "center",
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-ink tabular-nums">
          {formatLimit(row._maxOrganizations)}
        </span>
      ),
    },
    {
      heading: "Properties",
      align: "center",
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-ink tabular-nums">
          {formatLimit(row._maxProperties)}
        </span>
      ),
    },
    {
      heading: "Buildings",
      align: "center",
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-ink tabular-nums">
          {formatLimit(row._maxBuildings)}
        </span>
      ),
    },
    {
      heading: "Units",
      align: "center",
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-ink tabular-nums">
          {formatLimit(row._maxUnits)}
        </span>
      ),
    },
    {
      heading: "Period / Date",
      render: (row) => {
        const endDate = row?.endDate || row?.subscription?.endDate || null;
        return (
          <div className="space-y-0.5 whitespace-nowrap">
            <p className="font-mono text-xs text-ink">{formatDate(row._paidAt)}</p>
            {endDate ? (
              <p className="text-[11px] text-mute">Ends {formatDate(endDate)}</p>
            ) : null}
          </div>
        );
      },
    },
    {
      heading: "Status",
      center: true,
      render: (row) => (
        <div className="flex justify-center">
          <StatusChips status={String(row._rawStatus || "pending").toLowerCase()} />
        </div>
      ),
    },
    {
      heading: "",
      align: "right",
      render: (row) => (
        <div className="flex justify-end">
          <TableItemOptionsMenu
            menuId={`admin-payment-menu-${row._rowKey}`}
            actions={[
              {
                label: "Preview",
                icon: <Eye className="h-4 w-4" aria-hidden="true" />,
                onClick: () => setPreviewPayment(row),
              },
              {
                label: "Update payment",
                icon: <Pencil className="h-4 w-4" aria-hidden="true" />,
                onClick: () => setEditingPayment(row),
              },
              {
                label: "View payment",
                icon: <ArrowUpRight className="h-4 w-4" aria-hidden="true" />,
                href: getPaymentDetailsHref(row),
              },
            ]}
          />
        </div>
      ),
    },
  ];

  const previewHref = previewPayment ? getPaymentDetailsHref(previewPayment) : "#";
  const previewEndDate =
    previewPayment?.endDate || previewPayment?.subscription?.endDate || null;
  const previewCreatedAt = previewPayment?.createdAt || null;
  const previewPayer = formatPayerLabel(previewPayment?.initiatedBy);

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTERS.map((opt) => {
            const active = statusFilter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setStatusFilter(opt.key)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-medium transition-colors ${
                  active
                    ? "border-primary bg-primary text-white"
                    : "border-line bg-white text-mute hover:border-gray-300 hover:text-ink"
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                    active ? "bg-white/20 text-white" : "bg-soft text-mute"
                  }`}
                >
                  {statusCounts[opt.key] ?? 0}
                </span>
              </button>
            );
          })}

          {hasActiveFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-mute transition-colors hover:bg-soft hover:text-ink"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear filters
            </button>
          ) : null}
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mute"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search plan, ref, status..."
            aria-label="Search payments"
            className="w-full rounded-lg border border-line bg-white py-2 pl-9 pr-8 text-[13px] text-ink placeholder:text-mute focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-mute hover:text-ink"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Table / Empty Filter State */}
      {filteredPayments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-white px-4 py-10 text-center">
          <p className="text-sm font-medium text-mute">
            No payments match your current filters.
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-soft"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      ) : (
        <DataTable
          data={filteredPayments}
          columns={columns}
          rowKey={(row) => row._rowKey}
          showPagination={filteredPayments.length > 10}
          pageSize={10}
          className="p-0! border-none shadow-none"
        />
      )}

      {/* Preview Modal */}
      <Modal.Window
        open={Boolean(previewPayment)}
        onClose={() => setPreviewPayment(null)}
        className="max-w-lg"
        ariaLabel="Payment details preview"
      >
        {previewPayment && (
          <div className="flex max-h-[85vh] flex-col">
            {/* Header */}
            <div className="flex items-start gap-3.5 border-b border-line bg-soft/40 px-5 py-4 pr-12 sm:px-6">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <CreditCard className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="truncate text-base font-semibold text-ink">
                    {previewPayment._planName}
                  </h3>
                  <StatusChips
                    status={String(previewPayment._rawStatus || "pending").toLowerCase()}
                  />
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-mute">
                  {previewPayment._planSlug ? (
                    <span className="rounded-md bg-soft px-1.5 py-0.5 font-mono text-[10.5px] text-mute">
                      {previewPayment._planSlug}
                    </span>
                  ) : null}
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    {formatDate(previewPayment._paidAt)}
                  </span>
                </div>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs sm:p-6">
              {/* Billing & Pricing */}
              <div className="space-y-3 rounded-xl border border-line bg-soft/40 p-4">
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-mute">
                  <Layers className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Billing &amp; Pricing</span>
                </div>
                <dl className="space-y-2.5">
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Amount</dt>
                    <dd className="font-mono font-semibold text-ink">
                      {formatCurrency(previewPayment._amount, previewPayment._currency)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Billing Interval</dt>
                    <dd className="font-medium text-ink">
                      {titleCase(previewPayment._interval)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Plan Type / Duration</dt>
                    <dd className="font-medium text-ink">
                      {titleCase(previewPayment._planType)}
                      {previewPayment._durationDays
                        ? ` · ${previewPayment._durationDays} days`
                        : ""}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 border-t border-line pt-2.5">
                    <dt className="text-mute">Monthly</dt>
                    <dd className="font-mono font-medium text-ink">
                      {formatCurrency(
                        previewPayment._monthlyPrice,
                        previewPayment._currency
                      )}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Quarterly</dt>
                    <dd className="font-mono font-medium text-ink">
                      {formatCurrency(
                        previewPayment._quarterlyPrice,
                        previewPayment._currency
                      )}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Yearly</dt>
                    <dd className="font-mono font-medium text-ink">
                      {formatCurrency(
                        previewPayment._yearlyPrice,
                        previewPayment._currency
                      )}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Plan Limits */}
              <div className="space-y-3 rounded-xl border border-line bg-soft/40 p-4">
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-mute">
                  <Building2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Plan Limits</span>
                </div>
                <dl className="space-y-2.5">
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Organizations</dt>
                    <dd className="font-mono font-semibold text-ink">
                      {formatLimit(previewPayment._maxOrganizations)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Properties</dt>
                    <dd className="font-mono font-semibold text-ink">
                      {formatLimit(previewPayment._maxProperties)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Buildings</dt>
                    <dd className="font-mono font-semibold text-ink">
                      {formatLimit(previewPayment._maxBuildings)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Units</dt>
                    <dd className="font-mono font-semibold text-ink">
                      {formatLimit(previewPayment._maxUnits)}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Payment Metadata */}
              <div className="space-y-3 rounded-xl border border-line bg-soft/40 p-4">
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-mute">
                  <Receipt className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Payment Details &amp; Timeline</span>
                </div>
                <dl className="space-y-2.5">
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Paid Date</dt>
                    <dd className="font-mono font-medium text-ink">
                      {formatDate(previewPayment._paidAt)}
                    </dd>
                  </div>
                  {previewCreatedAt ? (
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-mute">Created</dt>
                      <dd className="font-mono font-medium text-ink">
                        {formatDate(previewCreatedAt)}
                      </dd>
                    </div>
                  ) : null}
                  {previewEndDate ? (
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-mute">End Date</dt>
                      <dd className="font-mono font-medium text-ink">
                        {formatDate(previewEndDate)}
                      </dd>
                    </div>
                  ) : null}
                  {previewPayment.reference ? (
                    <div className="flex items-start justify-between gap-4">
                      <dt className="shrink-0 text-mute">Reference</dt>
                      <dd className="break-all text-right font-mono font-medium text-ink">
                        {previewPayment.reference}
                      </dd>
                    </div>
                  ) : null}
                  {previewPayment.transactionRef ? (
                    <div className="flex items-start justify-between gap-4">
                      <dt className="shrink-0 text-mute">Transaction Ref</dt>
                      <dd className="break-all text-right font-mono font-medium text-ink">
                        {previewPayment.transactionRef}
                      </dd>
                    </div>
                  ) : null}
                  {previewPayment.channel ? (
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-mute">Channel</dt>
                      <dd className="font-medium capitalize text-ink">
                        {previewPayment.channel}
                      </dd>
                    </div>
                  ) : null}
                  {previewPayer ? (
                    <div className="flex items-start justify-between gap-4">
                      <dt className="shrink-0 text-mute">Initiated By</dt>
                      <dd className="text-right font-medium text-ink">
                        {previewPayer}
                      </dd>
                    </div>
                  ) : null}
                  {previewPayment.notes ? (
                    <div className="space-y-1 border-t border-line pt-2.5">
                      <dt className="text-mute">Notes</dt>
                      <dd className="leading-relaxed text-ink">
                        {previewPayment.notes}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-2.5 border-t border-line bg-soft/30 px-5 py-3.5 sm:px-6">
              <button
                type="button"
                onClick={() => setPreviewPayment(null)}
                className="cursor-pointer rounded-lg border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-soft"
              >
                Close
              </button>
              <Link
                href={previewHref}
                onClick={() => setPreviewPayment(null)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary/90"
              >
                <span>View payment</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}
      </Modal.Window>

      <UpdateSubscriptionPaymentModal
        payment={editingPayment}
        open={Boolean(editingPayment)}
        onClose={() => setEditingPayment(null)}
      />
    </div>
  );
}

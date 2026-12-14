"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Building2,
  Calendar,
  CreditCard,
  Eye,
  Layers,
  Receipt,
} from "lucide-react";
import DataTable from "./DataTable";
import Modal from "./Modal";
import StatusChips from "./StatusChips";
import TableItemOptionsMenu from "./TableItemOptionsMenu";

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
      heading: "Date",
      render: (row) => (
        <span className="whitespace-nowrap font-mono text-xs text-mute">
          {formatDate(row._paidAt)}
        </span>
      ),
    },
    {
      heading: "Status",
      center: true,
      render: (row) => (
        <div className="flex justify-center">
          <StatusChips status={String(row._rawStatus || "active").toLowerCase()} />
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
  const previewPayer = formatPayerLabel(previewPayment?.initiatedBy);
  const hasMetadata = Boolean(
    previewPayment &&
      (previewPayment.reference ||
        previewPayment.transactionRef ||
        previewPayment.channel ||
        previewPayer ||
        previewEndDate ||
        previewPayment.notes)
  );

  return (
    <>
      <DataTable
        data={payments}
        columns={columns}
        rowKey={(row) => row._rowKey}
        showPagination={payments.length > 10}
        pageSize={10}
        className="p-0! border-none shadow-none"
      />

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
                    status={String(previewPayment._rawStatus || "active").toLowerCase()}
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
                      {previewPayment._maxOrganizations ?? 0}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Properties</dt>
                    <dd className="font-mono font-semibold text-ink">
                      {previewPayment._maxProperties ?? 0}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Buildings</dt>
                    <dd className="font-mono font-semibold text-ink">
                      {previewPayment._maxBuildings ?? 0}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Units</dt>
                    <dd className="font-mono font-semibold text-ink">
                      {previewPayment._maxUnits ?? 0}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Payment Metadata */}
              {hasMetadata && (
                <div className="space-y-3 rounded-xl border border-line bg-soft/40 p-4">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-mute">
                    <Receipt className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>Payment Metadata</span>
                  </div>
                  <dl className="space-y-2.5">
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
                    {previewEndDate ? (
                      <div className="flex items-center justify-between gap-4">
                        <dt className="text-mute">Subscription End Date</dt>
                        <dd className="font-mono font-medium text-ink">
                          {formatDate(previewEndDate)}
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
              )}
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
    </>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Landmark,
  Loader2,
  ShieldCheck,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import Modal from "@/app/_components/Modal";

function formatAmount(amount, currency = "NGN") {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric)) return `${currency} 0`;
  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: String(currency || "NGN").toUpperCase(),
      maximumFractionDigits: 0,
    }).format(numeric);
  } catch {
    return `${currency} ${numeric.toLocaleString()}`;
  }
}

function getKycBannerMeta(status) {
  const normalized = String(status || "UNVERIFIED").trim().toUpperCase();
  if (normalized === "VERIFIED" || normalized === "APPROVED" || normalized === "COMPLETED") {
    return {
      key: "VERIFIED",
      badge: "KYC Verified",
      title: "Identity verified",
      description:
        "Your KYC verification is complete. Instant virtual account deposits and wallet credits are enabled.",
      icon: ShieldCheck,
      wrapper:
        "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
      badgeClass:
        "bg-emerald-500/20 text-emerald-700 dark:text-emerald-200",
      ctaLabel: null,
    };
  }
  if (normalized === "PENDING" || normalized === "IN_REVIEW" || normalized === "SUBMITTED") {
    return {
      key: "PENDING",
      badge: "KYC Pending Review",
      title: "Verification in progress",
      description:
        "Your KYC documents are under review. Transfers will reflect once review completes or limits allow.",
      icon: Clock,
      wrapper:
        "border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300",
      badgeClass:
        "bg-amber-500/20 text-amber-800 dark:text-amber-200",
      ctaLabel: "View KYC status",
    };
  }
  return {
    key: "UNVERIFIED",
    badge: "KYC Required",
    title: "KYC not yet completed",
    description:
      "Complete KYC verification to unlock full deposit limits and ensure uninterrupted virtual account funding.",
    icon: AlertTriangle,
    wrapper:
      "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300",
    badgeClass:
      "bg-amber-500/20 text-amber-800 dark:text-amber-200",
    ctaLabel: "Complete KYC",
  };
}

export default function FundWalletInstructionsModal({
  open,
  onClose,
  onConfirm,
  isPending = false,
  amount = 0,
  currency = "NGN",
  vaNumber = "",
  vaName = "",
  vaBank = "",
  kycStatus = "UNVERIFIED",
  kycHref = "/dashboard/user/kyc",
  settingsHref = "/dashboard/user/wallet/settings",
}) {
  const [copiedField, setCopiedField] = useState(null);

  const hasAccount = Boolean(String(vaNumber || "").trim());
  const displayBank = vaBank || "Nombank MFB";
  const displayAccountName = vaName || "XPACY Account";
  const displayAmount = formatAmount(amount, currency);
  const kycMeta = getKycBannerMeta(kycStatus);
  const KycIcon = kycMeta.icon;

  const handleCopy = async (field, value, label) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      toast.success(`${label} copied!`);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      toast.error(`Could not copy ${label.toLowerCase()}`);
    }
  };

  return (
    <Modal.Window
      open={open}
      onClose={onClose}
      closeOnOverlayClick={!isPending}
      closeOnEscape={!isPending}
      hideCloseButton
      className="max-w-xl"
    >
      <div className="flex max-h-[88vh] flex-col bg-card text-ink">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Landmark className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="font-sans text-lg font-bold text-ink">
                Complete Your Bank Transfer
              </h3>
              <p className="text-xs text-mute">
                Follow the instructions below to fund your wallet
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            disabled={isPending}
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-mute transition-colors hover:bg-soft hover:text-ink disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Top KYC Status Banner */}
          <div
            role="status"
            className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 ${kycMeta.wrapper}`}
          >
            <div className="flex items-start gap-2.5">
              <KycIcon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${kycMeta.badgeClass}`}
                  >
                    {kycMeta.badge}
                  </span>
                  <span className="text-xs font-bold">{kycMeta.title}</span>
                </div>
                <p className="text-[11.5px] leading-relaxed opacity-90">
                  {kycMeta.description}
                </p>
              </div>
            </div>
            {kycMeta.ctaLabel && (
              <Link
                href={kycHref}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-current/25 bg-card/80 px-2.5 py-1 text-[11px] font-bold text-ink transition hover:bg-card"
              >
                <span>{kycMeta.ctaLabel}</span>
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            )}
          </div>

          {/* Designated Account & Amount Card */}
          <div className="rounded-xl border border-line bg-soft/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-mute">
                Designated Account Details
              </span>
            </div>

            <div className="mt-3 flex items-center justify-between gap-3 border-b border-line/60 pb-3">
              <div>
                <p className="text-[11px] font-medium text-mute">
                  Amount to Transfer
                </p>
                <p className="mt-0.5 font-mono text-base font-extrabold text-primary tabular-nums">
                  {displayAmount}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleCopy("amount", String(Number(amount) || 0), "Amount")
                }
                aria-label="Copy transfer amount"
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-card px-2.5 py-1.5 text-xs font-semibold text-ink transition hover:bg-soft"
              >
                {copiedField === "amount" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-mute" aria-hidden="true" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            {hasAccount ? (
              <div className="mt-3 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-medium text-mute">Bank Name</p>
                    <p className="mt-0.5 text-sm font-semibold text-ink">
                      {displayBank}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-line/60 pt-3">
                  <div>
                    <p className="text-[11px] font-medium text-mute">
                      Account Number
                    </p>
                    <p className="mt-0.5 font-mono text-lg font-extrabold tracking-wider text-ink tabular-nums">
                      {vaNumber}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy("number", vaNumber, "Account number")}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-card px-2.5 py-1.5 text-xs font-semibold text-ink transition hover:bg-soft"
                  >
                    {copiedField === "number" ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-mute" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-line/60 pt-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-mute">
                      Account Name
                    </p>
                    <p className="mt-0.5 truncate text-sm font-semibold text-ink">
                      {displayAccountName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy("name", displayAccountName, "Account name")
                    }
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-card px-2.5 py-1.5 text-xs font-semibold text-ink transition hover:bg-soft"
                  >
                    {copiedField === "name" ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-mute" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3 rounded-lg border border-dashed border-line bg-card p-4 text-center">
                <p className="text-xs font-semibold text-ink">
                  No virtual account provisioned yet
                </p>
                <p className="mt-1 text-[11.5px] text-mute">
                  Activate your virtual account first so you have a designated account number to receive transfers.
                </p>
                <Link
                  href={settingsHref}
                  className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                >
                  <span>Activate virtual account</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            )}
          </div>

          {/* Step-by-Step Transfer Instructions */}
          <div className="space-y-3 rounded-xl border border-line bg-card p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-mute">
              How to send your funds
            </p>
            <ol className="space-y-2.5 text-xs leading-relaxed text-ink">
              <li className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-[11px] font-bold text-primary">
                  1
                </span>
                <span>
                  Open your mobile banking app or USSD transfer menu.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-[11px] font-bold text-primary">
                  2
                </span>
                <span>
                  Select <strong className="font-semibold">{displayBank}</strong>,
                  enter account number{" "}
                  <strong className="font-mono font-semibold">
                    {vaNumber || "your virtual account"}
                  </strong>
                  , and confirm the recipient name displays as{" "}
                  <strong className="font-semibold">{displayAccountName}</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-[11px] font-bold text-primary">
                  3
                </span>
                <span>
                  Transfer exactly{" "}
                  <strong className="font-mono font-semibold text-primary">
                    {displayAmount}
                  </strong>{" "}
                  and click{" "}
                  <strong className="font-semibold">
                    I&apos;ve Sent the Funds
                  </strong>{" "}
                  below so Nomba can confirm and credit your wallet.
                </span>
              </li>
            </ol>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse gap-2.5 border-t border-line px-6 py-4 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            disabled={isPending}
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-line bg-card px-4 py-2.5 text-xs font-semibold text-ink transition-colors hover:bg-soft disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!hasAccount || isPending}
            onClick={onConfirm}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Confirming Transfer…</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>I&apos;ve Sent the Funds</span>
              </>
            )}
          </button>
        </div>
      </div>
    </Modal.Window>
  );
}

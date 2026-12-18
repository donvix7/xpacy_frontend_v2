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
  CreditCard,
  Landmark,
  Send,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import Modal from "@/app/_components/Modal";
import SpinnerMini from "@/app/_components/SpinnerMini";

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
  balance = 0,
  currency = "NGN",
  vaNumber = "",
  vaName = "",
  vaBank = "",
  paymentMethod = "NOMBA",
  onPaymentMethodChange,
  responseLog = null,
  kycStatus = "UNVERIFIED",
  kycHref = "/dashboard/user/kyc",
  settingsHref = "/dashboard/user/wallet/settings",
}) {
  const [copiedField, setCopiedField] = useState(null);

  const hasAccount = Boolean(String(vaNumber || "").trim());
  const displayBank = vaBank || "Nombank MFB";
  const displayAccountName = vaName || "XPACY Account";
  const displayAmount = formatAmount(amount, currency);
  const displayCurrency = String(currency || "NGN").toUpperCase();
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
      className="max-w-2xl"
    >
      <div className="flex max-h-[88vh] flex-col bg-card text-ink">
        {/* Header matching Subscriptions Secure Checkout Modal */}
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Secure payment checkout
              </span>
              <span className="rounded-full border border-line px-2 py-0.5 font-mono text-[10.5px] uppercase text-mute">
                {displayCurrency}
              </span>
            </div>
            <h3 className="mt-1.5 font-sans text-lg font-bold text-ink">
              Wallet Top-Up — {displayAmount}
            </h3>
            <p className="mt-0.5 truncate font-mono text-[11px] text-mute">
              Choose a payment provider. Payment status updates after the provider confirms it.
            </p>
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

          {/* Wallet Deposit Details Card */}
          <div className="rounded-xl border border-line bg-soft/60 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span className="text-xs font-bold uppercase tracking-wider text-mute">
                    Wallet Deposit Details
                  </span>
                </div>
                <p className="mt-1.5 text-base font-bold text-ink">
                  Instant Wallet Funding
                </p>
                <p className="text-xs text-mute">
                  Currency:{" "}
                  <span className="font-mono font-semibold text-ink">
                    {displayCurrency}
                  </span>
                </p>
              </div>

              <div className="text-left sm:text-right">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-mute">
                  Amount to Transfer
                </p>
                <div className="mt-0.5 flex items-center gap-2 sm:justify-end">
                  <span className="font-mono text-xl font-extrabold text-primary tabular-nums">
                    {displayAmount}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy("amount", String(Number(amount) || 0), "Amount")
                    }
                    aria-label="Copy transfer amount"
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-line bg-card px-2 py-0.5 text-[11px] font-semibold text-ink transition hover:bg-soft"
                  >
                    {copiedField === "amount" ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-500" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3 text-mute" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <ul className="mt-3 space-y-1.5 text-xs text-ink">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
                <span>
                  Send <strong className="font-mono">{displayAmount}</strong> to your designated virtual account below via mobile banking or USSD, or continue with your selected provider.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
                <span>
                  Confirm recipient displays as{" "}
                  <strong>{displayAccountName}</strong> ({displayBank}) before authorizing transfer.
                </span>
              </li>
            </ul>
          </div>

          {/* Current User Virtual Account Details Card */}
          <div className="rounded-xl border border-line bg-soft/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <Landmark className="h-4 w-4 text-primary" aria-hidden="true" />
                <span className="text-xs font-bold uppercase tracking-wider text-mute">
                  Your Virtual Account
                </span>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-2.5 py-1 text-xs">
                <Wallet className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span className="text-mute">Balance:</span>
                <span className="font-mono font-bold text-ink">
                  {formatAmount(balance, displayCurrency)}
                </span>
              </div>
            </div>

            {hasAccount ? (
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <p className="text-[11px] font-medium text-mute">Bank Name</p>
                  <p className="mt-0.5 text-xs font-semibold text-ink">
                    {displayBank}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-mute">Account Name</p>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <span className="truncate text-xs font-semibold text-ink">
                      {displayAccountName}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy("name", displayAccountName, "Account name")
                      }
                      aria-label="Copy virtual account name"
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-line bg-card px-2 py-0.5 text-[11px] font-semibold text-ink transition hover:bg-soft"
                    >
                      {copiedField === "name" ? (
                        <Check className="h-3 w-3 text-emerald-500" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3 w-3 text-mute" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-mute">Account Number</p>
                  <div className="mt-0.5 flex items-center gap-2">
                    <span className="font-mono text-sm font-bold tracking-wider text-ink tabular-nums">
                      {vaNumber}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy("number", vaNumber, "Account number")
                      }
                      aria-label="Copy virtual account number"
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-line bg-card px-2 py-0.5 text-[11px] font-semibold text-ink transition hover:bg-soft"
                    >
                      {copiedField === "number" ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-500" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3 text-mute" aria-hidden="true" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-mute">
                <span>No virtual account linked to your wallet yet.</span>
                <Link
                  href={settingsHref}
                  className="font-semibold text-primary hover:underline"
                >
                  Manage Wallet →
                </Link>
              </div>
            )}
          </div>

          {/* Payment Provider Selector matching PricingCards */}
          {typeof onPaymentMethodChange === "function" && (
            <label className="block space-y-1.5 text-xs font-semibold text-mute">
              Payment provider
              <select
                value={paymentMethod}
                onChange={(event) => onPaymentMethodChange(event.target.value)}
                className="w-full rounded-lg border border-line bg-card px-3 py-2.5 text-sm text-ink"
              >
                <option value="NOMBA">Nomba</option>
                <option value="PAYSTACK">Paystack</option>
              </select>
            </label>
          )}

          {/* Error Response Output */}
          {responseLog && (
            <p
              role="alert"
              className="rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-ink"
            >
              {responseLog}
            </p>
          )}
        </div>

        {/* Footer matching Subscriptions Checkout Modal */}
        <div className="flex flex-col-reverse gap-2.5 border-t border-line px-6 py-4 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            disabled={isPending}
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-line bg-card px-4 py-2.5 font-mono text-xs font-medium text-ink transition-colors hover:bg-soft disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={onConfirm}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 font-mono text-xs font-semibold text-white transition-colors hover:bg-primary/90 disabled:opacity-60"
          >
            {isPending ? (
              <SpinnerMini />
            ) : (
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isPending ? "Sending Request..." : "Continue to payment"}</span>
          </button>
        </div>
      </div>
    </Modal.Window>
  );
}

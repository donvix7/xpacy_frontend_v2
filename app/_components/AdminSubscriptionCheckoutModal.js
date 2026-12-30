"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  X,
} from "lucide-react";
import Modal from "./Modal";
import { createAdminSubscriptionCheckout } from "@/app/_lib/action";

const PAYMENT_METHODS = [
  { value: "GATEWAY", label: "Gateway" },
  { value: "WALLET", label: "Wallet" },
];

const BILLING_INTERVALS = [
  { value: "MONTHLY", label: "Monthly" },
  { value: "QUARTERLY", label: "Quarterly" },
  { value: "YEARLY", label: "Yearly" },
];

const emptyForm = {
  subscriptionId: "",
  paymentMethod: "GATEWAY",
  billingInterval: "MONTHLY",
};

export default function AdminSubscriptionCheckoutModal({ subscriptions = [] }) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setForm(emptyForm);
      setError("");
      setResult(null);
      setCopied(false);
    }
  }, [isOpen]);

  const update = (key, value) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const canSubmit = !isPending && form.subscriptionId.trim() !== "";

  const handleCopy = async () => {
    if (!result?.checkoutUrl) return;
    try {
      await navigator.clipboard.writeText(result.checkoutUrl);
      setCopied(true);
      toast.success("Checkout link copied.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy link.");
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canSubmit) return;

    setError("");
    setResult(null);
    startTransition(async () => {
      try {
        const res = await createAdminSubscriptionCheckout({
          subscriptionId: form.subscriptionId.trim(),
          paymentMethod: form.paymentMethod,
          billingInterval: form.billingInterval,
        });

        if (!res?.success) {
          const msg =
            res?.message || "Could not initialize subscription checkout.";
          setError(msg);
          toast.error(msg);
          return;
        }

        router.refresh();
        if (res.checkoutUrl) {
          setResult(res);
          toast.success(res.message || "Checkout link generated.");
          return;
        }

        toast.success(
          res.message || "Subscription checkout initialized successfully."
        );
        setIsOpen(false);
      } catch (err) {
        const msg = err?.message || "Something went wrong.";
        setError(msg);
        toast.error(msg);
      }
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-[12px] font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
      >
        <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
        Checkout
      </button>

      <Modal.Window
        open={isOpen}
        onClose={() => !isPending && setIsOpen(false)}
        hideCloseButton
        closeOnOverlayClick={!isPending}
        closeOnEscape={!isPending}
        className="max-w-lg"
        ariaLabelledBy="admin-checkout-title"
      >
        <div className="flex max-h-[85vh] flex-col">
          {/* Header */}
          <div className="relative flex items-start gap-3 border-b border-line bg-soft/50 px-5 py-5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-card text-side-active">
              <CreditCard className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 pr-6">
              <h2
                id="admin-checkout-title"
                className="text-[15px] font-semibold text-ink"
              >
                Subscription payment checkout
              </h2>
              <p className="mt-1 text-[12.5px] leading-relaxed text-mute">
                Initiate a gateway or wallet checkout for an existing
                subscription.
              </p>
            </div>
            <button
              type="button"
              onClick={() => !isPending && setIsOpen(false)}
              disabled={isPending}
              aria-label="Close dialog"
              className="absolute right-3.5 top-3.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-mute transition-colors hover:bg-soft hover:text-ink disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {result?.checkoutUrl ? (
            <div className="space-y-4 px-5 py-6 text-ink">
              <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-semibold">Checkout ready</p>
                  <p className="text-xs leading-relaxed text-emerald-800">
                    {result.reference
                      ? `Reference: ${result.reference}`
                      : "Share or open the checkout link below to complete payment."}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-mute">
                  Checkout link
                </p>
                <div className="flex items-center gap-2 rounded-lg border border-line bg-soft/40 p-2.5">
                  <span className="min-w-0 flex-1 truncate font-mono text-xs text-ink">
                    {result.checkoutUrl}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-line bg-white px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:bg-soft"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="xp-btn px-4 py-2 font-mono text-[12.5px]"
                >
                  Close
                </button>
                <a
                  href={result.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-[12.5px] font-semibold text-white shadow-sm transition-colors hover:bg-primary-800"
                >
                  <span>Open checkout</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-1 flex-col">
              <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 text-ink">
                {/* Subscription ID */}
                <div>
                  <label
                    htmlFor="ac-subscriptionId"
                    className="mb-1.5 block text-[10.5px] font-bold uppercase tracking-[0.14em] text-mute"
                  >
                    Subscription ID <span className="text-down">*</span>
                  </label>
                  <input
                    id="ac-subscriptionId"
                    type="text"
                    list={
                      subscriptions.length > 0
                        ? "ac-subscription-options"
                        : undefined
                    }
                    value={form.subscriptionId}
                    onChange={(e) => update("subscriptionId", e.target.value)}
                    disabled={isPending}
                    autoFocus
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="Enter subscription ID..."
                    className="w-full rounded-lg border border-line bg-card px-3 py-2 font-mono text-[12.5px] text-ink outline-none transition-colors focus:border-side-active focus:ring-2 focus:ring-side-active/20 disabled:bg-soft"
                  />
                  {subscriptions.length > 0 ? (
                    <datalist id="ac-subscription-options">
                      {subscriptions.map((sub) => (
                        <option
                          key={sub.id}
                          value={sub.id}
                          label={sub.label}
                        />
                      ))}
                    </datalist>
                  ) : null}
                </div>

                {/* Payment Method + Billing Interval */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="ac-paymentMethod"
                      className="mb-1.5 block text-[10.5px] font-bold uppercase tracking-[0.14em] text-mute"
                    >
                      Payment Method
                    </label>
                    <select
                      id="ac-paymentMethod"
                      value={form.paymentMethod}
                      onChange={(e) => update("paymentMethod", e.target.value)}
                      disabled={isPending}
                      className="w-full rounded-lg border border-line bg-card px-3 py-2 text-[12.5px] text-ink outline-none transition-colors focus:border-side-active focus:ring-2 focus:ring-side-active/20 disabled:bg-soft"
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="ac-billingInterval"
                      className="mb-1.5 block text-[10.5px] font-bold uppercase tracking-[0.14em] text-mute"
                    >
                      Billing Interval
                    </label>
                    <select
                      id="ac-billingInterval"
                      value={form.billingInterval}
                      onChange={(e) =>
                        update("billingInterval", e.target.value)
                      }
                      disabled={isPending}
                      className="w-full rounded-lg border border-line bg-card px-3 py-2 text-[12.5px] text-ink outline-none transition-colors focus:border-side-active focus:ring-2 focus:ring-side-active/20 disabled:bg-soft"
                    >
                      {BILLING_INTERVALS.map((i) => (
                        <option key={i.value} value={i.value}>
                          {i.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-down/30 bg-down-bg p-3 text-[12px] text-down"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{error}</span>
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-line bg-soft/40 px-5 py-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  disabled={isPending}
                  className="xp-btn px-4 py-2 font-mono text-[12.5px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-[12.5px] font-semibold text-white shadow-sm transition-all hover:bg-primary-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isPending ? (
                    <>
                      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      Starting…
                    </>
                  ) : (
                    <>
                      <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                      Start checkout
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </Modal.Window>
    </>
  );
}

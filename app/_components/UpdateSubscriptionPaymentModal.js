"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { AlertTriangle, Pencil, Save, X } from "lucide-react";
import Modal from "./Modal";
import { updateSubscriptionPayment } from "@/app/_lib/action";

const STATUSES = [
  {
    value: "PENDING",
    label: "Pending",
    activeClass: "border-amber-400 bg-amber-50 text-amber-800 ring-1 ring-amber-300",
    dotClass: "bg-amber-500",
  },
  {
    value: "SUCCESSFUL",
    label: "Successful",
    activeClass:
      "border-emerald-400 bg-emerald-50 text-emerald-800 ring-1 ring-emerald-300",
    dotClass: "bg-emerald-500",
  },
  {
    value: "FAILED",
    label: "Failed",
    activeClass: "border-red-400 bg-red-50 text-red-800 ring-1 ring-red-300",
    dotClass: "bg-red-500",
  },
  {
    value: "REFUNDED",
    label: "Refunded",
    activeClass: "border-sky-400 bg-sky-50 text-sky-800 ring-1 ring-sky-300",
    dotClass: "bg-sky-500",
  },
];

const CHANNELS = [
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "card", label: "Card" },
  { value: "cash", label: "Cash" },
  { value: "gateway", label: "Gateway" },
  { value: "manual", label: "Manual" },
];

function toDatetimeLocalValue(raw) {
  if (!raw) return "";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function UpdateSubscriptionPaymentModal({
  payment,
  open: controlledOpen,
  onClose: controlledOnClose,
}) {
  const router = useRouter();
  const isControlled = controlledOpen !== undefined;
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = isControlled ? controlledOpen : internalOpen;

  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState("PENDING");
  const [channel, setChannel] = useState("bank_transfer");
  const [paidAt, setPaidAt] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  const paymentId = String(payment?.id || payment?._id || "").trim();

  useEffect(() => {
    if (isOpen && payment) {
      const rawStatus = String(
        payment._rawStatus || payment.status || "PENDING"
      )
        .trim()
        .toUpperCase();
      setStatus(
        STATUSES.some((s) => s.value === rawStatus) ? rawStatus : "PENDING"
      );
      setChannel(String(payment.channel || "bank_transfer").trim());
      setPaidAt(toDatetimeLocalValue(payment.paidAt || payment._paidAt));
      setNotes(String(payment.notes || ""));
      setError("");
    }
  }, [isOpen, payment]);

  const handleClose = () => {
    if (isPending) return;
    if (isControlled) {
      controlledOnClose?.();
    } else {
      setInternalOpen(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!paymentId || isPending) return;

    setError("");
    startTransition(async () => {
      try {
        const res = await updateSubscriptionPayment(paymentId, {
          status,
          channel: channel.trim() || undefined,
          paidAt: paidAt.trim() || undefined,
          notes: notes.trim() || undefined,
        });

        if (!res?.success) {
          const msg = res?.message || "Could not update payment.";
          setError(msg);
          toast.error(msg);
          return;
        }

        toast.success(res.message || "Payment updated successfully.");
        handleClose();
        router.refresh();
      } catch (err) {
        const msg = err?.message || "Something went wrong.";
        setError(msg);
        toast.error(msg);
      }
    });
  };

  const hasCustomChannel =
    channel && !CHANNELS.some((c) => c.value === channel);

  return (
    <>
      {!isControlled && (
        <button
          type="button"
          onClick={() => setInternalOpen(true)}
          disabled={!paymentId}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3.5 py-1.5 text-[12px] font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          Update payment
        </button>
      )}

      <Modal.Window
        open={Boolean(isOpen)}
        onClose={handleClose}
        hideCloseButton
        closeOnOverlayClick={!isPending}
        closeOnEscape={!isPending}
        className="max-w-lg"
        ariaLabelledBy="update-payment-title"
      >
        <form onSubmit={handleSubmit} className="flex max-h-[85vh] flex-col">
          {/* Header */}
          <div className="relative flex items-start gap-3 border-b border-line bg-soft/50 px-5 py-5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-card text-side-active">
              <Pencil className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 pr-6">
              <h2
                id="update-payment-title"
                className="text-[15px] font-semibold text-ink"
              >
                Update subscription payment
              </h2>
              <p className="mt-1 text-[12.5px] leading-relaxed text-mute">
                {payment?.reference
                  ? `Reference: ${payment.reference}`
                  : "Modify status, channel, paid date, or notes."}
              </p>
            </div>
            <button
              type="button"
              onClick={handleClose}
              disabled={isPending}
              aria-label="Close dialog"
              className="absolute right-3.5 top-3.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-mute transition-colors hover:bg-soft hover:text-ink disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 text-ink">
            <fieldset disabled={isPending}>
              <legend className="mb-2 block text-[10.5px] font-bold uppercase tracking-[0.14em] text-mute">
                Status
              </legend>
              <div className="grid grid-cols-2 gap-2.5">
                {STATUSES.map((st) => {
                  const selected = status === st.value;
                  return (
                    <label
                      key={st.value}
                      className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-[12.5px] font-medium transition-all ${
                        selected
                          ? st.activeClass
                          : "border-line bg-card text-ink hover:border-gray-300 hover:bg-soft/60"
                      } ${isPending ? "cursor-not-allowed opacity-60" : ""}`}
                    >
                      <input
                        type="radio"
                        name="up-status"
                        value={st.value}
                        checked={selected}
                        onChange={(e) => setStatus(e.target.value)}
                        className="sr-only"
                      />
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                          selected
                            ? "border-current bg-white"
                            : "border-gray-300 bg-white"
                        }`}
                        aria-hidden="true"
                      >
                        {selected ? (
                          <span
                            className={`h-2 w-2 rounded-full ${st.dotClass}`}
                          />
                        ) : null}
                      </span>
                      <span>{st.label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <fieldset disabled={isPending}>
              <legend className="mb-2 block text-[10.5px] font-bold uppercase tracking-[0.14em] text-mute">
                Channel
              </legend>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {[
                  ...CHANNELS,
                  ...(hasCustomChannel
                    ? [{ value: channel, label: channel }]
                    : []),
                ].map((ch) => {
                  const selected = channel === ch.value;
                  return (
                    <label
                      key={ch.value}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-[12.5px] font-medium transition-all ${
                        selected
                          ? "border-primary bg-primary/5 text-primary ring-1 ring-primary/30"
                          : "border-line bg-card text-ink hover:border-gray-300 hover:bg-soft/60"
                      } ${isPending ? "cursor-not-allowed opacity-60" : ""}`}
                    >
                      <input
                        type="radio"
                        name="up-channel"
                        value={ch.value}
                        checked={selected}
                        onChange={(e) => setChannel(e.target.value)}
                        className="sr-only"
                      />
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                          selected
                            ? "border-primary bg-white"
                            : "border-gray-300 bg-white"
                        }`}
                        aria-hidden="true"
                      >
                        {selected ? (
                          <span className="h-2 w-2 rounded-full bg-primary" />
                        ) : null}
                      </span>
                      <span className="truncate">{ch.label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div>
              <label
                htmlFor="up-paidAt"
                className="mb-1.5 block text-[10.5px] font-bold uppercase tracking-[0.14em] text-mute"
              >
                Paid at
              </label>
              <input
                id="up-paidAt"
                type="datetime-local"
                value={paidAt}
                onChange={(e) => setPaidAt(e.target.value)}
                disabled={isPending}
                className="w-full rounded-lg border border-line bg-card px-3 py-2 text-[12.5px] text-ink outline-none transition-colors focus:border-side-active focus:ring-2 focus:ring-side-active/20 disabled:bg-soft"
              />
              <p className="mt-1 text-[11px] text-mute">
                Optional. Leave blank to keep unchanged.
              </p>
            </div>

            <div>
              <label
                htmlFor="up-notes"
                className="mb-1.5 block text-[10.5px] font-bold uppercase tracking-[0.14em] text-mute"
              >
                Notes
              </label>
              <textarea
                id="up-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                disabled={isPending}
                rows={3}
                placeholder="Optional notes about this update..."
                className="w-full resize-none rounded-lg border border-line bg-card px-3 py-2 text-[12.5px] text-ink outline-none transition-colors focus:border-side-active focus:ring-2 focus:ring-side-active/20 disabled:bg-soft"
              />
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

          {/* Footer */}
          <div className="flex flex-col-reverse gap-2 border-t border-line bg-soft/40 px-5 py-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={handleClose}
              disabled={isPending}
              className="xp-btn px-4 py-2 font-mono text-[12.5px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending || !paymentId}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-[12.5px] font-semibold text-white shadow-sm transition-all hover:bg-primary-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isPending ? (
                <>
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Updating…
                </>
              ) : (
                <>
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  Save changes
                </>
              )}
            </button>
          </div>
        </form>
      </Modal.Window>
    </>
  );
}

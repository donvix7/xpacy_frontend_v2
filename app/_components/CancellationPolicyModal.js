"use client";

import Link from "next/link";
import { format } from "date-fns";
import { X } from "lucide-react";
import { normalizeCancellationPolicy } from "@/app/_lib/cancellation-policy";
import Modal from "./Modal";

export const CANCELLATION_GUIDE_HREF = "/blogs/understanding-cancellation-policies";

function computeCutoffDisplay(cutoffDateInput, cutoffHoursInput = null) {
  if (cutoffDateInput) {
    const parsed = new Date(cutoffDateInput);
    if (!Number.isNaN(parsed.getTime())) {
      const hours =
        typeof cutoffHoursInput === "number" && Number.isFinite(cutoffHoursInput)
          ? Math.max(0, cutoffHoursInput)
          : 24;
      const candidate = new Date(parsed.getTime() - hours * 60 * 60 * 1000);
      const effective = candidate.getTime() > Date.now() ? candidate : new Date();
      return {
        dateLabel: format(effective, "MMM d"),
        timeLabel: format(effective, "h:mm a"),
      };
    }
  }
  const now = new Date();
  return {
    dateLabel: format(now, "MMM d"),
    timeLabel: format(now, "h:mm a"),
  };
}

/**
 * CancellationPolicyModal
 *
 * Popup displaying the active cancellation & refund rules before a user
 * confirms a shortlet reservation or property inspection booking, as well
 * as when opened via "Full policy" on the Confirm and pay page.
 */
export default function CancellationPolicyModal({
  open,
  onClose,
  onContinue,
  cutoffDate,
  cancellationPolicy = null,
  isInspection = false,
  isPending = false,
  continueLabel = "Continue to payment",
}) {
  const policy = normalizeCancellationPolicy(cancellationPolicy);
  const { dateLabel, timeLabel } = computeCutoffDisplay(
    policy?.cutoffDate || cutoffDate,
    policy?.cutoffHours
  );

  const policyTitle = policy?.title || "Cancellation policy";
  const policySubtitle =
    policy?.description ||
    (isInspection
      ? "Inspection booking cancellation terms apply."
      : "Listing cancellation terms apply.");
  const refundText =
    policy?.refundEligibility ||
    "If you're making scheduled payments, your refund or amount due will depend on how much you've paid at the time of cancellation.";

  return (
    <Modal.Window
      open={Boolean(open)}
      onClose={onClose}
      closeOnOverlayClick={!isPending}
      closeOnEscape={!isPending}
      hideCloseButton
      zIndex="z-[12000]"
      className="max-w-xl"
      ariaLabel="Cancellation policy"
    >
      <div className="bg-card text-ink">
        {/* Header bar matching reference modal */}
        <div className="relative flex items-center justify-center border-b border-line px-6 py-4">
          <h2 className="text-base font-bold tracking-tight text-ink">
            Cancellation policy
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            aria-label="Close cancellation policy"
            className="absolute right-4 inline-flex h-8 w-8 items-center justify-center rounded-full text-mute transition-colors hover:bg-soft hover:text-ink disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-6 px-6 py-6 sm:px-8">
          {!policy ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-line bg-soft/50 p-4">
                <p className="text-sm font-bold text-ink">
                  Cancellation policy not available
                </p>
                <p className="mt-1 text-sm leading-relaxed text-mute">
                  No cancellation policy was provided for this listing or unit.
                </p>
              </div>
              <div>
                <Link
                  href={CANCELLATION_GUIDE_HREF}
                  onClick={() => onClose?.()}
                  className="inline-block text-sm font-semibold text-ink underline decoration-ink/60 underline-offset-4 transition-colors hover:text-primary hover:decoration-primary"
                >
                  Understanding cancellation policies
                </Link>
              </div>
            </div>
          ) : (
            <>
              {/* Two-column timeline rule */}
              <div className="grid grid-cols-1 gap-4 border-b border-line pb-6 sm:grid-cols-12 sm:gap-6">
                <div className="sm:col-span-4">
                  <p className="text-sm font-bold text-ink">After</p>
                  <p className="mt-1 text-sm text-mute">{dateLabel}</p>
                  <p className="text-sm text-mute">{timeLabel}</p>
                </div>
                <div className="sm:col-span-8">
                  <p className="text-sm font-bold text-ink">{policyTitle}</p>
                  {policySubtitle && (
                    <p className="mt-1 text-sm leading-relaxed text-mute">
                      {policySubtitle}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-4">
                <p className="text-sm text-mute">
                  Time shown is based on the location of the listing.
                </p>

                <div>
                  <h3 className="text-sm font-bold text-ink">Refund eligibility</h3>
                  <p className="mt-1 text-sm leading-relaxed text-mute">
                    {refundText}
                  </p>
                </div>

                <div>
                  <Link
                    href={CANCELLATION_GUIDE_HREF}
                    onClick={() => onClose?.()}
                    className="inline-block text-sm font-semibold text-ink underline decoration-ink/60 underline-offset-4 transition-colors hover:text-primary hover:decoration-primary"
                  >
                    Understanding cancellation policies
                  </Link>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Action footer when confirming a booking */}
        {typeof onContinue === "function" && (
          <div className="flex flex-col-reverse gap-2.5 border-t border-line bg-soft/40 px-6 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-8">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-line bg-card px-4 text-sm font-semibold text-ink transition-colors hover:bg-soft disabled:opacity-50"
            >
              Go back
            </button>
            <button
              type="button"
              onClick={onContinue}
              disabled={isPending}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary/90 disabled:opacity-60"
            >
              {isPending ? "Proceeding..." : continueLabel}
            </button>
          </div>
        )}
      </div>
    </Modal.Window>
  );
}

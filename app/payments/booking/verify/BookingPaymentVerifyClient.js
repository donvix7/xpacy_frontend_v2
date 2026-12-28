"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { verifyBookingPaymentAndCreateInvoice } from "@/app/_lib/action";

export default function BookingPaymentVerifyClient({ initialReference = "" }) {
  const [state, setState] = useState({
    loading: Boolean(initialReference),
    status: initialReference ? "verifying" : "unavailable",
    message: initialReference
      ? "Verifying your Nomba payment..."
      : "No payment reference was found. Return to your bookings to check your reservation.",
    invoiceId: "",
    invoiceError: "",
  });
  const ranRef = useRef(false);

  const runVerification = useCallback(async () => {
    if (!initialReference) return;
    setState((prev) => ({
      ...prev,
      loading: true,
      status: "verifying",
      message: "Verifying your Nomba payment...",
      invoiceError: "",
    }));

    try {
      const result = await verifyBookingPaymentAndCreateInvoice(initialReference);
      setState({
        loading: false,
        status: result?.status || "unavailable",
        message:
          result?.message || "Payment verification is unavailable. Please try again.",
        invoiceId: result?.invoiceId || "",
        invoiceError: result?.invoiceError || "",
      });
    } catch (error) {
      setState({
        loading: false,
        status: "unavailable",
        message:
          error?.message || "Payment verification is unavailable. Please try again.",
        invoiceId: "",
        invoiceError: "",
      });
    }
  }, [initialReference]);

  useEffect(() => {
    if (!initialReference || ranRef.current) return;
    ranRef.current = true;
    void runVerification();
  }, [initialReference, runVerification]);

  const title = {
    verifying: "Verifying payment",
    paid: "Payment verified",
    failed: "Payment unsuccessful",
    pending: "Payment pending",
    unavailable: "Unable to verify payment",
  }[state.status];

  return (
    <section className="w-full rounded-3xl border border-line bg-card p-6 shadow-sm sm:p-8">
      <p className="text-xs font-bold uppercase tracking-widest text-secondary">
        Booking payment
      </p>
      <h1 className="mt-2 text-2xl font-bold">{title}</h1>
      <p className="mt-3 text-sm text-mute">{state.message}</p>

      {state.invoiceError && (
        <p className="mt-3 rounded-xl border border-amber-300/40 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          {state.invoiceError}
        </p>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        {initialReference && !state.loading && state.status !== "paid" && (
          <button
            type="button"
            onClick={() => void runVerification()}
            className="cursor-pointer rounded-xl border border-line px-4 py-3 text-sm font-semibold hover:bg-soft"
          >
            Check again
          </button>
        )}
        {state.invoiceId && (
          <Link
            className="rounded-xl border border-line px-4 py-3 text-sm font-semibold hover:bg-soft"
            href={`/invoice/${encodeURIComponent(state.invoiceId)}`}
          >
            View invoice
          </Link>
        )}
        <Link
          className="rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white"
          href="/dashboard/user/bookings"
        >
          View my bookings
        </Link>
      </div>
    </section>
  );
}

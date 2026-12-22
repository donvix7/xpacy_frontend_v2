"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { verifySubscriptionCheckout } from "@/app/_lib/subscription-verification";

export default function SubscriptionVerification({ paymentId }) {
  const [result, setResult] = useState(null);
  const [checking, setChecking] = useState(false);

  const verify = async () => {
    setChecking(true);
    try {
      setResult(await verifySubscriptionCheckout(paymentId));
    } catch {
      setResult({ success: false, message: "Could not verify payment." });
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    void verify();
  }, [paymentId]);

  const isVerifying = checking || !result;
  const isSuccess = Boolean(result?.success);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
      <section className="relative overflow-hidden rounded-2xl border border-line bg-side text-side-ink shadow-sm">
        <div className="relative z-10 flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-side-mute">
                Subscription verification
              </p>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  isVerifying
                    ? "border-white/25 bg-white/10 text-white"
                    : isSuccess
                      ? "border-emerald-300/35 bg-emerald-500/20 text-emerald-100"
                      : "border-amber-300/35 bg-amber-500/20 text-amber-100"
                }`}
              >
                {isVerifying ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                ) : isSuccess ? (
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-3 w-3" aria-hidden="true" />
                )}
                <span>
                  {isVerifying
                    ? "Verifying…"
                    : isSuccess
                      ? "Verified"
                      : "Action required"}
                </span>
              </span>
            </div>

            <h1 className="mt-1.5 font-sans text-xl font-semibold leading-tight text-white sm:text-2xl">
              Subscription payment
            </h1>
            <p
              role="status"
              className="mt-1.5 max-w-2xl text-[13.5px] leading-relaxed text-side-mute"
            >
              {isVerifying ? "Verifying payment…" : result.message}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end">
            {result && !result.success && (
              <button
                type="button"
                disabled={checking}
                onClick={verify}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-4 py-2.5 text-[13px] font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-4 w-4 ${checking ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                <span>Check again</span>
              </button>
            )}
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-lg bg-white/95 px-4 py-2.5 text-[13px] font-semibold text-side transition-colors hover:bg-white"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to dashboard</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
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
  useEffect(() => { void verify(); }, [paymentId]);
  const loading = checking || !result;
  return (
    <section className="mx-auto w-full max-w-6xl space-y-3 px-4 py-4 sm:px-6" aria-label="Subscription payment status">
      {loading ? (
        <p role="status" className="rounded-xl border border-line bg-soft px-4 py-3 text-sm text-mute">
          Checking your subscription payment status…
        </p>
      ) : result.success ? (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
          {result.message}
        </p>
      ) : (
        <DataErrorNotice title="Payment pending" messages={[result.message]} />
      )}
      <div className="flex flex-wrap items-center justify-end gap-3">
        {!loading && !result.success && (
          <button type="button" onClick={verify} className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> Check again
          </button>
        )}
        <Link href="/dashboard" className="text-sm font-semibold text-primary hover:underline">
          Back to dashboard
        </Link>
      </div>
    </section>
  );
}

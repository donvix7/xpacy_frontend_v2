import Link from "next/link";
import { Check, CreditCard, ShieldCheck, ArrowRight } from "lucide-react";
import { getSubscriptionList, getTrialPlans, getWallet } from "../_lib/data-services"; // Import getTrial & getWallet
import PricingCards from "./PricingCards";

function normalizePlans(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.plans)) return payload.data.plans;
  if (Array.isArray(payload?.plans)) return payload.plans;
  return [];
}

export default async function OrganizationSubscriptionPlans({
  returnTo,
  selectedPlan,
  showBackToDashboard = false,
  hasError = false,
  organizationId = "",
  userId = "",
  userEmail = "",
}) {
  // Fetch plans, trial status, and current user's wallet concurrently
  const [rawPlans, trialData, walletRaw] = await Promise.all([
    getSubscriptionList().catch(() => null),
    getTrialPlans().catch(() => null),
    getWallet().catch(() => null),
  ]);

  const wallet =
    walletRaw?.wallet ??
    walletRaw?.data?.wallet ??
    walletRaw?.data ??
    walletRaw ??
    {};

  const virtualAccount = wallet?.virtualAccount || null;
  const vaNumber = String(
    virtualAccount?.bankAccountNumber ||
      virtualAccount?.accountNumber ||
      virtualAccount?.account_number ||
      virtualAccount?.number ||
      ""
  ).trim();
  const vaName = String(
    virtualAccount?.bankAccountName ||
      virtualAccount?.accountName ||
      virtualAccount?.account_name ||
      virtualAccount?.name ||
      ""
  ).trim();
  const vaBank = String(
    virtualAccount?.bankName ||
      virtualAccount?.bank_name ||
      virtualAccount?.bank ||
      ""
  ).trim();
  const virtualAccountDetails = {
    accountNumber: vaNumber,
    accountName: vaName,
    bankName: vaBank,
    currency: wallet?.currency || virtualAccount?.currency || "NGN",
    walletBalance: Number(wallet?.balance ?? 0),
    walletId: String(wallet?.id || wallet?._id || ""),
    hasVirtualAccount: Boolean(vaNumber),
  };

  const plans = normalizePlans(rawPlans).sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const selectedPlanName = plans.find((p) =>
    [p?.id, p?._id, p?.slug, p?.code, p?.name?.toLowerCase()]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase() === String(selectedPlan).toLowerCase())
  )?.name;
  
  // Safely extract the trial flag (fallback to false if the API fails or returns null)
  const canClaimTrial = trialData?.canClaimTrial ?? false;

  if (plans.length === 0) {
    // ... (keep empty state as is) ...
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header Section */}
      <div className="mb-12 text-center">
        <p className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
          <CreditCard className="h-3.5 w-3.5" /> Organization plans
        </p>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-primary sm:text-4xl lg:text-5xl">
          Choose the plan that fits your team
        </h1>
        {/* Dynamic Subtitle based on trial eligibility */}
        <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-gray-600 sm:text-base">
          {canClaimTrial 
            ? "Start your 7-day free trial today. No credit card required." 
            : "Your organization details stay saved. Change or upgrade your plan anytime."}
        </p>
      </div>

      {selectedPlan && (
        <div className="mb-8 flex flex-col gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-primary">
              {selectedPlanName ? `${selectedPlanName} selected` : "Plan selected"}
            </p>
            <p className="mt-1 text-sm text-gray-600">
              Finish checkout or trial activation, then wait for the subscription to show as active before completing setup.
            </p>
          </div>
          <Link href={returnTo} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary/90">
            Continue setup <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      )}

      {/* ... (keep error and selected banners) ... */}

      {/* Render the Client Component with Data */}
      <PricingCards 
        plans={plans} 
        selectedPlan={selectedPlan} 
        returnTo={returnTo} 
        canClaimTrial={canClaimTrial} // Pass the flag down
        organizationId={organizationId}
        userId={userId}
        userEmail={userEmail}
        virtualAccount={virtualAccountDetails}
      />

      {/* Footer - Plan Selection Note */}
      <div className="mt-16 rounded-2xl border border-gray-200 bg-gray-50 p-5 sm:p-6 max-w-5xl mx-auto">
        <h2 className="font-bold text-primary flex items-center gap-2">
          <ShieldCheck className="h-5 w-5" /> About plan selection
        </h2>
        <p className="mt-2 text-sm leading-6 text-gray-600">
          {canClaimTrial 
            ? "You are eligible for a 7-day free trial. Selecting a plan will start your trial, and you will not be charged until it ends."
            : "Choose a plan and continue to Nomba or Paystack checkout. Your subscription updates after the payment provider confirms payment."}
        </p>
      </div>

      {/* ... (keep footer navigation) ... */}
    </main>
  );
}

"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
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
import { manageSubscription, purchaseSubscriptionViaNombaWebhook } from "@/app/_lib/action";

function formatPrice(amount, currency = "NGN") {
  if (amount == null) return "$0";
  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}

function buildFeatures(plan) {
  const items = [];
  if (Number(plan?.maxOrganizations) > 0)
    items.push(`${plan.maxOrganizations} organization${plan.maxOrganizations === 1 ? "" : "s"}`);
  if (Number(plan?.maxProperties) > 0)
    items.push(`${plan.maxProperties} propert${plan.maxProperties === 1 ? "y" : "ies"}`);
  if (Number(plan?.maxBuildings) > 0)
    items.push(`${plan.maxBuildings} building${plan.maxBuildings === 1 ? "" : "s"}`);
  if (Number(plan?.maxUnits) > 0)
    items.push(`${plan.maxUnits} unit${plan.maxUnits === 1 ? "" : "s"}`);

  if (items.length === 0) items.push("Full platform access");
  items.push("Priority customer support");
  items.push("Advanced analytics");

  return items;
}

function getPlanSlug(plan) {
  return String(plan?.slug || plan?.code || plan?.name || plan?.id || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const BILLING_CYCLES = [
  { value: "monthly", label: "Bill Monthly" },
  { value: "quarterly", label: "Bill Quarterly" },
  { value: "yearly", label: "Bill Yearly" },
];

export default function PricingCards({
  plans,
  selectedPlan,
  returnTo = "/dashboard/user/create-organization",
  canClaimTrial,
  organizationId = "",
  virtualAccount = null,
}) {
  const router = useRouter();
  const [billingCycle, setBillingCycle] = useState("monthly");
  const [activePlan, setActivePlan] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState("NOMBA");
  const [responseLog, setResponseLog] = useState(null);
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleCopyAccountNumber = async () => {
    if (!virtualAccount?.accountNumber) return;
    try {
      await navigator.clipboard.writeText(virtualAccount.accountNumber);
      setCopiedAccount(true);
      toast.success("Account number copied!");
      setTimeout(() => setCopiedAccount(false), 2000);
    } catch {
      toast.error("Could not copy account number");
    }
  };

  const handleOpenPurchaseModal = (plan, priceToShow) => {
    const parsedPrice = Number(priceToShow);
    const hasPrice = priceToShow !== null && priceToShow !== undefined && priceToShow !== "" && Number.isFinite(parsedPrice);
    setActivePlan({ ...plan, selectedAmount: hasPrice ? parsedPrice : null });
    setResponseLog(null);
  };

  const handleCloseModal = () => {
    if (isPending) return;
    setActivePlan(null);
    setResponseLog(null);
  };

  const handleSendPurchaseRequest = () => {
    if (!activePlan || isPending) return;

    startTransition(async () => {
      try {
        // Paid plans must continue through gateway checkout. Trial eligibility
        // must not silently convert a paid plan selection into a subscription
        // creation request without opening Nomba.
        if (activePlan.selectedAmount === 0) {
          const freeResult = await manageSubscription({
            planId: activePlan.id,
            billingInterval: billingCycle.toUpperCase(),
            paymentMethod: "GATEWAY",
            organizationId,
            organizationSetup: true,
            planSlug: getPlanSlug(activePlan),
            planIsFree: activePlan.selectedAmount <= 0,
            action: canClaimTrial ? "TRIAL" : "SUBSCRIBE",
          });
          if (!freeResult?.success) throw new Error(freeResult?.message || "Could not start this plan.");
          toast.success(freeResult.message || (canClaimTrial ? "Free trial started." : "Plan activated."), { id: "nomba-purchase" });
          setActivePlan(null);
          router.push(returnTo);
          return;
        }
          toast.loading("Starting secure checkout…", {
          id: "nomba-purchase",
        });

        const res = await purchaseSubscriptionViaNombaWebhook({
          planId: activePlan.id,
          planName: activePlan.name,
          amount: activePlan.selectedAmount,
          currency: activePlan.currency || "NGN",
          billingCycle,
          organizationId,
          planSlug: getPlanSlug(activePlan),
          organizationSetup: true,
          paymentMethod: paymentMethod,
        });

        const status = res?.status ?? (res?.success ? 200 : 500);
        if (res?.success && res?.checkoutUrl) {
          setActivePlan(null);
          setResponseLog(null);
          toast.success("Checkout is ready. Complete your payment with the provider.", { id: "nomba-purchase" });
          window.location.assign(res.checkoutUrl);
        } else if (res?.success) {
          setActivePlan(null);
          setResponseLog(null);
          toast.success(res?.message || "Subscription updated successfully.", {
            id: "nomba-purchase",
          });
          router.refresh();
        } else {
          toast.error(res?.message || `Payment setup failed (${status})`, {
            id: "nomba-purchase",
          });
        }
      } catch (error) {
        toast.error(error?.message || "Failed to dispatch Nomba purchase request", {
          id: "nomba-purchase",
        });
        setResponseLog(error?.message || "Unexpected error");
      }
    });
  };

  return (
    <div className="w-full">
      {/* Interactive 3-way Billing Toggle */}
      <div className="mb-12 flex items-center justify-center">
        <div
          role="radiogroup"
          aria-label="Billing cycle"
          className="inline-flex flex-wrap items-center justify-center gap-1 rounded-full border border-gray-200 bg-gray-100 p-1 text-sm font-semibold"
        >
          {BILLING_CYCLES.map((cycle) => {
            const active = billingCycle === cycle.value;
            return (
              <button
                key={cycle.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setBillingCycle(cycle.value)}
                className={`cursor-pointer rounded-full px-4 py-2 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-1 ${
                  active
                    ? "bg-primary text-white shadow-sm"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                {cycle.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Cards Grid */}
      <div className="grid w-full max-w-5xl mx-auto gap-6 md:grid-cols-3 lg:gap-8">
        {plans.map((plan, index) => {
          const id = plan?.id || plan?._id || plan?.slug || `plan-${index}`;
          const name = plan?.name || "Subscription plan";
          const planType = plan?.planType || plan?.type;
          const currency = plan?.currency || "NGN";
          const monthlyPrice = plan?.monthlyPrice ?? plan?.monthly_price;
          const yearlyPrice = plan?.yearlyPrice ?? plan?.yearly_price;
          const quarterlyPrice = plan?.quarterlyPrice ?? plan?.quarterly_price;
          const basePrice = plan?.price ?? plan?.amount;
          const selected = [id, plan?._id, plan?.slug, plan?.code, plan?.name?.toLowerCase()]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase() === String(selectedPlan || "").toLowerCase());
          const isPopular =
            planType === "PREMIUM" ||
            planType === "STANDARD" ||
            (plans.length === 3 && index === 1);

          const resolveIntervalPrice = (intervalPrice) => {
            const intervalAmount = Number(intervalPrice);
            const baseAmount = Number(basePrice);
            if (Number.isFinite(intervalAmount) && intervalAmount > 0) return intervalPrice;
            if (Number.isFinite(baseAmount) && baseAmount > 0) return basePrice;
            return intervalPrice ?? basePrice;
          };

          let priceToShow = resolveIntervalPrice(monthlyPrice);
          let intervalLabel = "/ Month";

          if (billingCycle === "yearly") {
            priceToShow = resolveIntervalPrice(yearlyPrice);
            intervalLabel = "/ Year";
          } else if (billingCycle === "quarterly") {
            priceToShow = resolveIntervalPrice(quarterlyPrice);
            intervalLabel = "/ Quarter";
          }
          const hasValidPrice =
            priceToShow !== null &&
            priceToShow !== undefined &&
            priceToShow !== "" &&
            Number.isFinite(Number(priceToShow));

          const features = buildFeatures(plan);

          return (
            <article
              key={id}
              className={`relative flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 transition-all duration-200 ${
                isPopular
                  ? "ring-2 ring-primary shadow-xl shadow-primary/10"
                  : "ring-gray-200 hover:shadow-md"
              }`}
            >
              {/* Card Header */}
              <div
                className={`relative px-8 pb-10 pt-8 ${
                  isPopular ? "bg-primary" : "bg-[#2B303B]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-semibold text-white">{name}</h2>
                  {isPopular && (
                    <span className="rounded-full border border-white/30 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                      Popular
                    </span>
                  )}
                </div>
                <div className="mt-4 flex items-baseline text-white">
                  <span className="text-4xl font-extrabold tracking-tight">
                    {!hasValidPrice
                      ? "Price unavailable"
                      : Number(priceToShow) > 0
                        ? formatPrice(priceToShow, currency)
                        : "Free"}
                  </span>
                  <span className="ml-2 text-sm font-medium text-white/70">
                    {intervalLabel}
                  </span>
                </div>
              </div>

              {/* Card Body */}
              <div className="flex flex-1 flex-col px-8 pb-8 pt-8">
                <ul className="flex-1 space-y-4">
                  {features.map((feature) => (
                    <li key={feature} className="flex items-start gap-3">
                      <CheckCircle2
                        className={`h-5 w-5 shrink-0 ${
                          isPopular ? "text-primary" : "text-gray-400"
                        }`}
                        strokeWidth={2}
                      />
                      <span className="text-sm font-medium text-gray-700">
                        {feature}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-8">
                  <button
                    type="button"
                    onClick={() => handleOpenPurchaseModal(plan, priceToShow)}
                    disabled={!hasValidPrice && !canClaimTrial}
                    className={`w-full cursor-pointer rounded-full px-4 py-3.5 text-sm font-semibold transition-all duration-200 ${
                      isPopular
                        ? "bg-primary text-white hover:bg-primary/90"
                        : "bg-blue-50 text-primary hover:bg-blue-100"
                    }`}
                  >
                    {selected
                      ? "Selected"
                      : !hasValidPrice
                        ? "Price unavailable"
                        : Number(priceToShow) === 0 && canClaimTrial
                          ? "Start Free Trial"
                          : Number(priceToShow) === 0
                            ? "Choose Free Plan"
                            : "Purchase Plan"}
                  </button>
                </div>

                {canClaimTrial && !selected && hasValidPrice && Number(priceToShow) === 0 && (
                  <p className="mt-3 text-center text-[11px] font-medium text-gray-400">
                    7 days free, cancel anytime
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Secure payment checkout */}
      <Modal.Window
        open={Boolean(activePlan)}
        onClose={handleCloseModal}
        closeOnOverlayClick={!isPending}
        closeOnEscape={!isPending}
        hideCloseButton
        className="max-w-2xl"
      >
        {activePlan && (
          <div className="flex max-h-[88vh] flex-col bg-card text-ink">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Secure payment checkout
                  </span>
                  <span className="rounded-full border border-line px-2 py-0.5 font-mono text-[10.5px] uppercase text-mute">
                    {billingCycle}
                  </span>
                </div>
                <h3 className="mt-1.5 font-sans text-lg font-bold text-ink">
                  {activePlan.name} —{" "}
                  {activePlan.selectedAmount > 0
                    ? formatPrice(activePlan.selectedAmount, activePlan.currency)
                    : "Free"}
                </h3>
                <p className="mt-0.5 truncate font-mono text-[11px] text-mute">
                  Choose a payment provider. Payment status updates after the provider confirms it.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                disabled={isPending}
                onClick={handleCloseModal}
                className="cursor-pointer rounded-lg p-1.5 text-mute transition-colors hover:bg-soft hover:text-ink disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {/* Subscription Plan & Amount Summary Card */}
              <div className="rounded-xl border border-line bg-soft/60 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <CreditCard className="h-4 w-4 text-primary" aria-hidden="true" />
                      <span className="text-xs font-bold uppercase tracking-wider text-mute">
                        Subscription Plan Details
                      </span>
                      {activePlan.planType && (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-primary">
                          {activePlan.planType}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-base font-bold text-ink">
                      {activePlan.name}
                    </p>
                    <p className="text-xs text-mute">
                      Billing cycle:{" "}
                      <span className="font-semibold capitalize text-ink">
                        {billingCycle}
                      </span>{" "}
                      · Currency:{" "}
                      <span className="font-mono font-semibold text-ink">
                        {(activePlan.currency || "NGN").toUpperCase()}
                      </span>
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-mute">
                      Amount Due
                    </p>
                    <p className="mt-0.5 font-mono text-xl font-extrabold text-primary">
                      {activePlan.selectedAmount > 0
                        ? formatPrice(
                            activePlan.selectedAmount,
                            activePlan.currency
                          )
                        : "Free"}
                    </p>
                  </div>
                </div>

                <ul className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {buildFeatures(activePlan).map((feature) => (
                    <li
                      key={feature}
                      className="flex items-center gap-2 text-xs text-ink"
                    >
                      <CheckCircle2
                        className="h-3.5 w-3.5 shrink-0 text-emerald-500"
                        aria-hidden="true"
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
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
                      {formatPrice(
                        virtualAccount?.walletBalance ?? 0,
                        virtualAccount?.currency || activePlan.currency || "NGN"
                      )}
                    </span>
                  </div>
                </div>

                {virtualAccount?.hasVirtualAccount ? (
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <p className="text-[11px] font-medium text-mute">
                        Bank Name
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-ink">
                        {virtualAccount.bankName || "Nombank MFB"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-mute">
                        Account Name
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-ink">
                        {virtualAccount.accountName || "XPACY Account"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-mute">
                        Account Number
                      </p>
                      <div className="mt-0.5 flex items-center gap-2">
                        <span className="font-mono text-sm font-bold tracking-wider text-ink">
                          {virtualAccount.accountNumber}
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyAccountNumber}
                          aria-label="Copy virtual account number"
                          className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-line bg-card px-2 py-0.5 text-[11px] font-semibold text-ink transition hover:bg-soft"
                        >
                          {copiedAccount ? (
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
                    <span>
                      No virtual account linked to your wallet yet.
                    </span>
                    <Link
                      href="/dashboard/user/wallet"
                      className="font-semibold text-primary hover:underline"
                    >
                      Manage Wallet →
                    </Link>
                  </div>
                )}
              </div>

              {activePlan.selectedAmount > 0 && !canClaimTrial && <label className="block space-y-1.5 text-xs font-semibold text-mute">
                Payment provider
                <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)} className="w-full rounded-lg border border-line bg-card px-3 py-2.5 text-sm text-ink">
                  <option value="NOMBA">Nomba</option>
                  <option value="PAYSTACK">Paystack</option>
                </select>
              </label>}

              {/* Response Output */}
              {responseLog && (
                <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-ink">
                  {responseLog}
                </p>
              )}
            </div>

            {/* Footer */}
            <div className="flex flex-col-reverse gap-2.5 border-t border-line px-6 py-4 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                disabled={isPending}
                onClick={handleCloseModal}
                className="cursor-pointer rounded-lg border border-line bg-card px-4 py-2.5 font-mono text-xs font-medium text-ink transition-colors hover:bg-soft disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleSendPurchaseRequest}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 font-mono text-xs font-semibold text-white transition-colors hover:bg-primary/90 disabled:opacity-60"
              >
                {isPending ? (
                  <SpinnerMini />
                ) : (
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {isPending
                    ? "Sending Request..."
                    : "Continue to payment"}
                </span>
              </button>
            </div>
          </div>
        )}
      </Modal.Window>


    </div>
  );
}

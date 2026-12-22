"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { format } from "date-fns";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  CreditCard,
  Headphones,
  Landmark,
  Lock,
  MapPin,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
} from "lucide-react";
import CancellationPolicyModal, {
  CANCELLATION_GUIDE_HREF,
} from "@/app/_components/CancellationPolicyModal";
import LoginForm from "@/app/_components/LoginForm";
import Modal from "@/app/_components/Modal";
import SpinnerMini from "@/app/_components/SpinnerMini";
import {
  createInvoice,
  createPropertyBooking,
  initializeBookingPayment,
} from "@/app/_lib/action";
import { formatCurrency } from "@/app/_lib/utils";

const PAYMENT_OPTIONS = [
  {
    id: "CARD",
    label: "Online Checkout (Nomba / Paystack)",
    subtitle: "Pay instantly via card, Apple Pay, USSD, or bank checkout",
    icon: CreditCard,
  },
  {
    id: "BANK_TRANSFER",
    label: "Direct Bank Transfer",
    subtitle: "Transfer directly into your dedicated Xpacy virtual account",
    icon: Landmark,
  },
];

function formatDateRangeLabel(checkInStr, checkOutStr, isInspection, slotLabel) {
  if (!checkInStr) {
    return { primary: "Flexible / Not specified", secondary: "" };
  }
  const inDate = new Date(checkInStr);
  if (Number.isNaN(inDate.getTime())) {
    return { primary: String(checkInStr), secondary: "" };
  }

  if (isInspection) {
    return {
      primary: format(inDate, "EEE, MMM d, yyyy"),
      secondary: slotLabel || `${format(inDate, "h:mm a")} inspection`,
    };
  }

  const outDate = checkOutStr ? new Date(checkOutStr) : null;
  if (outDate && !Number.isNaN(outDate.getTime())) {
    const sameMonth =
      inDate.getMonth() === outDate.getMonth() &&
      inDate.getFullYear() === outDate.getFullYear();
    return {
      primary: sameMonth
        ? `${format(inDate, "MMM d")} – ${format(outDate, "d, yyyy")}`
        : `${format(inDate, "MMM d")} – ${format(outDate, "MMM d, yyyy")}`,
      secondary: "2:00 PM check-in · 11:00 AM check-out",
    };
  }

  return {
    primary: format(inDate, "EEE, MMM d, yyyy"),
    secondary: "Standard check-in",
  };
}

export default function ConfirmAndPayClient({
  listingId,
  propertyId,
  unitId,
  organizationId,
  listingTitle,
  locationLabel,
  thumbnail,
  flowType,
  listingType,
  checkIn,
  checkOut,
  nights,
  adults,
  childrenCount,
  slotLabel,
  bookingReason,
  specialRequests,
  preferredMoveIn,
  rentPaymentPlan,
  financingOption,
  unitPrice,
  totalAmount,
  currency,
  isAuthenticated,
  virtualAccount,
  cancellationPolicy = null,
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const [paymentMethod, setPaymentMethod] = useState("CARD");
  const [showPolicyModal, setShowPolicyModal] = useState(false);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [confirmedState, setConfirmedState] = useState(null);
  const [copiedField, setCopiedField] = useState("");
  const pendingPayment = useRef(null);

  const isShortlet = flowType === "shortlet";
  const isBuy = flowType === "buy";
  const isInspection = !isShortlet;

  const returnToListingHref = `/listings/${encodeURIComponent(listingId)}`;

  const dateDisplay = useMemo(
    () => formatDateRangeLabel(checkIn, checkOut, isInspection, slotLabel),
    [checkIn, checkOut, isInspection, slotLabel]
  );

  const guestsLabel = useMemo(() => {
    if (isInspection) {
      return isBuy ? "Sales inspection visitor" : "Rental inspection visitor";
    }
    const parts = [`${adults} adult${adults === 1 ? "" : "s"}`];
    if (childrenCount > 0) {
      parts.push(`${childrenCount} child${childrenCount === 1 ? "" : "ren"}`);
    }
    return parts.join(", ");
  }, [isInspection, isBuy, adults, childrenCount]);

  const effectiveNights = Math.max(1, nights || 1);
  const computedTotal = isShortlet
    ? totalAmount > 0
      ? totalAmount
      : unitPrice * effectiveNights
    : 0;

  const currentCheckoutUrl = searchParams?.toString()
    ? `${pathname}?${searchParams.toString()}`
    : pathname;

  const policySummaryText = cancellationPolicy
    ? cancellationPolicy.description || cancellationPolicy.title
    : "Cancellation policy not available.";

  const detailChips = [
    bookingReason ? `Purpose: ${bookingReason}` : "",
    rentPaymentPlan ? `Plan: ${rentPaymentPlan}` : "",
    preferredMoveIn ? `Move-in: ${preferredMoveIn}` : "",
    financingOption ? `Purchase: ${financingOption}` : "",
    specialRequests ? `Notes: ${specialRequests}` : "",
  ].filter(Boolean);

  const handleCopy = async (label, value) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(String(value));
      setCopiedField(label);
      toast.success(`${label} copied`);
      setTimeout(() => {
        setCopiedField((prev) => (prev === label ? "" : prev));
      }, 2000);
    } catch {
      toast.error(`Could not copy ${label.toLowerCase()}.`);
    }
  };

  const buildCombinedNotes = () => {
    const lines = [];
    if (isInspection) {
      lines.push(
        isBuy
          ? "Request Type: Sales Property Inspection"
          : "Request Type: Rental Property Inspection"
      );
      if (slotLabel) lines.push(`Preferred Window: ${slotLabel}`);
      if (preferredMoveIn) lines.push(`Preferred Move-in: ${preferredMoveIn}`);
      if (rentPaymentPlan) lines.push(`Rent Plan: ${rentPaymentPlan}`);
      if (financingOption) lines.push(`Purchase Option: ${financingOption}`);
    } else if (bookingReason) {
      lines.push(`Booking Reason: ${bookingReason}`);
    }
    if (specialRequests) {
      lines.push(`Notes: ${specialRequests}`);
    }
    return lines.join(" | ");
  };

  const handleConfirmAndPay = () => {
    if (!isAuthenticated) {
      toast.error("Please sign in to confirm your booking.");
      setShowLoginModal(true);
      return;
    }

    if (!listingId || !propertyId || !unitId || !checkIn || !checkOut) {
      toast.error("Booking details are incomplete. Please select your dates again.");
      router.push(returnToListingHref);
      return;
    }

    startTransition(async () => {
      try {
        const totalGuests = Math.max(1, adults + childrenCount);
        const notes = buildCombinedNotes();

        const bookingRes = pendingPayment.current?.bookingRes || await createPropertyBooking(
          {
            unitId,
            listingId,
            checkIn,
            checkOut,
            numberOfGuests: totalGuests,
            numberOfAdults: adults,
            numberOfChildren: childrenCount,
            specialRequests: notes || undefined,
          },
          propertyId
        );

        if (bookingRes?.success === false) {
          toast.error(bookingRes?.message || "Failed to confirm booking.");
          return;
        }

        const bookingRecord =
          bookingRes?.data?.booking || bookingRes?.data || bookingRes;
        pendingPayment.current ||= { bookingRes, idempotencyKey: crypto.randomUUID() };
        const bookingId =
          bookingRecord?.id ||
          bookingRecord?._id ||
          bookingRecord?.bookingId ||
          "";

        let invoiceId = pendingPayment.current.invoiceId ||
          bookingRecord?.invoiceId ||
          bookingRecord?.invoice?.id ||
          bookingRecord?.invoice?._id ||
          bookingRes?.invoiceId ||
          bookingRes?.data?.invoice?.id ||
          "";

        // Inspections with 0 fee complete right away
        if (isInspection || computedTotal <= 0) {
          toast.success(
            isBuy
              ? "Sales inspection scheduled successfully!"
              : "Inspection date booked successfully!"
          );
          setConfirmedState({
            bookingId,
            title: isBuy
              ? "Sales inspection scheduled"
              : "Property inspection booked",
            subtitle:
              "Your appointment has been registered with the property team.",
          });
          return;
        }

        // Create invoice if the booking response did not auto-attach one
        if (!invoiceId && computedTotal > 0) {
          try {
            const invRes = await createInvoice(
              {
                propertyId,
                unitId,
                customerId: bookingRecord?.guestId || bookingRecord?.guest?.id || undefined,
                type: "BOOKING",
                items: [
                  {
                    description: `Shortlet booking (${effectiveNights} night${effectiveNights > 1 ? "s" : ""}) - ${listingTitle}`,
                    quantity: effectiveNights,
                    unitPrice:
                      unitPrice > 0
                        ? unitPrice
                        : Math.round(computedTotal / effectiveNights),
                  },
                ],
                subtotal: computedTotal,
                tax: 0,
                discount: 0,
                total: computedTotal,
                currency,
                dueDate: new Date().toISOString().split("T")[0],
              },
              organizationId || undefined
            );

            invoiceId =
              invRes?.id ||
              invRes?._id ||
              invRes?.invoiceId ||
              invRes?.data?.id ||
              invRes?.data?._id ||
              "";
          } catch (invErr) {
            toast.error(invErr?.message || "Could not create the booking invoice.");
            return;
          }
        }

        if (!invoiceId) {
          toast.error("Booking saved, but no invoice was returned. Please try again.");
          return;
        }

        pendingPayment.current.invoiceId = String(invoiceId);
        const paymentAmount = Number(bookingRecord?.total ?? computedTotal);
        const paymentCurrency = bookingRecord?.currency || currency;

        const payRes = await initializeBookingPayment({
          invoiceId: String(invoiceId),
          amount: paymentAmount,
          currency: paymentCurrency,
          method: paymentMethod,
          idempotencyKey: pendingPayment.current.idempotencyKey,
          allowNoCheckoutUrl: paymentMethod === "BANK_TRANSFER",
        });

        if (!payRes?.success) {
          toast.error(payRes?.message || "Payment initialization failed.");
          return;
        }

        if (payRes.checkoutUrl) {
          toast.success("Booking created! Redirecting to secure payment...");
          window.location.href = payRes.checkoutUrl;
          return;
        }

        toast.success(
          "Booking confirmed! Complete bank transfer using your details."
        );
        setConfirmedState({
          bookingId,
          invoiceId,
          reference: payRes?.reference || "",
          title: "Reservation held pending transfer",
          subtitle:
            "Transfer the exact total into your virtual account to finalize this reservation.",
          amountDue: computedTotal,
        });
      } catch (err) {
        console.error("Confirm and pay error:", err);
        toast.error(err?.message || "Something went wrong during checkout.");
      }
    });
  };

  if (confirmedState) {
    return (
      <main className="mx-auto w-full max-w-2xl grow px-4 py-10 sm:px-6 lg:py-14">
        <div className="overflow-hidden rounded-3xl border border-line bg-card shadow-sm">
          <div className="border-b border-line bg-soft/40 px-6 py-8 text-center sm:px-8">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            </div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-secondary">
              Xpacy Booking Receipt
            </p>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {confirmedState.title}
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-mute">
              {confirmedState.subtitle}
            </p>
          </div>

          <div className="space-y-6 p-6 sm:p-8">
            {/* Property & dates strip */}
            <div className="flex items-center gap-4 rounded-2xl border border-line bg-canvas p-4">
              <div className="h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-line bg-soft">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={thumbnail}
                  alt={listingTitle}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-ink">
                  {listingTitle}
                </p>
                <p className="mt-0.5 text-xs text-mute">{dateDisplay.primary}</p>
                <p className="text-xs text-mute">{guestsLabel}</p>
              </div>
            </div>

            {confirmedState.amountDue > 0 && virtualAccount?.accountNumber && (
              <div className="rounded-2xl border border-line bg-soft/50 p-5 text-sm">
                <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
                  <p className="font-bold text-ink">Bank transfer instructions</p>
                  <span className="rounded-full bg-secondary/15 px-2.5 py-0.5 text-[11px] font-semibold text-secondary">
                    Awaiting transfer
                  </span>
                </div>
                <dl className="mt-3 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-mute">Amount to pay</dt>
                    <dd className="flex items-center gap-2 font-mono font-bold text-ink">
                      <span>
                        {formatCurrency(confirmedState.amountDue, currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy("Amount", String(confirmedState.amountDue))
                        }
                        aria-label="Copy amount"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-line bg-card text-mute transition-colors hover:text-ink"
                      >
                        {copiedField === "Amount" ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-mute">Bank name</dt>
                    <dd className="font-medium text-ink">
                      {virtualAccount.bankName || "Xpacy Virtual Bank"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-mute">Account number</dt>
                    <dd className="flex items-center gap-2 font-mono font-bold text-ink">
                      <span>{virtualAccount.accountNumber}</span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            "Account number",
                            virtualAccount.accountNumber
                          )
                        }
                        aria-label="Copy account number"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-line bg-card text-mute transition-colors hover:text-ink"
                      >
                        {copiedField === "Account number" ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </dd>
                  </div>
                  {virtualAccount.accountName && (
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-mute">Account name</dt>
                      <dd className="text-right font-medium text-ink">
                        {virtualAccount.accountName}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            )}

            <div className="flex flex-col justify-center gap-3 pt-1 sm:flex-row">
              {confirmedState.reference && (
                <Link
                  href={`/payments/booking/verify?reference=${encodeURIComponent(confirmedState.reference)}`}
                  className="inline-flex flex-1 items-center justify-center rounded-xl border border-line bg-card px-6 py-3.5 text-sm font-semibold text-ink hover:bg-soft"
                >
                  Check payment status
                </Link>
              )}
              <Link
                href="/dashboard/user/bookings"
                className="inline-flex flex-1 items-center justify-center rounded-xl bg-primary px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-primary/90"
              >
                View my bookings
              </Link>
              <Link
                href={returnToListingHref}
                className="inline-flex flex-1 items-center justify-center rounded-xl border border-line bg-card px-6 py-3.5 text-sm font-semibold text-ink transition-colors hover:bg-soft"
              >
                Back to listing
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-6xl grow px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      {/* Top checkout header */}
      <div className="mb-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link
              href={returnToListingHref}
              aria-label="Back to listing"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-card text-ink shadow-xs transition-colors hover:bg-soft"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-secondary">
                Xpacy Secure Checkout
              </p>
              <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                {isInspection ? "Confirm inspection" : "Confirm and pay"}
              </h1>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-line bg-card px-3.5 py-1.5 text-xs font-semibold text-mute shadow-xs">
            <Lock className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            <span>SSL Encrypted</span>
          </div>
        </div>

        {/* 3-step progress bar */}
        <ol className="grid grid-cols-3 gap-2 rounded-2xl border border-line bg-card p-3 text-xs sm:gap-4 sm:px-5">
          <li className="flex items-center gap-2 text-mute">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="truncate font-medium">1. Select dates</span>
          </li>
          <li className="flex items-center gap-2 text-ink">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-white">
              2
            </span>
            <span className="truncate font-bold">
              {isInspection ? "2. Review details" : "2. Review & pay"}
            </span>
          </li>
          <li className="flex items-center gap-2 text-mute">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line bg-soft text-[11px] font-semibold">
              3
            </span>
            <span className="truncate font-medium">3. Confirmation</span>
          </li>
        </ol>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start lg:gap-10">
        {/* Left column */}
        <section className="space-y-6 lg:col-span-7">
          {/* Card 1: Reservation / Inspection details */}
          <div className="rounded-2xl border border-line bg-card p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-line pb-3.5">
              <h2 className="text-base font-bold text-ink sm:text-lg">
                {isInspection ? "Inspection details" : "Your stay"}
              </h2>
              <Link
                href={returnToListingHref}
                className="text-xs font-semibold text-primary underline underline-offset-4 transition-colors hover:text-primary/80"
              >
                Edit selection
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-xl border border-line bg-canvas/70 p-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Calendar className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-mute">
                    {isInspection ? "Inspection date" : "Dates"}
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-ink">
                    {dateDisplay.primary}
                  </p>
                  {dateDisplay.secondary && (
                    <p className="mt-0.5 text-xs text-mute">
                      {dateDisplay.secondary}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-line bg-canvas/70 p-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  {isInspection ? (
                    <Building2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Users className="h-4 w-4" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-mute">
                    {isInspection ? "Appointment type" : "Guests"}
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-ink">
                    {guestsLabel}
                  </p>
                  <p className="mt-0.5 text-xs text-mute">
                    {isInspection
                      ? "Agent accompanies visit"
                      : `${effectiveNights} night${effectiveNights === 1 ? "" : "s"}`}
                  </p>
                </div>
              </div>
            </div>

            {detailChips.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                {detailChips.map((chip, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center rounded-full border border-line bg-soft/70 px-3 py-1 text-xs font-medium text-ink"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Card 2: Payment method (or free inspection notice) */}
          <div className="rounded-2xl border border-line bg-card p-6 shadow-sm">
            {isInspection && computedTotal <= 0 ? (
              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-ink sm:text-lg">
                    No payment due today
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-mute">
                    Scheduling a property inspection on Xpacy is free. Confirm
                    below to lock in your viewing slot with our property team.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <h2 className="text-base font-bold text-ink sm:text-lg">
                    Choose how to pay
                  </h2>
                  <p className="mt-0.5 text-xs text-mute">
                    Select a verified payment method to complete your{" "}
                    {currency} reservation.
                  </p>
                </div>

                <div className="space-y-3">
                  {PAYMENT_OPTIONS.map((option) => {
                    const Icon = option.icon;
                    const selected = paymentMethod === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setPaymentMethod(option.id)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl border p-4 text-left transition-all ${
                          selected
                            ? "border-primary bg-primary/[0.04] ring-1 ring-primary"
                            : "border-line bg-canvas/60 hover:border-primary/40 hover:bg-soft/50"
                        }`}
                      >
                        <div className="flex items-center gap-3.5">
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                              selected
                                ? "border-primary/30 bg-primary/10 text-primary"
                                : "border-line bg-card text-mute"
                            }`}
                          >
                            <Icon className="h-5 w-5" aria-hidden="true" />
                          </span>
                          <div>
                            <p className="text-sm font-bold text-ink">
                              {option.label}
                            </p>
                            <p className="mt-0.5 text-xs text-mute">
                              {option.subtitle}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                            selected
                              ? "border-primary bg-primary text-white"
                              : "border-line bg-card"
                          }`}
                        >
                          {selected && <Check className="h-3 w-3" />}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {paymentMethod === "BANK_TRANSFER" &&
                  virtualAccount?.accountNumber && (
                    <div className="rounded-xl border border-line bg-soft/60 p-4 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-ink">
                          Your dedicated virtual account
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(
                              "Account number",
                              virtualAccount.accountNumber
                            )
                          }
                          className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                        >
                          {copiedField === "Account number" ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              Copy number
                            </>
                          )}
                        </button>
                      </div>
                      <p className="mt-1.5 text-mute">
                        {virtualAccount.bankName || "Xpacy Virtual Bank"} ·{" "}
                        <span className="font-mono font-bold text-ink">
                          {virtualAccount.accountNumber}
                        </span>
                        {virtualAccount.accountName
                          ? ` · ${virtualAccount.accountName}`
                          : ""}
                      </p>
                    </div>
                  )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {[
                    "Nomba",
                    "Paystack",
                    "VISA",
                    "Mastercard",
                    "Verve",
                    "Bank Transfer",
                  ].map((badge) => (
                    <span
                      key={badge}
                      className="inline-flex items-center rounded-md border border-line bg-soft/50 px-2.5 py-1 text-[11px] font-bold tracking-wide text-mute"
                    >
                      {badge}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Card 3: Cancellation policy + Consent + Primary CTA + Trust badges */}
          <div className="space-y-5 rounded-2xl border border-line bg-card p-6 shadow-sm">
            <div className="space-y-2 border-b border-line pb-4">
              <h2 className="text-base font-bold text-ink">
                Cancellation policy
              </h2>
              <p className="text-sm leading-relaxed text-mute">
                {policySummaryText}
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => setShowPolicyModal(true)}
                  className="cursor-pointer font-semibold text-ink underline underline-offset-4 transition-colors hover:text-primary"
                >
                  View full policy
                </button>
                <Link
                  href={CANCELLATION_GUIDE_HREF}
                  className="font-semibold text-mute underline underline-offset-4 transition-colors hover:text-primary"
                >
                  Understanding cancellation policies
                </Link>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-mute">
              By selecting the button below, I agree to the{" "}
              <Link
                href="/terms"
                className="font-semibold text-ink underline underline-offset-2 hover:text-primary"
              >
                booking terms
              </Link>{" "}
              and{" "}
              <Link
                href="/terms"
                className="font-semibold text-ink underline underline-offset-2 hover:text-primary"
              >
                Terms of Service
              </Link>
              , and acknowledge the{" "}
              <Link
                href="/privacy"
                className="font-semibold text-ink underline underline-offset-2 hover:text-primary"
              >
                Privacy Policy
              </Link>
              .
            </p>

            <button
              type="button"
              onClick={handleConfirmAndPay}
              disabled={isPending}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-6 py-4 text-base font-bold text-white shadow-sm transition-all hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending && <SpinnerMini />}
              <span>
                {isPending
                  ? "Processing..."
                  : isInspection
                    ? "Confirm inspection booking"
                    : `Confirm and pay · ${formatCurrency(computedTotal, currency)}`}
              </span>
            </button>

            <div className="grid grid-cols-1 gap-3 border-t border-line pt-4 text-xs text-mute sm:grid-cols-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
                <span>Verified listing</span>
              </div>
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 shrink-0 text-primary" />
                <span>Protected payment</span>
              </div>
              <div className="flex items-center gap-2">
                <Headphones className="h-4 w-4 shrink-0 text-primary" />
                <span>Dedicated support</span>
              </div>
            </div>
          </div>
        </section>

        {/* Right sticky column: Property editorial summary & price receipt */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24">
          <div className="overflow-hidden rounded-2xl border border-line bg-card shadow-sm">
            {/* Hero image header */}
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-soft">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={thumbnail}
                alt={listingTitle}
                className="h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent"
              />
              <div className="absolute inset-x-4 top-4 flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-black/60 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white backdrop-blur-sm">
                  {listingType.replace(/_/g, " ")}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/95 px-3 py-1 text-[11px] font-bold text-slate-950 shadow-sm">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  Rare find · Usually booked
                </span>
              </div>
              <div className="absolute inset-x-4 bottom-3.5 text-white">
                <h3 className="line-clamp-2 text-lg font-bold leading-snug drop-shadow-sm">
                  {listingTitle}
                </h3>
                {locationLabel && (
                  <p className="mt-1 flex items-center gap-1 truncate text-xs text-white/90">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{locationLabel}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-5 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4 text-xs">
                <span className="inline-flex items-center gap-1 font-bold text-ink">
                  <Star
                    className="h-3.5 w-3.5 fill-current text-amber-500"
                    aria-hidden="true"
                  />
                  4.97 · Guest favorite
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-mute">
                  <ShieldCheck
                    className="h-3.5 w-3.5 text-primary"
                    aria-hidden="true"
                  />
                  Verified by Xpacy
                </span>
              </div>

              {/* Price details */}
              <div className="space-y-3 border-b border-line pb-4">
                <p className="text-sm font-bold text-ink">Price details</p>
                {isShortlet ? (
                  <>
                    <div className="flex items-center justify-between text-sm text-mute">
                      <span>
                        {effectiveNights} night
                        {effectiveNights > 1 ? "s" : ""} ×{" "}
                        {formatCurrency(unitPrice, currency)}
                      </span>
                      <span className="font-mono font-medium text-ink">
                        {formatCurrency(computedTotal, currency)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm text-mute">
                      <span>Service & processing fee</span>
                      <span className="font-mono font-medium text-ink">
                        {formatCurrency(0, currency)}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-between text-sm text-mute">
                    <span>Scheduled property inspection</span>
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      {computedTotal > 0
                        ? formatCurrency(computedTotal, currency)
                        : "Free"}
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setShowBreakdown((prev) => !prev)}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-ink underline underline-offset-4 transition-colors hover:text-primary"
                >
                  <span>Price breakdown</span>
                  {showBreakdown ? (
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>

                {showBreakdown && (
                  <div className="space-y-1.5 rounded-xl border border-line bg-canvas/80 p-3 text-xs text-mute">
                    <div className="flex justify-between">
                      <span>
                        {isShortlet
                          ? `Base stay (${effectiveNights} night${effectiveNights > 1 ? "s" : ""})`
                          : "Inspection appointment"}
                      </span>
                      <span className="font-mono font-medium text-ink">
                        {formatCurrency(computedTotal, currency)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Taxes & platform fees</span>
                      <span className="font-mono font-medium text-ink">
                        {formatCurrency(0, currency)}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Total box */}
              <div className="flex items-center justify-between rounded-xl border border-line bg-soft/70 px-4 py-3.5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-mute">
                    Total ({currency})
                  </p>
                  <p className="text-[11px] text-mute">
                    {isInspection
                      ? "Payable today"
                      : "Includes all fees & taxes"}
                  </p>
                </div>
                <span className="font-mono text-xl font-extrabold text-ink">
                  {computedTotal > 0
                    ? formatCurrency(computedTotal, currency)
                    : "Free"}
                </span>
              </div>

              {/* Quick cancellation footer */}
              <div className="text-xs leading-relaxed text-mute">
                <span>{policySummaryText} </span>
                <button
                  type="button"
                  onClick={() => setShowPolicyModal(true)}
                  className="cursor-pointer font-semibold text-ink underline underline-offset-4 transition-colors hover:text-primary"
                >
                  Full policy
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Cancellation policy popup */}
      <CancellationPolicyModal
        open={showPolicyModal}
        onClose={() => setShowPolicyModal(false)}
        cutoffDate={checkIn}
        cancellationPolicy={cancellationPolicy}
        isInspection={isInspection}
      />

      {/* Sign in modal fallback if user reaches checkout unauthenticated */}
      <Modal.Window
        open={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        className="max-w-[520px]"
      >
        <div className="max-h-[95vh] w-full overflow-y-auto px-1 py-4 md:w-[520px]">
          <LoginForm role="user" customRedirectUrl={currentCheckoutUrl} />
        </div>
      </Modal.Window>
    </main>
  );
}

"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import {
  differenceInCalendarDays,
  format,
  isAfter,
  isBefore,
  isSameDay,
  startOfDay,
} from "date-fns";
import toast from "react-hot-toast";
import { ArrowUpRight, Calendar } from "lucide-react";
import Modal from "@/app/_components/Modal";
import CancellationPolicyModal from "@/app/_components/CancellationPolicyModal";
import LoginForm from "@/app/_components/LoginForm";
import CustomCheckbox from "@/app/_components/CustomCheckbox";
import SpinnerMini from "@/app/_components/SpinnerMini";
import { getUnitCalendarUnavailableData } from "@/app/_lib/form-data-actions";
import {
  buildDisabledDayMatchers,
  dedupeCalendarDates,
  extractAvailabilityConstraints,
  extractUnavailableDatesFromBlockedDates,
  extractUnavailableDatesFromBookings,
  isDateUnavailable,
  rangeContainsUnavailableDate,
  UNAVAILABLE_DAY_CLASSNAME,
} from "@/app/_lib/booking-calendar";
import { formatCurrency } from "@/app/_lib/utils";

const BOOKING_REASON_OPTIONS = [
  "Lodging",
  "House party",
  "Get together",
  "Photoshoot/Videoshoot",
  "Others",
];

const INSPECTION_SLOTS = [
  { id: "morning", label: "Morning (9:00 AM – 12:00 PM)", startHour: 9, endHour: 12 },
  { id: "afternoon", label: "Afternoon (12:00 PM – 3:00 PM)", startHour: 12, endHour: 15 },
  { id: "evening", label: "Evening (3:00 PM – 6:00 PM)", startHour: 15, endHour: 18 },
];

const PURCHASE_FINANCING_OPTIONS = [
  "Outright Payment",
  "Installment Plan",
  "Mortgage / Bank Financing",
  "Undecided / Need Advisory",
];

function resolveFlowType(listingType) {
  const normalized = String(listingType || "").trim().toUpperCase();
  if (normalized.includes("SHORT")) return "shortlet";
  if (normalized === "SALE" || normalized === "BUY" || normalized.includes("SALE")) {
    return "buy";
  }
  return "rent";
}

function ListingBookingDayPicker({
  onClose,
  listingId,
  unitId,
  propertyId,
  organizationId,
  listingType,
  price,
  currency = "NGN",
  maxGuests = null,
  availability = null,
  expiresAt = null,
  availableFrom = null,
  cancellationPolicy = null,
  initialBookings = [],
}) {
  const router = useRouter();
  const flowType = resolveFlowType(listingType);
  const isShortlet = flowType === "shortlet";
  const isBuy = flowType === "buy";
  const isInspection = !isShortlet;
  const resolvedMaxGuests =
    maxGuests != null && Number(maxGuests) >= 1
      ? Math.floor(Number(maxGuests))
      : null;

  const [selected, setSelected] = useState(
    isInspection ? undefined : { from: undefined, to: undefined }
  );
  const [isPending, startTransition] = useTransition();
  const [isLoadingDates, setIsLoadingDates] = useState(
    Boolean(propertyId || unitId)
  );
  const [bookings, setBookings] = useState(() =>
    Array.isArray(initialBookings) ? initialBookings : []
  );
  const [blockedDates, setBlockedDates] = useState([]);

  // Shortlet fields
  const [bookingReason, setBookingReason] = useState("");
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);

  // Rent / Buy inspection fields
  const [inspectionSlot, setInspectionSlot] = useState("morning");
  const [rentPaymentPlan, setRentPaymentPlan] = useState("yearly");
  const [preferredMoveIn, setPreferredMoveIn] = useState("");
  const [financingOption, setFinancingOption] = useState("Outright Payment");

  // Shared fields
  const [specialRequests, setSpecialRequests] = useState("");
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [showCancelPolicyModal, setShowCancelPolicyModal] = useState(false);
  const [pendingCheckoutParams, setPendingCheckoutParams] = useState(null);
  const [pendingCutoffDate, setPendingCutoffDate] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadBookedDates() {
      if (!propertyId && !unitId) {
        setIsLoadingDates(false);
        return;
      }
      try {
        setIsLoadingDates(true);
        const { bookings: fetchedBookings, blockedDates: fetchedBlocked } =
          await getUnitCalendarUnavailableData(propertyId, unitId);
        if (!active) return;
        if (Array.isArray(fetchedBookings) && fetchedBookings.length > 0) {
          setBookings((prev) => {
            const seen = new Set();
            const merged = [];
            for (const b of [
              ...(Array.isArray(prev) ? prev : []),
              ...fetchedBookings,
            ]) {
              const bid = String(b?.id || b?._id || "").trim();
              if (bid) {
                if (seen.has(bid)) continue;
                seen.add(bid);
              }
              merged.push(b);
            }
            return merged;
          });
        }
        if (Array.isArray(fetchedBlocked)) {
          setBlockedDates(fetchedBlocked);
        }
      } catch (error) {
        console.error("Error fetching unavailable dates:", error);
      } finally {
        if (active) setIsLoadingDates(false);
      }
    }

    loadBookedDates();
    return () => {
      active = false;
    };
  }, [propertyId, unitId]);

  const today = useMemo(() => startOfDay(new Date()), []);
  const availabilityConstraints = useMemo(
    () =>
      extractAvailabilityConstraints(availability, {
        availableFrom,
        expiresAt,
      }),
    [availability, availableFrom, expiresAt]
  );

  const isFutureAvailableFrom = Boolean(
    availabilityConstraints.minAvailableDate &&
      isBefore(today, availabilityConstraints.minAvailableDate)
  );
  const minSelectableDate = isFutureAvailableFrom
    ? availabilityConstraints.minAvailableDate
    : today;
  const maxSelectableDate = availabilityConstraints.maxAvailableDate;

  const bookedDates = useMemo(
    () => extractUnavailableDatesFromBookings(bookings, unitId),
    [bookings, unitId]
  );

  const unitBlockedDates = useMemo(
    () => extractUnavailableDatesFromBlockedDates(blockedDates),
    [blockedDates]
  );

  const unavailableDates = useMemo(
    () =>
      dedupeCalendarDates([
        ...bookedDates,
        ...unitBlockedDates,
        ...availabilityConstraints.unavailableDates,
      ]),
    [bookedDates, unitBlockedDates, availabilityConstraints.unavailableDates]
  );

  const calendarConstraints = useMemo(
    () => ({
      minDate: minSelectableDate,
      maxDate: maxSelectableDate,
      unavailableDates,
    }),
    [minSelectableDate, maxSelectableDate, unavailableDates]
  );

  const disabledDays = useMemo(
    () => buildDisabledDayMatchers(calendarConstraints),
    [calendarConstraints]
  );

  const nightsCount = useMemo(() => {
    if (isInspection || !selected?.from || !selected?.to) return 0;
    const diff = differenceInCalendarDays(selected.to, selected.from);
    return diff > 0 ? diff : 0;
  }, [isInspection, selected]);

  const estimatedTotal = useMemo(() => {
    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0 || nightsCount <= 0) {
      return null;
    }
    return formatCurrency(numericPrice * nightsCount, currency);
  }, [price, nightsCount, currency]);

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!listingId) {
      toast.error("Listing information is missing.");
      return;
    }
    if (!unitId) {
      toast.error("No unit is associated with this listing.");
      return;
    }

    if (isInspection) {
      if (!selected) {
        toast.error("Please choose an inspection date");
        return;
      }
      if (isBefore(startOfDay(selected), minSelectableDate)) {
        toast.error(
          isFutureAvailableFrom
            ? `This listing is available from ${format(minSelectableDate, "dd MMM yyyy")}.`
            : "You cannot select a past date."
        );
        return;
      }
      if (maxSelectableDate && isAfter(startOfDay(selected), maxSelectableDate)) {
        toast.error(
          `This listing is only available until ${format(maxSelectableDate, "dd MMM yyyy")}.`
        );
        return;
      }
      if (unavailableDates.some((blocked) => isSameDay(blocked, selected))) {
        toast.error("Selected date is unavailable. Please choose another date.");
        return;
      }
    } else {
      if (!selected?.from || !selected?.to) {
        toast.error("Please choose check-in and check-out dates");
        return;
      }
      if (isBefore(startOfDay(selected.from), minSelectableDate)) {
        toast.error(
          isFutureAvailableFrom
            ? `This listing is available from ${format(minSelectableDate, "dd MMM yyyy")}.`
            : "You cannot select a past date."
        );
        return;
      }
      if (maxSelectableDate && isAfter(startOfDay(selected.to), maxSelectableDate)) {
        toast.error(
          `This listing is only available until ${format(maxSelectableDate, "dd MMM yyyy")}.`
        );
        return;
      }
      if (
        rangeContainsUnavailableDate(
          selected.from,
          selected.to,
          calendarConstraints
        )
      ) {
        toast.error(
          "Your selected range includes unavailable or already booked dates."
        );
        return;
      }
      if (differenceInCalendarDays(selected.to, selected.from) < 1) {
        toast.error("Check-out date must be at least 1 day after check-in");
        return;
      }
      if (!bookingReason.trim()) {
        toast.error("Please select the purpose for your booking.");
        return;
      }
    }

    if (!agreedToTerms) {
      toast.error("Please agree to the Terms and Conditions");
      return;
    }

    const parsedAdults = isShortlet
      ? Math.max(1, Math.floor(Number(adults) || 1))
      : 1;
    const parsedChildren = isShortlet
      ? Math.max(0, Math.floor(Number(children) || 0))
      : 0;
    const totalGuests = Math.max(1, parsedAdults + parsedChildren);
    if (isShortlet && resolvedMaxGuests && totalGuests > resolvedMaxGuests) {
      toast.error(
        `Maximum ${resolvedMaxGuests} guest${resolvedMaxGuests === 1 ? "" : "s"} allowed for this listing.`
      );
      return;
    }

    let checkInDate;
    let checkOutDate;
    if (isInspection) {
      const slotMeta =
        INSPECTION_SLOTS.find((s) => s.id === inspectionSlot) ||
        INSPECTION_SLOTS[0];
      checkInDate = new Date(selected);
      checkInDate.setHours(slotMeta.startHour, 0, 0, 0);
      checkOutDate = new Date(selected);
      checkOutDate.setHours(slotMeta.endHour, 0, 0, 0);
    } else {
      checkInDate = new Date(selected.from);
      checkInDate.setHours(14, 0, 0, 0);
      checkOutDate = new Date(selected.to);
      checkOutDate.setHours(11, 0, 0, 0);
    }

    const slotLabel = isInspection
      ? INSPECTION_SLOTS.find((s) => s.id === inspectionSlot)?.label || ""
      : "";

    const params = new URLSearchParams();
    params.set("unitId", String(unitId));
    params.set("flowType", flowType);
    params.set("listingType", String(listingType || ""));
    params.set("checkIn", checkInDate.toISOString());
    params.set("checkOut", checkOutDate.toISOString());
    params.set("adults", String(parsedAdults));
    params.set("children", String(parsedChildren));
    params.set("currency", String(currency || "NGN"));

    if (isInspection) {
      params.set("slot", String(inspectionSlot || "morning"));
      if (slotLabel) params.set("slotLabel", slotLabel);
      if (isBuy) {
        params.set("financingOption", financingOption);
      } else {
        params.set("rentPaymentPlan", rentPaymentPlan);
        if (preferredMoveIn) params.set("preferredMoveIn", preferredMoveIn);
      }
    } else {
      params.set("nights", String(nightsCount));
      params.set("unitPrice", String(Number(price) || 0));
      params.set(
        "total",
        String(Number(price) > 0 && nightsCount > 0 ? Number(price) * nightsCount : 0)
      );
      if (bookingReason) params.set("reason", bookingReason);
    }

    if (specialRequests.trim()) {
      params.set("specialRequests", specialRequests.trim());
    }

    if (isShortlet) {
      setPendingCheckoutParams(params.toString());
      setPendingCutoffDate(checkInDate.toISOString());
      setShowCancelPolicyModal(true);
      return;
    }

    const queryStr = params.toString();
    startTransition(() => {
      onClose?.();
      router.push(`/listings/${encodeURIComponent(listingId)}/checkout?${queryStr}`);
    });
  };

  const handleProceedToCheckout = () => {
    if (!pendingCheckoutParams) return;
    const queryStr = pendingCheckoutParams;
    setShowCancelPolicyModal(false);
    startTransition(() => {
      onClose?.();
      router.push(`/listings/${encodeURIComponent(listingId)}/checkout?${queryStr}`);
    });
  };

  const modalTitle = isShortlet
    ? "Select booking dates"
    : isBuy
      ? "Schedule a sales inspection"
      : "Book a rental inspection";

  const modalSubtitle = isShortlet
    ? "Choose your check-in and check-out dates for this stay."
    : isBuy
      ? "Verified listing, clear price. Our sales team handles the inspection."
      : "Pick an available date — an agent will call you back to confirm.";

  const submitLabel = isShortlet
    ? "Book Shortlet"
    : isBuy
      ? "Request Purchase Inspection"
      : "Book Inspection";

  return (
    <div className="flex max-h-[88vh] w-full flex-col gap-4 p-5 font-mono text-ink sm:p-6">
      <div className="border-b border-line pb-3 text-center sm:text-left">
        <p className="font-sans text-lg font-bold text-primary sm:text-xl">
          {modalTitle}
        </p>
        <p className="mt-1 font-sans text-xs text-mute">{modalSubtitle}</p>
      </div>

      <form
        className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto pr-1"
        onSubmit={handleSubmit}
      >
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(320px,auto)_1fr] md:items-start">
          {/* Left column: Calendar & date feedback */}
          <div className="flex flex-col gap-3">
            {isFutureAvailableFrom && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 font-sans text-xs font-medium text-amber-800 dark:text-amber-200">
                Available from {format(minSelectableDate, "dd MMM yyyy")} · Earlier dates cannot be booked.
              </div>
            )}

            <div className="flex min-h-[300px] shrink-0 justify-center overflow-x-auto rounded-xl border border-line bg-surface/50 p-3">
              {isLoadingDates ? (
                <div className="flex items-center justify-center">
                  <SpinnerMini />
                </div>
              ) : (
                <DayPicker
                  animate
                  defaultMonth={minSelectableDate}
                  mode={isInspection ? "single" : "range"}
                  excludeDisabled={!isInspection}
                  selected={selected}
                  onSelect={(val) => {
                    if (isInspection) {
                      if (val) {
                        if (isBefore(startOfDay(val), minSelectableDate)) {
                          toast.error(
                            isFutureAvailableFrom
                              ? `This listing is available from ${format(minSelectableDate, "dd MMM yyyy")}.`
                              : "You cannot select a past date."
                          );
                          return;
                        }
                        if (
                          maxSelectableDate &&
                          isAfter(startOfDay(val), maxSelectableDate)
                        ) {
                          toast.error(
                            `This listing is only available until ${format(maxSelectableDate, "dd MMM yyyy")}.`
                          );
                          return;
                        }
                        if (isDateUnavailable(val, calendarConstraints)) {
                          toast.error(
                            "You cannot select a date that is unavailable or already booked."
                          );
                          return;
                        }
                      }
                      setSelected(val);
                    } else {
                      const range = val;
                      if (
                        range?.from &&
                        isBefore(startOfDay(range.from), minSelectableDate)
                      ) {
                        toast.error(
                          isFutureAvailableFrom
                            ? `This listing is available from ${format(minSelectableDate, "dd MMM yyyy")}.`
                            : "You cannot select a past date."
                        );
                        return;
                      }
                      if (
                        range?.from &&
                        range?.to &&
                        rangeContainsUnavailableDate(
                          range.from,
                          range.to,
                          calendarConstraints
                        )
                      ) {
                        toast.error(
                          isFutureAvailableFrom
                            ? `Dates must be on or after ${format(minSelectableDate, "dd MMM yyyy")} and exclude unavailable or already booked dates.`
                            : "You cannot select a range that includes unavailable or already booked dates."
                        );
                        return;
                      }
                      setSelected(range);
                    }
                  }}
                  disabled={disabledDays}
                  modifiers={{ unavailable: unavailableDates }}
                  modifiersClassNames={{
                    unavailable: UNAVAILABLE_DAY_CLASSNAME,
                  }}
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-mute">
              <span className="inline-flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-red-500/30 bg-red-500/15 text-[11px] font-semibold text-red-600 line-through decoration-red-500/80 dark:bg-red-500/20 dark:text-red-400">
                  12
                </span>
                <span>
                  Unavailable / booked
                  {unavailableDates.length > 0
                    ? ` (${unavailableDates.length} day${unavailableDates.length === 1 ? "" : "s"})`
                    : ""}
                </span>
              </span>
              {maxSelectableDate && (
                <span>
                  Available until {format(maxSelectableDate, "dd MMM yyyy")}
                </span>
              )}
            </div>

            {isInspection && selected && (
              <div className="rounded-xl border border-line bg-soft/60 px-3.5 py-2.5 text-xs text-ink">
                <span className="font-semibold">Selected inspection date:</span>{" "}
                {format(selected, "EEE, dd MMM yyyy")}
              </div>
            )}

            {!isInspection && selected?.from && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-soft/60 px-3.5 py-2.5 text-xs text-ink">
                <span>
                  {format(selected.from, "dd MMM yyyy")}
                  {selected.to
                    ? ` → ${format(selected.to, "dd MMM yyyy")}`
                    : " → Select check-out"}
                </span>
                {nightsCount > 0 && (
                  <span className="font-semibold text-primary">
                    {nightsCount} {nightsCount === 1 ? "night" : "nights"}
                    {estimatedTotal ? ` · ${estimatedTotal}` : ""}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Right column: Input fields */}
          <div className="flex min-w-0 flex-col gap-4">
            {isShortlet ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="booking-adults" className="text-xs text-mute">
                      Adults
                    </label>
                    <input
                      id="booking-adults"
                      type="number"
                      min={1}
                      max={resolvedMaxGuests || undefined}
                      value={adults}
                      onChange={(e) => setAdults(e.target.value)}
                      className="rounded-lg border border-line bg-card px-3 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="booking-children" className="text-xs text-mute">
                      Children
                    </label>
                    <input
                      id="booking-children"
                      type="number"
                      min={0}
                      max={
                        resolvedMaxGuests
                          ? Math.max(
                              0,
                              resolvedMaxGuests - Math.max(1, Number(adults) || 1)
                            )
                          : undefined
                      }
                      value={children}
                      onChange={(e) => setChildren(e.target.value)}
                      className="rounded-lg border border-line bg-card px-3 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                    />
                  </div>
                </div>
                {resolvedMaxGuests && (
                  <p className="-mt-2 font-sans text-[11px] text-mute">
                    Maximum {resolvedMaxGuests} guest
                    {resolvedMaxGuests === 1 ? "" : "s"} allowed per reservation.
                  </p>
                )}

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="booking-reason" className="text-xs text-mute">
                    Purpose of booking <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="booking-reason"
                    name="bookingReason"
                    required
                    value={bookingReason}
                    onChange={(e) => setBookingReason(e.target.value)}
                    className="rounded-lg border border-line bg-card px-3 py-3 text-sm text-ink focus:border-primary focus:outline-none"
                  >
                    <option value="">Please choose the purpose for booking</option>
                    {BOOKING_REASON_OPTIONS.map((option) => (
                      <option value={option} key={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="inspection-slot" className="text-xs text-mute">
                    Preferred inspection time
                  </label>
                  <select
                    id="inspection-slot"
                    value={inspectionSlot}
                    onChange={(e) => setInspectionSlot(e.target.value)}
                    className="rounded-lg border border-line bg-card px-3 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                  >
                    {INSPECTION_SLOTS.map((slot) => (
                      <option key={slot.id} value={slot.id}>
                        {slot.label}
                      </option>
                    ))}
                  </select>
                </div>

                {isBuy ? (
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="purchase-financing" className="text-xs text-mute">
                      Purchase / financing preference
                    </label>
                    <select
                      id="purchase-financing"
                      value={financingOption}
                      onChange={(e) => setFinancingOption(e.target.value)}
                      className="rounded-lg border border-line bg-card px-3 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                    >
                      {PURCHASE_FINANCING_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs text-mute">Rent payment plan</span>
                      <div className="inline-flex rounded-lg border border-line bg-soft/60 p-1">
                        {[
                          { id: "yearly", label: "Yearly" },
                          { id: "monthly", label: "Monthly" },
                        ].map((plan) => (
                          <button
                            key={plan.id}
                            type="button"
                            onClick={() => setRentPaymentPlan(plan.id)}
                            className={`flex-1 cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                              rentPaymentPlan === plan.id
                                ? "bg-primary text-white"
                                : "text-ink hover:bg-card"
                            }`}
                          >
                            {plan.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="rent-movein" className="text-xs text-mute">
                        Expected move-in (optional)
                      </label>
                      <input
                        id="rent-movein"
                        type="date"
                        min={format(minSelectableDate, "yyyy-MM-dd")}
                        value={preferredMoveIn}
                        onChange={(e) => setPreferredMoveIn(e.target.value)}
                        className="rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </>
            )}

            <div className="flex flex-col gap-1.5">
              <label htmlFor="booking-requests" className="text-xs text-mute">
                {isBuy
                  ? "Buyer offer or questions (optional)"
                  : isInspection
                    ? "Notes for the agent (optional)"
                    : "Special requests (optional)"}
              </label>
              <input
                id="booking-requests"
                type="text"
                value={specialRequests}
                onChange={(e) => setSpecialRequests(e.target.value)}
                placeholder={
                  isBuy
                    ? "Questions about title, survey, or offer price..."
                    : isInspection
                      ? "Questions or preferred contact note..."
                      : "Any arrival notes or requests"
                }
                className="rounded-lg border border-line bg-card px-3 py-2.5 text-sm text-ink placeholder:text-mute focus:border-primary focus:outline-none"
              />
            </div>

            {isShortlet && Number(price) > 0 && (
              <div className="rounded-xl border border-line bg-soft/40 px-3.5 py-2.5 font-sans text-xs text-mute">
                After submitting, you can complete payment via <strong className="text-ink">Nomba</strong> from <strong className="text-ink">My Bookings</strong> in your dashboard once your invoice is issued.
              </div>
            )}

            <div className="pt-1">
              <CustomCheckbox
                labelSize="text-xs sm:text-sm"
                checked={agreedToTerms}
                onChange={(e) => setAgreedToTerms(e.target.checked)}
                label={
                  <p>
                    I agree to the{" "}
                    <Link href="/terms" className="font-bold text-primary hover:underline">
                      Terms and Conditions
                    </Link>
                  </p>
                }
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-line bg-card px-4 py-2 text-sm text-ink transition-colors hover:bg-soft"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isPending || isLoadingDates}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-primary bg-primary px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary/90 disabled:opacity-60"
          >
            {isPending && <SpinnerMini />}
            <span>{submitLabel}</span>
          </button>
        </div>
      </form>

      {isShortlet && (
        <CancellationPolicyModal
          open={showCancelPolicyModal}
          onClose={() => {
            setShowCancelPolicyModal(false);
            setPendingCheckoutParams(null);
          }}
          onContinue={pendingCheckoutParams ? handleProceedToCheckout : undefined}
          cutoffDate={pendingCutoffDate}
          cancellationPolicy={cancellationPolicy}
          isInspection={false}
          isPending={isPending}
          continueLabel="Continue to booking"
        />
      )}
    </div>
  );
}

export default function ListingBookingModal({
  listingId = "",
  unitId = "",
  propertyId = "",
  organizationId = "",
  listingType = "RENT",
  price = null,
  currency = "NGN",
  maxGuests = null,
  isAuthenticated = false,
  availability = null,
  expiresAt = null,
  availableFrom = null,
  cancellationPolicy = null,
  initialBookings = [],
}) {
  const pathname = usePathname();
  const flowType = resolveFlowType(listingType);
  const actionLabel = !isAuthenticated
    ? flowType === "buy"
      ? "Sign in to Inquire"
      : flowType === "rent"
        ? "Sign in to Book Inspection"
        : "Sign in to Book"
    : flowType === "shortlet"
      ? "Book This Shortlet"
      : flowType === "buy"
        ? "Schedule Sales Inspection"
        : "Book Inspection Date";

  return (
    <Modal>
      <Modal.Open name={isAuthenticated ? "booking" : "login"}>
        <button
          type="button"
          onClick={() => {
            if (!isAuthenticated) {
              toast.error("Please log in to continue");
            }
          }}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-primary/90"
        >
          <Calendar className="h-4 w-4" aria-hidden="true" />
          <span>{actionLabel}</span>
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </Modal.Open>

      <Modal.Window name="booking" className="max-w-4xl">
        <ListingBookingDayPicker
          listingId={listingId}
          unitId={unitId}
          propertyId={propertyId}
          organizationId={organizationId}
          listingType={listingType}
          price={price}
          currency={currency}
          maxGuests={maxGuests}
          availability={availability}
          expiresAt={expiresAt}
          availableFrom={availableFrom}
          cancellationPolicy={cancellationPolicy}
          initialBookings={initialBookings}
        />
      </Modal.Window>

      <Modal.Window name="login" className="max-w-[520px]">
        <div className="max-h-[95vh] w-full overflow-y-auto px-1 py-4 md:w-[520px]">
          <LoginForm role="user" customRedirectUrl={pathname} />
        </div>
      </Modal.Window>
    </Modal>
  );
}

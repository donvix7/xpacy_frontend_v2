"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import {
  differenceInCalendarDays,
  eachDayOfInterval,
  format,
  isBefore,
  isSameDay,
  parse,
  startOfDay,
} from "date-fns";
import toast from "react-hot-toast";
import { ArrowUpRight, Calendar } from "lucide-react";
import Modal from "@/app/_components/Modal";
import LoginForm from "@/app/_components/LoginForm";
import CustomCheckbox from "@/app/_components/CustomCheckbox";
import SpinnerMini from "@/app/_components/SpinnerMini";
import { createInvoice, createPropertyBooking, initializeGatewayPayment } from "@/app/_lib/action";
import { getPropertyBookingsForCalendar } from "@/app/_lib/form-data-actions";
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

const IGNORED_BOOKING_STATUSES = new Set([
  "CANCELLED",
  "CANCELED",
  "REJECTED",
  "DECLINED",
]);

function resolveFlowType(listingType) {
  const normalized = String(listingType || "").trim().toUpperCase();
  if (normalized.includes("SHORT")) return "shortlet";
  if (normalized === "SALE" || normalized === "BUY" || normalized.includes("SALE")) {
    return "buy";
  }
  return "rent";
}

function parseFlexibleDate(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : startOfDay(value);
  }
  const str = String(value).trim();
  if (!str) return null;

  if (/^\d{2}-\d{2}-\d{4}$/.test(str)) {
    const parsed = parse(str, "dd-MM-yyyy", new Date());
    if (!Number.isNaN(parsed.getTime())) return startOfDay(parsed);
  }

  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) return startOfDay(parsed);
  return null;
}

function extractBookedDates(bookings, unitId) {
  if (!Array.isArray(bookings) || bookings.length === 0) return [];
  const cleanUnitId = String(unitId || "").trim();

  return bookings.flatMap((booking) => {
    if (!booking || typeof booking !== "object") return [];
    const status = String(booking.status || "").trim().toUpperCase();
    if (IGNORED_BOOKING_STATUSES.has(status)) return [];

    const bookingUnitId = String(
      booking.unitId || booking.unit?.id || booking.unit?._id || ""
    ).trim();
    if (cleanUnitId && bookingUnitId && bookingUnitId !== cleanUnitId) {
      return [];
    }

    const start = parseFlexibleDate(
      booking.checkIn ||
        booking.check_in ||
        booking.startDate ||
        booking.start_date
    );
    const end = parseFlexibleDate(
      booking.checkOut ||
        booking.check_out ||
        booking.endDate ||
        booking.end_date
    );

    if (!start && !end) return [];
    const rangeStart = start || end;
    const rangeEnd = end || start;
    if (rangeEnd < rangeStart) return [rangeStart];

    return eachDayOfInterval({ start: rangeStart, end: rangeEnd });
  });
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
  initialBookings = [],
}) {
  const router = useRouter();
  const flowType = resolveFlowType(listingType);
  const isShortlet = flowType === "shortlet";
  const isBuy = flowType === "buy";
  const isInspection = !isShortlet;

  const [selected, setSelected] = useState(
    isInspection ? undefined : { from: undefined, to: undefined }
  );
  const [isPending, startTransition] = useTransition();
  const [isLoadingDates, setIsLoadingDates] = useState(Boolean(propertyId));
  const [bookings, setBookings] = useState(() =>
    Array.isArray(initialBookings) ? initialBookings : []
  );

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
  const [paymentMethod, setPaymentMethod] = useState("NOMBA");

  useEffect(() => {
    let active = true;
    async function loadBookedDates() {
      if (!propertyId) {
        setIsLoadingDates(false);
        return;
      }
      try {
        setIsLoadingDates(true);
        const fetched = await getPropertyBookingsForCalendar(propertyId);
        if (!active) return;
        if (Array.isArray(fetched) && fetched.length > 0) {
          setBookings((prev) => {
            const seen = new Set();
            const merged = [];
            for (const b of [...(Array.isArray(prev) ? prev : []), ...fetched]) {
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
      } catch (error) {
        console.error("Error fetching booked dates:", error);
      } finally {
        if (active) setIsLoadingDates(false);
      }
    }

    loadBookedDates();
    return () => {
      active = false;
    };
  }, [propertyId]);

  const bookedDates = useMemo(
    () => extractBookedDates(bookings, unitId),
    [bookings, unitId]
  );

  const disabledDays = useMemo(() => {
    const today = startOfDay(new Date());
    return [(currDate) => isBefore(startOfDay(currDate), today), ...bookedDates];
  }, [bookedDates]);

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
    } else {
      if (!selected?.from || !selected?.to) {
        toast.error("Please choose check-in and check-out dates");
        return;
      }
      if (differenceInCalendarDays(selected.to, selected.from) < 1) {
        toast.error("Check-out date must be at least 1 day after check-in");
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

    const combinedRequestParts = [];
    if (isBuy) {
      const slotLabel =
        INSPECTION_SLOTS.find((s) => s.id === inspectionSlot)?.label || "";
      combinedRequestParts.push(
        `Purchase Inquiry${slotLabel ? ` · Slot: ${slotLabel}` : ""} · Financing: ${financingOption}`
      );
    } else if (isInspection) {
      const slotLabel =
        INSPECTION_SLOTS.find((s) => s.id === inspectionSlot)?.label || "";
      combinedRequestParts.push(
        `Rent Inspection${slotLabel ? ` · Slot: ${slotLabel}` : ""} · Plan: ${
          rentPaymentPlan === "monthly" ? "Monthly" : "Yearly"
        }`
      );
      if (preferredMoveIn) {
        combinedRequestParts.push(`Preferred move-in: ${preferredMoveIn}`);
      }
    } else if (bookingReason) {
      combinedRequestParts.push(`Reason: ${bookingReason}`);
    }

    if (specialRequests.trim()) {
      combinedRequestParts.push(specialRequests.trim());
    }

    startTransition(async () => {
      try {
        const res = await createPropertyBooking(
          {
            unitId,
            listingId,
            checkIn: checkInDate.toISOString(),
            checkOut: checkOutDate.toISOString(),
            numberOfGuests: totalGuests,
            numberOfAdults: parsedAdults,
            numberOfChildren: parsedChildren,
            specialRequests: combinedRequestParts.join(" — "),
          },
          propertyId
        );

        if (res?.success) {
          if (isShortlet && Number(price) > 0) {
            const booking = res?.data || {};
            const bookingId = booking?.id || booking?._id || booking?.bookingId || booking?.booking?.id || booking?.booking?._id || booking?.booking?.bookingId || "";
            if (!bookingId) {
              toast.error("Booking was saved, but the server did not return a booking reference for payment. Contact the property team to complete payment.", { duration: 8000 });
              onClose?.();
              router.refresh();
              return;
            }
            let invoiceId =
              booking?.invoiceId ||
              booking?.invoice?.id ||
              booking?.invoice?._id ||
              booking?.booking?.invoiceId ||
              booking?.booking?.invoice?.id ||
              booking?.booking?.invoice?._id ||
              "";
            if (!invoiceId) {
              const bookingTotal = Number(price) * nightsCount;
              const createdInvoice = await createInvoice(
                {
                  propertyId,
                  unitId,
                  type: "BOOKING",
                  items: [
                    {
                      description: `Shortlet booking: ${checkInDate.toLocaleDateString()} – ${checkOutDate.toLocaleDateString()}`,
                      quantity: nightsCount,
                      unitPrice: Number(price),
                    },
                  ],
                  subtotal: bookingTotal,
                  tax: 0,
                  discount: 0,
                  total: bookingTotal,
                  currency,
                  dueDate: new Date().toISOString(),
                },
                organizationId
              );
              invoiceId =
                createdInvoice?.id ||
                createdInvoice?._id ||
                createdInvoice?.invoiceId ||
                createdInvoice?.invoice?.id ||
                createdInvoice?.invoice?._id ||
                createdInvoice?.data?.id ||
                createdInvoice?.data?._id ||
                "";
            }
            if (!invoiceId) {
              toast.error("Booking was saved, but the invoice service did not return an invoice ID. Contact the property team to complete payment.", { duration: 8000 });
              onClose?.();
              router.refresh();
              return;
            }
            const payment = await initializeGatewayPayment({
              invoiceId,
              amount: Number(price) * nightsCount,
              currency,
              method: paymentMethod,
              purpose: "BOOKING",
              metadata: {
                type: "BOOKING",
                bookingId,
                listingId,
                unitId,
                propertyId,
                checkIn: checkInDate.toISOString(),
                checkOut: checkOutDate.toISOString(),
                numberOfGuests: totalGuests,
              },
            });

            if (payment?.success && payment?.checkoutUrl) {
              toast.success("Booking saved. Complete payment to confirm your stay.");
              window.location.assign(payment.checkoutUrl);
              return;
            }

            toast.error(
              `Your booking was saved, but checkout could not start: ${payment?.message || "payment link unavailable"}. Contact the property team to complete payment.`,
              { duration: 8000 }
            );
            onClose?.();
            router.refresh();
            return;
          }

          toast.success(
            res.message ||
              (isBuy
                ? "Sales inspection requested successfully!"
                : isInspection
                  ? "Inspection booked successfully!"
                  : "Booking created successfully!")
          );
          onClose?.();
          router.refresh();
        } else {
          toast.error(
            res?.message ||
              "Failed to create booking. This date may already be taken."
          );
        }
      } catch (error) {
        toast.error(
          error?.message || "An unexpected error occurred during booking."
        );
      }
    });
  };

  const today = startOfDay(new Date());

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
    <div className="flex max-h-[88vh] w-full flex-col gap-4 p-6 font-mono text-ink">
      <div className="text-center">
        <p className="font-sans text-lg font-bold text-primary sm:text-xl">
          {modalTitle}
        </p>
        <p className="mt-1 font-sans text-xs text-mute">{modalSubtitle}</p>
      </div>

      <form
        className="flex flex-col gap-4 overflow-y-auto pr-1"
        onSubmit={handleSubmit}
      >
        <div className="flex min-h-[290px] w-full items-center justify-center rounded-xl border border-line bg-surface/50 p-2">
          {isLoadingDates ? (
            <SpinnerMini />
          ) : (
            <DayPicker
              animate
              mode={isInspection ? "single" : "range"}
              selected={selected}
              onSelect={(val) => {
                if (isInspection) {
                  if (val) {
                    if (isBefore(startOfDay(val), today)) {
                      toast.error("You cannot select a past date.");
                      return;
                    }
                    if (bookedDates.some((booked) => isSameDay(booked, val))) {
                      toast.error(
                        "You cannot select a date that is already booked or taken."
                      );
                      return;
                    }
                  }
                  setSelected(val);
                } else {
                  const range = val;
                  if (range?.from && range?.to) {
                    const days = eachDayOfInterval({
                      start: range.from,
                      end: range.to,
                    });
                    const isInvalid = days.some((day) => {
                      if (isBefore(startOfDay(day), today)) return true;
                      return bookedDates.some((booked) =>
                        isSameDay(booked, day)
                      );
                    });
                    if (isInvalid) {
                      toast.error(
                        "You cannot select a range that includes already booked dates."
                      );
                      return;
                    }
                  }
                  setSelected(range);
                }
              }}
              disabled={disabledDays}
            />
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

        {isShortlet ? (
          <>
            {Number(price) > 0 && (
              <label className="flex flex-col gap-1.5 text-xs text-mute">
                Payment provider
                <select
                  value={paymentMethod}
                  onChange={(event) => setPaymentMethod(event.target.value)}
                  className="rounded-lg border border-line bg-card px-3 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                >
                  <option value="NOMBA">Nomba</option>
                  <option value="PAYSTACK">Paystack</option>
                </select>
                <span className="text-[11px] leading-relaxed">
                  Your stay is confirmed after the payment provider verifies payment.
                </span>
              </label>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="booking-adults" className="text-xs text-mute">
                  Adults
                </label>
                <input
                  id="booking-adults"
                  type="number"
                  min={1}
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
                  value={children}
                  onChange={(e) => setChildren(e.target.value)}
                  className="rounded-lg border border-line bg-card px-3 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="booking-reason" className="text-xs text-mute">
                Reason for booking
              </label>
              <select
                id="booking-reason"
                name="bookingReason"
                value={bookingReason}
                onChange={(e) => setBookingReason(e.target.value)}
                className="rounded-lg border border-line bg-card px-3 py-3 text-sm text-ink focus:border-primary focus:outline-none"
              >
                <option value="">Please choose the reason for booking</option>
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

        <div className="pt-1">
          <CustomCheckbox
            labelSize="text-xs sm:text-sm"
            checked={agreedToTerms}
            onChange={(e) => setAgreedToTerms(e.target.checked)}
            label={
              <p>
                I agree to the{" "}
                <Link href="#" className="font-bold text-primary">
                  Terms and Conditions
                </Link>
              </p>
            }
          />
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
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
  isAuthenticated = false,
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

      <Modal.Window name="booking" className="max-w-[500px]">
        <ListingBookingDayPicker
          listingId={listingId}
          unitId={unitId}
          propertyId={propertyId}
          organizationId={organizationId}
          listingType={listingType}
          price={price}
          currency={currency}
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

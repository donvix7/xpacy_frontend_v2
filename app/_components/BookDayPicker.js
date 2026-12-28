import { isBefore, format, differenceInCalendarDays, startOfDay } from "date-fns";
import toast from "react-hot-toast";
import { useEffect, useState, useTransition, useMemo } from "react";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import { createPropertyBooking } from "../_lib/action";
import BookingListingSelect from "./BookingListingSelect";
import { getPropertyBookingsForCalendar, getPropertyForInspection } from "../_lib/form-data-actions";
import {
    buildDisabledDayMatchers,
    extractUnavailableDatesFromBookings,
    isDateUnavailable,
    parseCalendarDate,
    rangeContainsUnavailableDate,
} from "../_lib/booking-calendar";
import { formatCurrency } from "../_lib/utils";
import { useRouter } from "next/navigation";
import CustomCheckbox from "./CustomCheckbox";
import CancellationPolicyModal from "./CancellationPolicyModal";
import Link from "next/link";
import SpinnerMini from "./SpinnerMini";

const selectOptions = [
    { label: "Lodging" },
    { label: "House party" },
    { label: "Get together" },
    { label: "Photoshoot/Videoshoot" },
    { label: "Others" }
];

function BookDayPicker({ onClose, property_id, organizationId, property_status, price = 0, currency = "NGN", availableFrom = null, cancellationPolicy = null }) {
    const isInspection = property_status !== "Shortlet";
    const [selected, setSelected] = useState(isInspection ? undefined : { from: undefined, to: undefined });
    const [isPending, startTransition] = useTransition();
    const [isLoadingDates, setIsLoadingDates] = useState(true);
    const [bookings, setBookings] = useState([]);
    const [bookingReason, setBookingReason] = useState("");
    const [listingSelection, setListingSelection] = useState(null);
    const [showCancelPolicyModal, setShowCancelPolicyModal] = useState(false);
    const [pendingBookingPayload, setPendingBookingPayload] = useState(null);
    const router = useRouter();
    const nights = !isInspection && selected?.from && selected?.to
        ? Math.max(0, differenceInCalendarDays(selected.to, selected.from))
        : 0;
    const bookingTotal = Number(price) > 0 && nights > 0 ? Number(price) * nights : 0;

    useEffect(() => {
        let active = true;
        async function fetchBookedDates() {
            try {
                setIsLoadingDates(true);
                const [calendarBookings, property] = await Promise.all([
                    getPropertyBookingsForCalendar(property_id).catch(() => []),
                    getPropertyForInspection(property_id).catch(() => null),
                ]);
                if (!active) return;
                const combined = [
                    ...(Array.isArray(calendarBookings) ? calendarBookings : []),
                    ...(Array.isArray(property?.bookings) ? property.bookings : []),
                ];
                setBookings(combined);
            } catch (error) {
                console.error("Error fetching booked dates:", error);
            } finally {
                if (active) setIsLoadingDates(false);
            }
        }

        if (property_id) fetchBookedDates();
        else setIsLoadingDates(false);
        return () => {
            active = false;
        };
    }, [property_id]);

    const today = useMemo(() => startOfDay(new Date()), []);
    const availableFromDate = useMemo(
        () => parseCalendarDate(availableFrom),
        [availableFrom]
    );
    const isFutureAvailableFrom = Boolean(
        availableFromDate && isBefore(today, availableFromDate)
    );
    const minSelectableDate = isFutureAvailableFrom ? availableFromDate : today;

    const bookedDates = useMemo(
        () => extractUnavailableDatesFromBookings(bookings, listingSelection?.unitId || ""),
        [bookings, listingSelection?.unitId]
    );

    const calendarConstraints = useMemo(
        () => ({ minDate: minSelectableDate, unavailableDates: bookedDates }),
        [minSelectableDate, bookedDates]
    );

    const disabledDays = useMemo(
        () => buildDisabledDayMatchers(calendarConstraints),
        [calendarConstraints]
    );

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!listingSelection?.listingId || !listingSelection?.unitId) {
            return toast.error("Select a listing with a unit first.");
        }

        if (isInspection) {
            if (!selected) return toast.error("Please choose an inspection date");
            if (isBefore(startOfDay(selected), minSelectableDate)) {
                return toast.error(
                    isFutureAvailableFrom
                        ? `This listing is available from ${format(minSelectableDate, "dd MMM yyyy")}.`
                        : "You cannot select a past date."
                );
            }
        } else {
            if (!selected?.from || !selected?.to) {
                return toast.error("Please choose booking dates");
            }
            if (isBefore(startOfDay(selected.from), minSelectableDate)) {
                return toast.error(
                    isFutureAvailableFrom
                        ? `This listing is available from ${format(minSelectableDate, "dd MMM yyyy")}.`
                        : "You cannot select a past date."
                );
            }
            if (!bookingReason.trim()) {
                return toast.error("Please select the purpose for your booking.");
            }
        }

        const checkIn = new Date(isInspection ? selected : selected.from);
        const checkOut = new Date(isInspection ? selected : selected.to);
        checkIn.setHours(isInspection ? 9 : 14, 0, 0, 0);
        checkOut.setHours(isInspection ? 10 : 11, 0, 0, 0);
        const bookingData = {
            unitId: listingSelection.unitId,
            listingId: listingSelection.listingId,
            checkIn: checkIn.toISOString(),
            checkOut: checkOut.toISOString(),
            numberOfGuests: 1,
            numberOfAdults: 1,
            numberOfChildren: 0,
            ...(isInspection || bookingReason ? { specialRequests: isInspection ? "Inspection" : `Reason: ${bookingReason}` } : {}),
        };

        if (!isInspection) {
            const cutoffDate = selected?.from instanceof Date ? selected.from.toISOString() : null;
            setPendingBookingPayload({ bookingData, cutoffDate });
            setShowCancelPolicyModal(true);
            return;
        }

        submitBooking(bookingData);
    };

    const handleConfirmBooking = () => {
        if (!pendingBookingPayload?.bookingData) return;
        submitBooking(pendingBookingPayload.bookingData);
    };

    const submitBooking = (bookingData) => {
        startTransition(async () => {
            try {
                // Using a regular async call inside startTransition for more granular control
                const data = await createPropertyBooking(bookingData, property_id);

                if (data.success) {
                    setShowCancelPolicyModal(false);
                    setPendingBookingPayload(null);
                    toast.success(
                        !isInspection
                            ? "Booking created! You can pay for it from your Bookings dashboard."
                            : data.message || "Inspection scheduled successfully!"
                    );
                    onClose?.();
                    router.push("/dashboard/user/bookings");
                } else {
                    toast.error(data.message || "Failed to create booking. This date may already be taken.");
                }
            } catch (error) {
                toast.error(error.message || "An unexpected error occurred during booking.");
            }
        });
    };

    return (
        <div className="flex max-h-[88vh] w-full flex-col gap-5 p-5 font-mono text-ink sm:p-6">
            <p className="border-b border-line pb-3 text-center font-sans text-lg font-bold text-primary sm:text-left sm:text-xl">{isInspection ? "Select inspection date" : "Select booking dates"}</p>
            <form className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto pr-1" onSubmit={handleSubmit}>
                <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(320px,auto)_1fr] md:items-start">
                    {/* Left column: Calendar */}
                    <div className="flex flex-col gap-3">
                        {isFutureAvailableFrom && (
                            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 font-sans text-xs font-medium text-amber-800 dark:text-amber-200">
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
                                                    return toast.error(
                                                        isFutureAvailableFrom
                                                            ? `This listing is available from ${format(minSelectableDate, "dd MMM yyyy")}.`
                                                            : "You cannot select a past date."
                                                    );
                                                }
                                                if (isDateUnavailable(val, calendarConstraints)) {
                                                    toast.error("You cannot select a date that is unavailable or already booked.");
                                                    return;
                                                }
                                            }
                                            setSelected(val);
                                        } else {
                                            const range = val;
                                            if (range?.from && isBefore(startOfDay(range.from), minSelectableDate)) {
                                                return toast.error(
                                                    isFutureAvailableFrom
                                                        ? `This listing is available from ${format(minSelectableDate, "dd MMM yyyy")}.`
                                                        : "You cannot select a past date."
                                                );
                                            }
                                            if (range?.from && range?.to && rangeContainsUnavailableDate(range.from, range.to, calendarConstraints)) {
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
                                    modifiers={{ unavailable: bookedDates }}
                                    modifiersClassNames={{
                                        unavailable: "line-through opacity-45 text-red-500/80 dark:text-red-400/80",
                                    }}
                                />
                            )}
                        </div>
                        {bookedDates.length > 0 && (
                            <div className="flex items-center gap-1.5 px-1 text-[11px] text-mute">
                                <span className="inline-block line-through font-semibold text-red-500/80 dark:text-red-400/80">
                                    12
                                </span>
                                <span>Unavailable / booked dates are disabled</span>
                            </div>
                        )}
                    </div>

                    {/* Right column: Input fields */}
                    <div className="flex min-w-0 flex-col gap-4">
                        <BookingListingSelect propertyId={property_id} value={listingSelection} onChange={setListingSelection} />
                        {!isInspection && (
                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="book-day-reason" className="text-xs text-mute">
                                    Purpose of booking <span className="text-red-500">*</span>
                                </label>
                                <select
                                    id="book-day-reason"
                                    name="bookingReason"
                                    required
                                    value={bookingReason}
                                    className="rounded-lg border border-line bg-card px-3 py-3 text-sm text-ink focus:border-primary focus:outline-none"
                                    onChange={(e) => { setBookingReason(e.target.value); }}
                                >
                                    <option value="">Please choose the purpose for booking</option>
                                    {selectOptions.map(option => <option value={option.label} key={option.label}>{option.label}</option>)}
                                </select>
                            </div>
                        )}
                        {!isInspection && bookingTotal > 0 && (
                            <div className="rounded-lg border border-line bg-soft/50 px-3 py-2.5 text-xs text-mute">
                                Estimated total: <span className="font-semibold text-ink">{formatCurrency(bookingTotal, currency)}</span>. After booking, you can pay via Nomba from your Bookings dashboard once your invoice is issued.
                            </div>
                        )}
                        <div className="pt-1">
                            <CustomCheckbox labelSize="text-xs sm:text-sm" label={<p>I agree to the <Link href="/terms" className="text-primary font-bold"> Terms and Conditions</Link> </p>} />
                        </div>
                    </div>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
                    <button type="button" onClick={onClose} className="cursor-pointer rounded-lg border border-line bg-card px-4 py-2 text-sm text-ink transition-colors hover:bg-soft">Cancel</button>
                    <button type="submit" disabled={isPending || isLoadingDates} className="flex cursor-pointer items-center gap-2 rounded-lg border border-primary bg-primary px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-700 disabled:opacity-60">
                        {isPending && <SpinnerMini />}
                        <span>Book</span>
                    </button>
                </div>
            </form>

            {!isInspection && (
                <CancellationPolicyModal
                    open={showCancelPolicyModal}
                    onClose={() => {
                        setShowCancelPolicyModal(false);
                        setPendingBookingPayload(null);
                    }}
                    onContinue={pendingBookingPayload ? handleConfirmBooking : undefined}
                    cutoffDate={pendingBookingPayload?.cutoffDate}
                    cancellationPolicy={cancellationPolicy}
                    isInspection={false}
                    isPending={isPending}
                    continueLabel="Confirm booking"
                />
            )}
        </div>
    );
}

export default BookDayPicker;

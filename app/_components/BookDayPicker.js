import { eachDayOfInterval, isBefore, parse, format, isSameDay, differenceInCalendarDays, startOfDay } from "date-fns";
import toast from "react-hot-toast";
import { useEffect, useState, useTransition, useMemo } from "react";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import { createInvoice, createPropertyBooking, initializeBookingPayment } from "../_lib/action";
import BookingListingSelect from "./BookingListingSelect";
import { getPropertyForInspection } from "../_lib/form-data-actions";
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

function parseAvailableFromDate(value) {
    if (!value) return null;
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? null : startOfDay(value);
    }
    const str = String(value).trim();
    if (!str) return null;
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
    if (isoMatch) {
        const localDate = new Date(
            Number(isoMatch[1]),
            Number(isoMatch[2]) - 1,
            Number(isoMatch[3])
        );
        return Number.isNaN(localDate.getTime()) ? null : startOfDay(localDate);
    }
    if (/^\d{2}-\d{2}-\d{4}$/.test(str)) {
        const parsed = parse(str, "dd-MM-yyyy", new Date());
        return Number.isNaN(parsed.getTime()) ? null : startOfDay(parsed);
    }
    const parsed = new Date(str);
    return Number.isNaN(parsed.getTime()) ? null : startOfDay(parsed);
}

function BookDayPicker({ onClose, property_id, organizationId, property_status, price = 0, currency = "NGN", availableFrom = null, cancellationPolicy = null }) {
    const isInspection = property_status !== "Shortlet";
    const [selected, setSelected] = useState(isInspection ? undefined : { from: undefined, to: undefined });
    const [isPending, startTransition] = useTransition();
    const [isLoadingDates, setIsLoadingDates] = useState(true);
    const [bookedDates, setBookedDates] = useState([]);
    const [bookingReason, setBookingReason] = useState("");
    const [listingSelection, setListingSelection] = useState(null);
    const [paymentMethod, setPaymentMethod] = useState("NOMBA");
    const [showCancelPolicyModal, setShowCancelPolicyModal] = useState(false);
    const [pendingBookingPayload, setPendingBookingPayload] = useState(null);
    const router = useRouter();
    const nights = !isInspection && selected?.from && selected?.to
        ? Math.max(0, differenceInCalendarDays(selected.to, selected.from))
        : 0;
    const bookingTotal = Number(price) > 0 && nights > 0 ? Number(price) * nights : 0;

    useEffect(() => {
        async function fetchBookedDates() {
            try {
                setIsLoadingDates(true);
                const property = await getPropertyForInspection(property_id);

                if (property?.bookings?.length > 0) {
                    const allBookedDays = property.bookings.flatMap(booking => {
                        if (!booking.start_date || !booking.end_date) return [];

                        // Parse dates using the format we send to the backend
                        const formatStr = "dd-MM-yyyy";
                        const start = parse(booking.start_date, formatStr, new Date());
                        const end = parse(booking.end_date, formatStr, new Date());

                        if (isNaN(start) || isNaN(end)) {
                            // Fallback to standard Date constructor if parse fails
                            const fallbackStart = new Date(booking.start_date);
                            const fallbackEnd = new Date(booking.end_date);
                            if (isNaN(fallbackStart) || isNaN(fallbackEnd)) return [];
                            return eachDayOfInterval({ start: fallbackStart, end: fallbackEnd });
                        }

                        return eachDayOfInterval({ start, end });
                    });
                    setBookedDates(allBookedDays);
                }
            } catch (error) {
                console.error("Error fetching booked dates:", error);
                // Non-blocking error, user can still try to book
            } finally {
                setIsLoadingDates(false);
            }
        }

        if (property_id) fetchBookedDates();
    }, [property_id]);

    const today = useMemo(() => startOfDay(new Date()), []);
    const availableFromDate = useMemo(
        () => parseAvailableFromDate(availableFrom),
        [availableFrom]
    );
    const isFutureAvailableFrom = Boolean(
        availableFromDate && isBefore(today, availableFromDate)
    );
    const minSelectableDate = isFutureAvailableFrom ? availableFromDate : today;

    const disabledDays = useMemo(() => {
        return [
            (currDate) => isBefore(startOfDay(currDate), minSelectableDate),
            ...bookedDates
        ];
    }, [bookedDates, minSelectableDate]);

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
                    if (!isInspection && bookingTotal > 0) {
                        const booking = data?.data?.booking || data?.data || data?.booking || data;
                        const bookingId = booking?.id || booking?._id || booking?.bookingId || "";
                        if (!bookingId) {
                            toast.error("Booking was saved, but no booking reference was returned for payment. Contact the property team to complete payment.", { duration: 8000 });
                            onClose?.();
                            router.refresh();
                            return;
                        }
                        let invoiceId = booking?.invoiceId || booking?.invoice?.id;
                        if (!invoiceId) {
                            const invoice = await createInvoice({
                                propertyId: property_id,
                                unitId: bookingData.unitId,
                                customerId: booking?.guestId || booking?.guest?.id,
                                type: "BOOKING",
                                items: [{ description: "Shortlet booking", quantity: nights, unitPrice: Number(price) }],
                                subtotal: bookingTotal, tax: 0, discount: 0, total: bookingTotal,
                                currency, dueDate: new Date().toISOString().split("T")[0],
                            }, organizationId);
                            invoiceId = invoice?.id || invoice?._id || invoice?.invoiceId;
                        }
                        if (!invoiceId) throw new Error("Booking saved, but no invoice was returned.");
                        const payment = await initializeBookingPayment({
                            invoiceId,
                            amount: bookingTotal,
                            currency,
                            method: paymentMethod,
                        });
                        if (!payment?.success || !payment?.checkoutUrl) {
                            toast.error(`Booking was saved but checkout could not start: ${payment?.message || "payment link unavailable"}. Contact the property team to complete payment.`, { duration: 8000 });
                            onClose?.();
                            router.refresh();
                            return;
                        }
                        toast.success("Booking saved. Complete payment to confirm your stay.");
                        window.location.assign(payment.checkoutUrl);
                        return;
                    }
                    toast.success(data.message || "Booking created successfully!");
                    router.push("/dashboard/user/my-properties");
                } else {
                    toast.error(data.message || "Failed to create booking. This date may already be taken.");
                }
            } catch (error) {
                toast.error(error.message || "An unexpected error occurred during booking.");
            }
        });
    };

    return (
        <div className="flex flex-col p-6 md:w-[450px] w-[350px] max-h-[600px] gap-6 font-mono">
            <p className="text-primary md:text-xl text-md font-sans text-center font-bold lg:mb-4">{isInspection ? "Select inspection date" : "Select booking dates"}</p>
            <form className="flex flex-col gap-6 overflow-y-auto" onSubmit={handleSubmit}>
                <BookingListingSelect propertyId={property_id} value={listingSelection} onChange={setListingSelection} />
                {isFutureAvailableFrom && (
                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 font-sans text-xs font-medium text-amber-800 dark:text-amber-200">
                        Available from {format(minSelectableDate, "dd MMM yyyy")} · Earlier dates cannot be booked.
                    </div>
                )}
                <div className="w-full flex justify-center min-h-[300px] items-center">
                    {isLoadingDates ? (
                        <SpinnerMini />
                    ) : (
                        <DayPicker
                            animate
                            defaultMonth={minSelectableDate}
                            mode={isInspection ? "single" : "range"}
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
                                        if (bookedDates.some(booked => isSameDay(booked, val))) {
                                            toast.error("You cannot select a date that is already booked or taken.");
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
                                    if (range?.from && range?.to) {
                                        const days = eachDayOfInterval({ start: range.from, end: range.to });
                                        const isInvalid = days.some(day => {
                                            if (isBefore(startOfDay(day), minSelectableDate)) return true;
                                            return bookedDates.some(booked => isSameDay(booked, day));
                                        });
                                        if (isInvalid) {
                                            toast.error(
                                                isFutureAvailableFrom
                                                    ? `Dates must be on or after ${format(minSelectableDate, "dd MMM yyyy")} and exclude already booked dates.`
                                                    : "You cannot select a range that includes already booked dates."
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
                {!isInspection && <div className="flex-1 flex-col flex gap-2">
                    <label className="text-gray-700">Reason for booking</label>
                    <select name="bookingReason" className="px-3 py-3.5 border border-gray-300 rounded-lg placeholder:text-gray-500" onChange={(e) => { setBookingReason(e.target.value); }}>
                        <option value="">Please choose the reason for booking</option>
                        {selectOptions.map(option => <option value={option.label} key={option.label}>{option.label}</option>)}
                    </select>
                </div>}
                {!isInspection && bookingTotal > 0 && (
                    <div className="flex flex-col gap-2">
                        <label htmlFor="booking-payment-provider" className="text-xs text-gray-700">Payment provider</label>
                        <select id="booking-payment-provider" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2.5 text-sm">
                            <option value="NOMBA">Nomba</option>
                            <option value="PAYSTACK">Paystack</option>
                        </select>
                        <p className="text-xs text-gray-500">Estimated total: {formatCurrency(bookingTotal, currency)}. Your stay is confirmed after provider payment verification.</p>
                    </div>
                )}
                <div className="mb-2">
                    <CustomCheckbox labelSize="text-md" label={<p>I agree to the <Link href="/terms" className="text-primary font-bold"> Terms and Conditions</Link> </p>} />
                </div>
                <div className="flex items-center justify-between">
                    <button type="button" onClick={onClose} className="py-2 px-3.5 border border-gray-400 rounded-lg bg-white cursor-pointer hover:bg-gray-50 transition-colors">Cancel</button>
                    <button type="submit" disabled={isPending || isLoadingDates} className="py-2 px-5 border border-primary rounded-lg bg-primary cursor-pointer text-white hover:bg-primary-700 transition-colors flex items-center gap-2">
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
                    continueLabel="Proceed to payment"
                />
            )}
        </div>
    );
}

export default BookDayPicker;

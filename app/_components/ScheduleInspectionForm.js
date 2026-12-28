"use client"
import { isPast, startOfDay } from "date-fns";
import toast from "react-hot-toast"
import { useEffect, useState, useTransition, useMemo } from "react"
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import { createPropertyBooking } from "../_lib/action";
import BookingListingSelect from "./BookingListingSelect";
import { getPropertyBookingsForCalendar, getPropertyForInspection } from "../_lib/form-data-actions";
import {
    buildDisabledDayMatchers,
    extractUnavailableDatesFromBookings,
    isDateUnavailable,
} from "../_lib/booking-calendar";
import { useRouter } from "next/navigation";
import CustomCheckbox from "./CustomCheckbox";
import Link from "next/link";
import SpinnerMini from "./SpinnerMini";

function ScheduleInspectionForm({ onClose, properties = [] }) {
    const [selectedPropertyId, setSelectedPropertyId] = useState(properties[0]?.id || properties[0]?._id || "");
    const [selected, setSelected] = useState(undefined);
    const [listingSelection, setListingSelection] = useState(null);
    const [isPending, startTransition] = useTransition();
    const [isLoadingDates, setIsLoadingDates] = useState(false);
    const [bookings, setBookings] = useState([]);
    const router = useRouter();

    useEffect(() => {
        let active = true;
        async function fetchBookedDates() {
            if (!selectedPropertyId) {
                setIsLoadingDates(false);
                setBookings([]);
                return;
            }
            try {
                setIsLoadingDates(true);
                const [calendarBookings, property] = await Promise.all([
                    getPropertyBookingsForCalendar(selectedPropertyId).catch(() => []),
                    getPropertyForInspection(selectedPropertyId).catch(() => null),
                ]);
                if (!active) return;
                setBookings([
                    ...(Array.isArray(calendarBookings) ? calendarBookings : []),
                    ...(Array.isArray(property?.bookings) ? property.bookings : []),
                ]);
            } catch (error) {
                console.error("Error fetching booked dates:", error);
            } finally {
                if (active) setIsLoadingDates(false);
            }
        }

        fetchBookedDates();
        return () => {
            active = false;
        };
    }, [selectedPropertyId]);

    const bookedDates = useMemo(
        () => extractUnavailableDatesFromBookings(bookings, listingSelection?.unitId || ""),
        [bookings, listingSelection?.unitId]
    );

    const calendarConstraints = useMemo(
        () => ({ minDate: startOfDay(new Date()), unavailableDates: bookedDates }),
        [bookedDates]
    );

    const disabledDays = useMemo(
        () => buildDisabledDayMatchers(calendarConstraints),
        [calendarConstraints]
    );

    const handleSubmit = (e) => {
        e.preventDefault();

        if (!selectedPropertyId) return toast.error("Please select a property to inspect");
        if (!listingSelection?.listingId || !listingSelection?.unitId) return toast.error("Select a listing with a unit first.");
        if (!selected) return toast.error("Please choose an inspection date");

        startTransition(async () => {
            try {
                const checkIn = new Date(selected);
                const checkOut = new Date(selected);
                checkIn.setHours(9, 0, 0, 0);
                checkOut.setHours(10, 0, 0, 0);
                const data = await createPropertyBooking({
                    unitId: listingSelection.unitId,
                    listingId: listingSelection.listingId,
                    checkIn: checkIn.toISOString(),
                    checkOut: checkOut.toISOString(),
                    numberOfGuests: 1,
                    numberOfAdults: 1,
                    numberOfChildren: 0,
                    specialRequests: "Inspection",
                }, selectedPropertyId);

                if (data.success) {
                    toast.success(data.message || "Inspection scheduled successfully!");
                    onClose();
                    router.refresh();
                } else {
                    toast.error(data.message || "Failed to schedule inspection. This date may already be taken.");
                }
            } catch (error) {
                toast.error(error.message || "An unexpected error occurred while scheduling the inspection.");
            }
        })
    }

    return (
        <div className="flex flex-col p-6 w-[350px] md:w-[480px] max-h-[600px] gap-6 font-mono">
            <p className="text-primary md:text-xl text-md font-sans text-center font-bold lg:mb-4">Schedule an inspection</p>
            <form className="flex flex-col gap-6 overflow-y-auto" onSubmit={handleSubmit}>
                <div className="flex flex-col gap-2">
                    <label className="text-gray-700 text-sm">Property to inspect</label>
                    <select
                        name="property_id"
                        value={selectedPropertyId}
                        onChange={(e) => { setSelectedPropertyId(e.target.value); setSelected(undefined); setListingSelection(null); }}
                        className="px-3 py-3 border border-gray-300 rounded-lg placeholder:text-gray-500"
                    >
                        {properties.length === 0 && <option value="">No properties available</option>}
                        {properties.map(property => (
                            <option key={property.id || property._id} value={property.id || property._id}>
                                {property.property_name || "Untitled property"}
                            </option>
                        ))}
                    </select>
                </div>
                <BookingListingSelect propertyId={selectedPropertyId} value={listingSelection} onChange={setListingSelection} />
                <div className="w-full flex justify-center min-h-[300px] items-center">
                    {isLoadingDates ? (
                        <SpinnerMini />
                    ) : (
                        <DayPicker
                            animate
                            mode="single"
                            selected={selected}
                            onSelect={(val) => {
                                if (val) {
                                    if (isPast(val)) return toast.error("You cannot select a past date.");
                                    if (isDateUnavailable(val, calendarConstraints)) {
                                        toast.error("You cannot select a date that is unavailable or already booked.");
                                        return;
                                    }
                                }
                                setSelected(val);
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
                    <div className="flex items-center gap-1.5 px-1 text-[11px] text-gray-500">
                        <span className="inline-block line-through font-semibold text-red-500/80">
                            12
                        </span>
                        <span>Unavailable / booked dates are disabled</span>
                    </div>
                )}
                <div className="mb-2">
                    <CustomCheckbox labelSize="text-md" label={<p>I agree to the <Link href={"#"} className="text-primary font-bold"> Terms and Conditions</Link> </p>} />
                </div>
                <div className="flex items-center justify-between">
                    <button type="button" onClick={onClose} className="py-2 px-3.5 border border-gray-400 rounded-lg bg-white cursor-pointer hover:bg-gray-50 transition-colors">Cancel</button>
                    <button type="submit" disabled={isPending || isLoadingDates} className="py-2 px-5 border border-primary rounded-lg bg-primary cursor-pointer text-white hover:bg-primary-700 transition-colors flex items-center gap-2">
                        {isPending && <SpinnerMini />}
                        <span>Schedule Inspection</span>
                    </button>
                </div>
            </form>
        </div>
    )
}

export default ScheduleInspectionForm

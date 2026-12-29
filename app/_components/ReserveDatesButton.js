"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import {
  differenceInCalendarDays,
  eachDayOfInterval,
  format,
  isBefore,
  startOfDay,
  subDays,
} from "date-fns";
import { CalendarOff, Loader2, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import ConfirmDeleteModal from "./ConfirmDeleteModal";
import Modal from "./Modal";
import {
  createUnitBlockedDate,
  deleteUnitBlockedDate,
  fetchUnitBlockedDatesAction,
} from "@/app/_lib/action";
import {
  buildDisabledDayMatchers,
  dedupeCalendarDates,
  extractUnavailableDatesFromBlockedDates,
  extractUnavailableDatesFromBookings,
  isDateUnavailable,
  parseCalendarDate,
  UNAVAILABLE_DAY_CLASSNAME,
} from "@/app/_lib/booking-calendar";
import { getPropertyBookingsForCalendar } from "@/app/_lib/form-data-actions";

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString("en-NG", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

function getDurationLabel(startValue, endValue) {
  if (!startValue || !endValue) return "";
  const start = new Date(startValue);
  const end = new Date(endValue);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return "";
  const days = Math.round((end.getTime() - start.getTime()) / 86_400_000);
  if (days <= 0) return "";
  return `${days} day${days === 1 ? "" : "s"}`;
}

function getRecordId(item) {
  return String(item?.id || item?._id || "").trim();
}

const EMPTY_RANGE = { from: undefined, to: undefined };

export default function ReserveDatesButton({
  unitId,
  propertyId = "",
  unitLabel = "this unit",
  revalidateTarget = "",
  initialBlockedDates = [],
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selectedRange, setSelectedRange] = useState(EMPTY_RANGE);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [blockedDates, setBlockedDates] = useState(() =>
    Array.isArray(initialBlockedDates) ? initialBlockedDates : []
  );
  const [bookings, setBookings] = useState([]);
  const [loadingDates, setLoadingDates] = useState(false);
  const [deletingItem, setDeletingItem] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setBlockedDates(
      Array.isArray(initialBlockedDates) ? initialBlockedDates : []
    );
  }, [initialBlockedDates]);

  const today = useMemo(() => startOfDay(new Date()), []);

  const blockedCalendarDates = useMemo(
    () => extractUnavailableDatesFromBlockedDates(blockedDates),
    [blockedDates]
  );

  const bookedCalendarDates = useMemo(
    () => extractUnavailableDatesFromBookings(bookings, unitId),
    [bookings, unitId]
  );

  const unavailableCalendarDates = useMemo(
    () =>
      dedupeCalendarDates([...blockedCalendarDates, ...bookedCalendarDates]),
    [blockedCalendarDates, bookedCalendarDates]
  );

  const calendarConstraints = useMemo(
    () => ({
      minDate: today,
      unavailableDates: unavailableCalendarDates,
    }),
    [today, unavailableCalendarDates]
  );

  const disabledDays = useMemo(
    () => buildDisabledDayMatchers(calendarConstraints),
    [calendarConstraints]
  );

  const blockedDaysCount = useMemo(() => {
    if (!selectedRange?.from || !selectedRange?.to) return 0;
    const diff = differenceInCalendarDays(selectedRange.to, selectedRange.from);
    return diff > 0 ? diff : 0;
  }, [selectedRange]);

  const rangeOverlapsBlocked = (from, to) => {
    const start = parseCalendarDate(from);
    const end = parseCalendarDate(to);
    if (!start || !end) return false;
    const diff = differenceInCalendarDays(end, start);
    if (diff <= 0) return isDateUnavailable(start, calendarConstraints);
    const lastBlocked = subDays(end, 1);
    const days = eachDayOfInterval({ start, end: lastBlocked });
    return days.some((day) => isDateUnavailable(day, calendarConstraints));
  };

  if (!unitId) return null;

  const loadBlockedDates = async () => {
    setLoadingDates(true);
    try {
      const [blockedRes, bookingsRes] = await Promise.allSettled([
        fetchUnitBlockedDatesAction(unitId, { limit: 100 }),
        propertyId
          ? getPropertyBookingsForCalendar(propertyId)
          : Promise.resolve([]),
      ]);

      if (blockedRes.status === "fulfilled" && blockedRes.value?.success) {
        setBlockedDates(
          Array.isArray(blockedRes.value.blockedDates)
            ? blockedRes.value.blockedDates
            : []
        );
      } else {
        const msg =
          blockedRes.status === "fulfilled"
            ? blockedRes.value?.message
            : blockedRes.reason?.message;
        toast.error(msg || "Failed to load reserved dates.");
      }

      if (bookingsRes.status === "fulfilled" && Array.isArray(bookingsRes.value)) {
        setBookings(bookingsRes.value);
      }
    } catch (err) {
      toast.error(err?.message || "Failed to load reserved dates.");
    } finally {
      setLoadingDates(false);
    }
  };

  const handleOpen = () => {
    setOpen(true);
    void loadBlockedDates();
  };

  const handleSelectRange = (range) => {
    if (!range) {
      setSelectedRange(EMPTY_RANGE);
      return;
    }
    if (range.from && isBefore(startOfDay(range.from), today)) {
      toast.error("You cannot select a past date.");
      return;
    }
    if (range.from && range.to && rangeOverlapsBlocked(range.from, range.to)) {
      toast.error("Your selected range includes dates that are already blocked.");
      return;
    }
    setSelectedRange(range);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (!selectedRange?.from || !selectedRange?.to) {
      toast.error("Please select a start date and an end date on the calendar.");
      return;
    }

    if (differenceInCalendarDays(selectedRange.to, selectedRange.from) < 1) {
      toast.error("Please select a start date and an end date at least 1 day apart.");
      return;
    }

    if (rangeOverlapsBlocked(selectedRange.from, selectedRange.to)) {
      toast.error("Your selected range includes dates that are already blocked.");
      return;
    }

    const startDate = format(selectedRange.from, "yyyy-MM-dd");
    const endDate = format(selectedRange.to, "yyyy-MM-dd");
    const trimmedReason = reason.trim();

    setSaving(true);
    try {
      const res = await createUnitBlockedDate(
        unitId,
        {
          startDate,
          endDate,
          ...(trimmedReason ? { reason: trimmedReason } : {}),
        },
        revalidateTarget
      );

      if (!res?.success) {
        toast.error(res?.message || "Failed to reserve dates.");
        return;
      }

      toast.success("Dates reserved successfully.");
      setSelectedRange(EMPTY_RANGE);
      setReason("");
      await loadBlockedDates();
      router.refresh();
    } catch (err) {
      toast.error(err?.message || "Failed to reserve dates.");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem || isDeleting) return;
    const blockedDateId = getRecordId(deletingItem);
    if (!blockedDateId) {
      toast.error("Blocked date ID is missing.");
      return;
    }

    setIsDeleting(true);
    try {
      const res = await deleteUnitBlockedDate(
        unitId,
        blockedDateId,
        revalidateTarget
      );
      if (!res?.success) {
        toast.error(res?.message || "Failed to delete blocked dates.");
        return;
      }

      toast.success("Blocked dates deleted.");
      setDeletingItem(null);
      await loadBlockedDates();
      router.refresh();
    } catch (err) {
      toast.error(err?.message || "Failed to delete blocked dates.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-[12.5px] font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20"
      >
        <CalendarOff className="h-3.5 w-3.5" aria-hidden="true" />
        Reserve dates
      </button>

      <Modal.Window
        open={open}
        onClose={() => !saving && !isDeleting && setOpen(false)}
        hideCloseButton
        closeOnOverlayClick={!saving && !isDeleting}
        closeOnEscape={!saving && !isDeleting}
        className="max-w-4xl"
        ariaLabel="Reserve dates"
      >
        <div className="flex max-h-[88vh] flex-col bg-card text-ink">
          <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
            <div>
              <h2 className="text-lg font-bold text-ink">Reserve dates</h2>
              <p className="mt-0.5 text-xs text-mute">
                Block or manage reserved dates on the booking calendar for{" "}
                {unitLabel}.
              </p>
            </div>
            <button
              type="button"
              disabled={saving || isDeleting}
              onClick={() => setOpen(false)}
              aria-label="Close reserve dates modal"
              className="cursor-pointer rounded-lg border border-line p-2 text-mute transition-colors hover:bg-soft hover:text-ink disabled:opacity-50"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          <form
            onSubmit={handleSubmit}
            className="flex-1 overflow-y-auto px-6 py-5"
          >
            <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(320px,auto)_1fr] md:items-start">
              {/* Left column: Calendar picker */}
              <div className="flex flex-col gap-3">
                <div className="flex min-h-[300px] shrink-0 justify-center overflow-x-auto rounded-xl border border-line bg-surface/50 p-3">
                  {loadingDates && blockedDates.length === 0 ? (
                    <div className="flex items-center justify-center gap-2 text-sm text-mute">
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Loading calendar...
                    </div>
                  ) : (
                    <DayPicker
                      animate
                      defaultMonth={today}
                      mode="range"
                      excludeDisabled
                      selected={selectedRange}
                      onSelect={handleSelectRange}
                      disabled={disabledDays}
                      modifiers={{ unavailable: unavailableCalendarDates }}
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
                      Reserved / booked dates (unavailable)
                      {unavailableCalendarDates.length > 0
                        ? ` · ${unavailableCalendarDates.length} day${unavailableCalendarDates.length === 1 ? "" : "s"}`
                        : ""}
                    </span>
                  </span>
                </div>

                {selectedRange?.from && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-soft/60 px-3.5 py-2.5 text-xs text-ink">
                    <span>
                      {format(selectedRange.from, "dd MMM yyyy")}
                      {selectedRange.to
                        ? ` → ${format(selectedRange.to, "dd MMM yyyy")}`
                        : " → Select end date"}
                    </span>
                    <div className="flex items-center gap-2.5">
                      {blockedDaysCount > 0 && (
                        <span className="font-semibold text-primary">
                          {blockedDaysCount} day{blockedDaysCount === 1 ? "" : "s"}{" "}
                          blocked
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedRange(EMPTY_RANGE)}
                        className="cursor-pointer text-[11px] font-semibold text-mute underline hover:text-ink"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Right column: Summary, reason, submit & existing blocks */}
              <div className="flex min-w-0 flex-col gap-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-line bg-canvas px-3.5 py-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-mute">
                      Start date (inclusive)
                    </p>
                    <p className="mt-1 font-mono text-sm font-semibold text-ink">
                      {selectedRange?.from
                        ? format(selectedRange.from, "EEE, dd MMM yyyy")
                        : "Pick on calendar"}
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-canvas px-3.5 py-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-mute">
                      End date (exclusive)
                    </p>
                    <p className="mt-1 font-mono text-sm font-semibold text-ink">
                      {selectedRange?.to
                        ? format(selectedRange.to, "EEE, dd MMM yyyy")
                        : "Pick on calendar"}
                    </p>
                  </div>
                </div>

                <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
                  Reason (optional)
                  <textarea
                    rows={2}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Why the dates are blocked"
                    className="rounded-lg border border-line bg-canvas px-3 py-2 text-sm font-normal text-ink outline-none focus:border-primary"
                  />
                </label>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="submit"
                    disabled={saving || blockedDaysCount < 1}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {saving && (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    )}
                    <span>{saving ? "Reserving..." : "Reserve dates"}</span>
                  </button>
                </div>

                {/* Existing reserved / blocked dates */}
                <div className="space-y-3 border-t border-line pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-ink">
                      Existing reserved / blocked dates
                    </h3>
                    <span className="font-mono text-xs text-mute">
                      {blockedDates.length} total
                    </span>
                  </div>

                  {loadingDates ? (
                    <div className="flex items-center justify-center gap-2 py-5 text-sm text-mute">
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Loading reserved dates...
                    </div>
                  ) : blockedDates.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-line py-5 text-center text-xs text-mute">
                      No reserved or blocked dates yet.
                    </div>
                  ) : (
                    <div className="max-h-56 divide-y divide-line overflow-y-auto rounded-xl border border-line">
                      {blockedDates.map((item, idx) => {
                        const id = getRecordId(item);
                        const duration = getDurationLabel(
                          item?.startDate,
                          item?.endDate
                        );
                        return (
                          <div
                            key={id || idx}
                            className="flex items-center justify-between gap-3 px-4 py-3"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-semibold text-ink">
                                  {formatDate(item?.startDate)} –{" "}
                                  {formatDate(item?.endDate)}
                                </span>
                                {duration && (
                                  <span className="rounded-full bg-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-mute">
                                    {duration}
                                  </span>
                                )}
                              </div>
                              {item?.reason && (
                                <p className="mt-0.5 truncate text-xs text-mute">
                                  {item.reason}
                                </p>
                              )}
                            </div>
                            {id && (
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => setDeletingItem(item)}
                                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/10"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                Delete
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </form>

          <footer className="flex justify-end border-t border-line px-6 py-4">
            <button
              type="button"
              disabled={saving || isDeleting}
              onClick={() => setOpen(false)}
              className="cursor-pointer rounded-xl border border-line px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-soft disabled:opacity-50"
            >
              Close
            </button>
          </footer>
        </div>
      </Modal.Window>

      <Modal.Window
        open={Boolean(deletingItem)}
        onClose={() => !isDeleting && setDeletingItem(null)}
        hideCloseButton
        closeOnOverlayClick={!isDeleting}
        closeOnEscape={!isDeleting}
        className="max-w-md"
        ariaLabel="Confirm delete blocked dates"
      >
        {deletingItem && (
          <ConfirmDeleteModal
            heading="Delete blocked dates?"
            description={`Are you sure you want to delete the block from ${formatDate(
              deletingItem.startDate
            )} to ${formatDate(deletingItem.endDate)} for ${unitLabel}?`}
            confirmLabel="Delete"
            cancelLabel="Keep block"
            icon={Trash2}
            variant="danger"
            onConfirm={() => void handleConfirmDelete()}
            onClose={() => setDeletingItem(null)}
            isPending={isDeleting}
          />
        )}
      </Modal.Window>
    </>
  );
}

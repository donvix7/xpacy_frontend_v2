"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarOff, Loader2, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import ConfirmDeleteModal from "./ConfirmDeleteModal";
import Modal from "./Modal";
import {
  createUnitBlockedDate,
  deleteUnitBlockedDate,
  fetchUnitBlockedDatesAction,
} from "@/app/_lib/action";

function getNextDayIso(dateStr) {
  if (!dateStr) return "";
  const date = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return "";
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().split("T")[0];
}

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

const emptyForm = {
  startDate: "",
  endDate: "",
  reason: "",
};

export default function ReserveDatesButton({
  unitId,
  unitLabel = "this unit",
  revalidateTarget = "",
  initialBlockedDates = [],
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [blockedDates, setBlockedDates] = useState(() =>
    Array.isArray(initialBlockedDates) ? initialBlockedDates : []
  );
  const [loadingDates, setLoadingDates] = useState(false);
  const [deletingItem, setDeletingItem] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setBlockedDates(
      Array.isArray(initialBlockedDates) ? initialBlockedDates : []
    );
  }, [initialBlockedDates]);

  if (!unitId) return null;

  const minEndDate = getNextDayIso(form.startDate);

  const loadBlockedDates = async () => {
    setLoadingDates(true);
    try {
      const res = await fetchUnitBlockedDatesAction(unitId);
      if (res?.success) {
        setBlockedDates(Array.isArray(res.blockedDates) ? res.blockedDates : []);
      } else {
        toast.error(res?.message || "Failed to load reserved dates.");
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    const startDate = form.startDate.trim();
    const endDate = form.endDate.trim();
    const reason = form.reason.trim();

    if (!startDate || !endDate) {
      toast.error("Start date and end date are required.");
      return;
    }

    const startMs = new Date(`${startDate}T00:00:00Z`).getTime();
    const endMs = new Date(`${endDate}T00:00:00Z`).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      toast.error("End date must be after start date.");
      return;
    }

    setSaving(true);
    try {
      const res = await createUnitBlockedDate(
        unitId,
        {
          startDate,
          endDate,
          ...(reason ? { reason } : {}),
        },
        revalidateTarget
      );

      if (!res?.success) {
        toast.error(res?.message || "Failed to reserve dates.");
        return;
      }

      toast.success("Dates reserved successfully.");
      setForm(emptyForm);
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
        className="max-w-2xl"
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

          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
                  Start date *
                  <input
                    type="date"
                    required
                    value={form.startDate}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        startDate: nextStart,
                        endDate:
                          prev.endDate && nextStart && prev.endDate <= nextStart
                            ? ""
                            : prev.endDate,
                      }));
                    }}
                    className="rounded-lg border border-line bg-canvas px-3 py-2 text-sm font-normal text-ink outline-none focus:border-primary"
                  />
                  <span className="text-[11px] font-normal text-mute">
                    First blocked day (inclusive)
                  </span>
                </label>

                <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
                  End date *
                  <input
                    type="date"
                    required
                    min={minEndDate || undefined}
                    value={form.endDate}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, endDate: e.target.value }))
                    }
                    className="rounded-lg border border-line bg-canvas px-3 py-2 text-sm font-normal text-ink outline-none focus:border-primary"
                  />
                  <span className="text-[11px] font-normal text-mute">
                    Day the block lifts (exclusive — checkout day stays bookable)
                  </span>
                </label>
              </div>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
                Reason (optional)
                <textarea
                  rows={2}
                  value={form.reason}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, reason: e.target.value }))
                  }
                  placeholder="Why the dates are blocked"
                  className="rounded-lg border border-line bg-canvas px-3 py-2 text-sm font-normal text-ink outline-none focus:border-primary"
                />
              </label>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  )}
                  <span>{saving ? "Reserving..." : "Reserve dates"}</span>
                </button>
              </div>
            </form>

            {/* Existing reserved / blocked dates */}
            <div className="space-y-3 border-t border-line pt-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-ink">
                  Existing reserved / blocked dates
                </h3>
                <span className="font-mono text-xs text-mute">
                  {blockedDates.length} total
                </span>
              </div>

              {loadingDates ? (
                <div className="flex items-center justify-center gap-2 py-6 text-sm text-mute">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Loading reserved dates...
                </div>
              ) : blockedDates.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line py-6 text-center text-xs text-mute">
                  No reserved or blocked dates yet.
                </div>
              ) : (
                <div className="divide-y divide-line rounded-xl border border-line">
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

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarOff, Loader2, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import ConfirmDeleteModal from "./ConfirmDeleteModal";
import DashboardGridItem from "./DashboardGridItems";
import DataTable from "./DataTable";
import EmptyState from "./EmptyState";
import Modal from "./Modal";
import {
  deleteUnitBlockedDate,
  fetchUnitBlockedDatesAction,
} from "@/app/_lib/action";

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
  if (!startValue || !endValue) return "—";
  const start = new Date(startValue);
  const end = new Date(endValue);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return "—";
  const days = Math.round((end.getTime() - start.getTime()) / 86_400_000);
  if (days <= 0) return "—";
  return `${days} day${days === 1 ? "" : "s"}`;
}

function getRecordId(item) {
  return String(item?.id || item?._id || "").trim();
}

export default function UnitBlockedDatesSection({
  unitId,
  initialBlockedDates = [],
  unitLabel = "this unit",
  revalidateTarget = "",
  canManage = true,
}) {
  const router = useRouter();
  const [items, setItems] = useState(() =>
    Array.isArray(initialBlockedDates) ? initialBlockedDates : []
  );
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [isFiltered, setIsFiltered] = useState(false);
  const [loading, setLoading] = useState(false);
  const [deletingItem, setDeletingItem] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!isFiltered) {
      setItems(Array.isArray(initialBlockedDates) ? initialBlockedDates : []);
    }
  }, [initialBlockedDates, isFiltered]);

  const loadBlockedDates = async (nextFrom = from, nextTo = to) => {
    if (!unitId) return;
    setLoading(true);
    try {
      const res = await fetchUnitBlockedDatesAction(unitId, {
        from: nextFrom,
        to: nextTo,
      });
      if (res?.success) {
        setItems(Array.isArray(res.blockedDates) ? res.blockedDates : []);
      } else {
        toast.error(res?.message || "Failed to load booked dates.");
      }
    } catch (err) {
      toast.error(err?.message || "Failed to load booked dates.");
    } finally {
      setLoading(false);
    }
  };

  const handleFilter = () => {
    setIsFiltered(Boolean(from || to));
    void loadBlockedDates(from, to);
  };

  const handleReset = () => {
    setFrom("");
    setTo("");
    setIsFiltered(false);
    void loadBlockedDates("", "");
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
        toast.error(res?.message || "Failed to remove blocked dates.");
        return;
      }

      toast.success("Blocked dates removed.");
      setDeletingItem(null);
      await loadBlockedDates(from, to);
      router.refresh();
    } catch (err) {
      toast.error(err?.message || "Failed to remove blocked dates.");
    } finally {
      setIsDeleting(false);
    }
  };

  const columns = [
    {
      heading: "Start Date",
      render: (item) => (
        <span className="font-mono font-semibold text-ink whitespace-nowrap">
          {formatDate(item?.startDate)}
        </span>
      ),
    },
    {
      heading: "End Date",
      render: (item) => (
        <span className="font-mono font-semibold text-ink whitespace-nowrap">
          {formatDate(item?.endDate)}
        </span>
      ),
    },
    {
      heading: "Duration",
      center: true,
      render: (item) => (
        <span className="inline-flex rounded-full bg-soft px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ink">
          {getDurationLabel(item?.startDate, item?.endDate)}
        </span>
      ),
    },
    {
      heading: "Reason",
      className: "max-w-[260px]",
      render: (item) => (
        <span
          className="block truncate text-xs text-mute"
          title={item?.reason || undefined}
        >
          {item?.reason || "—"}
        </span>
      ),
    },
    {
      heading: "Created",
      render: (item) => (
        <span className="font-mono text-xs text-mute whitespace-nowrap">
          {formatDate(item?.createdAt)}
        </span>
      ),
    },
    ...(canManage
      ? [
          {
            heading: "Actions",
            align: "right",
            render: (item) => {
              const id = getRecordId(item);
              if (!id) return null;
              return (
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setDeletingItem(item)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </button>
              );
            },
          },
        ]
      : []),
  ];

  return (
    <>
      <DashboardGridItem title={`Booked / Reserved Dates (${items.length})`}>
        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-line bg-canvas/60 p-4">
          <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wide text-mute">
            From
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="rounded-lg border border-line bg-card px-2.5 py-1.5 text-xs font-normal text-ink outline-none focus:border-primary"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wide text-mute">
            To
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="rounded-lg border border-line bg-card px-2.5 py-1.5 text-xs font-normal text-ink outline-none focus:border-primary"
            />
          </label>
          <button
            type="button"
            disabled={loading}
            onClick={handleFilter}
            className="cursor-pointer rounded-lg border border-primary bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/20 disabled:opacity-60"
          >
            Filter
          </button>
          {(from || to) && (
            <button
              type="button"
              disabled={loading}
              onClick={handleReset}
              className="cursor-pointer rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-mute transition-colors hover:bg-soft hover:text-ink"
            >
              Reset
            </button>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-mute">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Loading booked dates...
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<CalendarOff className="h-10 w-10 text-primary" aria-hidden="true" />}
            message={
              from || to
                ? "No booked or reserved dates found for this range."
                : "No booked or reserved dates yet for this unit."
            }
          />
        ) : (
          <DataTable
            data={items}
            columns={columns}
            showPagination={items.length > 10}
            className="p-0! border-none shadow-none"
            rowKey={(item, index) => getRecordId(item) || index}
          />
        )}
      </DashboardGridItem>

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

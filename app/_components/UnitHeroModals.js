"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Gauge, Loader2, PackagePlus, Plus, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import ConfirmDeleteModal from "./ConfirmDeleteModal";
import Modal from "./Modal";
import {
  createUnitInventoryItem,
  createUnitUtilityReading,
  deleteUnitUtilityReading,
  fetchUnitUtilityReadingsAction,
} from "@/app/_lib/action";

const INVENTORY_CONDITIONS = [
  { value: "GOOD", label: "Good" },
  { value: "FAIR", label: "Fair" },
  { value: "POOR", label: "Poor" },
  { value: "NEEDS_REPAIR", label: "Needs repair" },
];

const UTILITY_TYPES = [
  { value: "ELECTRICITY", label: "Electricity" },
  { value: "WATER", label: "Water" },
  { value: "GAS", label: "Gas" },
  { value: "INTERNET", label: "Internet" },
  { value: "OTHER", label: "Other" },
];

const UTILITY_BADGES = {
  ELECTRICITY: "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
  WATER: "bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300",
  GAS: "bg-orange-100 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300",
  INTERNET: "bg-violet-100 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300",
  OTHER: "bg-soft text-mute",
};

function getTodayIso() {
  return new Date().toISOString().split("T")[0];
}

function formatReadingDate(value) {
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

const emptyInventoryForm = {
  name: "",
  quantity: "1",
  condition: "FAIR",
  value: "",
  notes: "",
};

const createEmptyReadingForm = () => ({
  utilityType: "ELECTRICITY",
  reading: "",
  readAt: getTodayIso(),
  notes: "",
});

export default function UnitHeroModals({
  unitId,
  unitLabel = "Unit",
  revalidateTarget = "",
  initialReadings = [],
  canManage = true,
}) {
  const router = useRouter();

  // Inventory modal state
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [inventoryForm, setInventoryForm] = useState(emptyInventoryForm);
  const [savingInventory, setSavingInventory] = useState(false);

  // Utility readings modal state
  const [readingsOpen, setReadingsOpen] = useState(false);
  const [readings, setReadings] = useState(() =>
    Array.isArray(initialReadings) ? initialReadings : []
  );
  const [loadingReadings, setLoadingReadings] = useState(false);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showReadingForm, setShowReadingForm] = useState(false);
  const [readingForm, setReadingForm] = useState(createEmptyReadingForm);
  const [savingReading, setSavingReading] = useState(false);
  const [deletingReading, setDeletingReading] = useState(null);
  const [isDeletingReading, setIsDeletingReading] = useState(false);

  const loadReadings = async (nextFrom = dateFrom, nextTo = dateTo) => {
    if (!unitId) return;
    setLoadingReadings(true);
    try {
      const res = await fetchUnitUtilityReadingsAction(unitId, {
        dateFrom: nextFrom,
        dateTo: nextTo,
      });
      if (res?.success) {
        setReadings(Array.isArray(res.readings) ? res.readings : []);
      } else {
        toast.error(res?.message || "Failed to load utility readings.");
      }
    } catch (err) {
      toast.error(err?.message || "Failed to load utility readings.");
    } finally {
      setLoadingReadings(false);
    }
  };

  const handleOpenReadings = () => {
    setReadingsOpen(true);
    void loadReadings(dateFrom, dateTo);
  };

  const handleResetFilters = () => {
    setDateFrom("");
    setDateTo("");
    void loadReadings("", "");
  };

  const handleInventorySubmit = async (e) => {
    e.preventDefault();
    if (savingInventory) return;

    const name = inventoryForm.name.trim();
    if (!name) {
      toast.error("Item name is required.");
      return;
    }

    const quantity = Number(inventoryForm.quantity);
    if (!Number.isFinite(quantity) || quantity < 1) {
      toast.error("Quantity must be at least 1.");
      return;
    }

    const hasValue = inventoryForm.value !== "";
    const parsedValue = hasValue ? Number(inventoryForm.value) : undefined;
    if (hasValue && (!Number.isFinite(parsedValue) || parsedValue < 0)) {
      toast.error("Value must be a non-negative number.");
      return;
    }

    setSavingInventory(true);
    try {
      const res = await createUnitInventoryItem(
        unitId,
        {
          name,
          quantity,
          condition: inventoryForm.condition || "FAIR",
          ...(hasValue ? { value: parsedValue } : {}),
          ...(inventoryForm.notes.trim() ? { notes: inventoryForm.notes.trim() } : {}),
        },
        revalidateTarget
      );

      if (!res?.success) {
        toast.error(res?.message || "Failed to add inventory item.");
        return;
      }

      toast.success("Inventory item added.");
      setInventoryForm(emptyInventoryForm);
      setInventoryOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err?.message || "Failed to add inventory item.");
    } finally {
      setSavingInventory(false);
    }
  };

  const handleReadingSubmit = async (e) => {
    e.preventDefault();
    if (savingReading) return;

    const readingVal = Number(readingForm.reading);
    if (readingForm.reading === "" || !Number.isFinite(readingVal)) {
      toast.error("A valid numeric meter reading is required.");
      return;
    }
    if (!readingForm.readAt) {
      toast.error("Read date is required.");
      return;
    }

    setSavingReading(true);
    try {
      const res = await createUnitUtilityReading(
        unitId,
        {
          utilityType: readingForm.utilityType,
          reading: readingVal,
          readAt: readingForm.readAt,
          ...(readingForm.notes.trim() ? { notes: readingForm.notes.trim() } : {}),
        },
        revalidateTarget
      );

      if (!res?.success) {
        toast.error(res?.message || "Failed to record utility reading.");
        return;
      }

      toast.success("Utility reading recorded.");
      setReadingForm(createEmptyReadingForm());
      setShowReadingForm(false);
      await loadReadings(dateFrom, dateTo);
      router.refresh();
    } catch (err) {
      toast.error(err?.message || "Failed to record utility reading.");
    } finally {
      setSavingReading(false);
    }
  };

  const handleConfirmDeleteReading = async () => {
    if (!deletingReading || isDeletingReading) return;
    const readingId = String(
      deletingReading?.id || deletingReading?._id || ""
    ).trim();
    if (!readingId) {
      toast.error("Reading ID is missing.");
      return;
    }

    setIsDeletingReading(true);
    try {
      const res = await deleteUnitUtilityReading(
        unitId,
        readingId,
        revalidateTarget
      );
      if (!res?.success) {
        toast.error(res?.message || "Failed to delete utility reading.");
        return;
      }

      toast.success("Utility reading deleted.");
      setDeletingReading(null);
      await loadReadings(dateFrom, dateTo);
      router.refresh();
    } catch (err) {
      toast.error(err?.message || "Failed to delete utility reading.");
    } finally {
      setIsDeletingReading(false);
    }
  };

  return (
    <>
      {canManage && (
        <button
          type="button"
          onClick={() => setInventoryOpen(true)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-[12.5px] font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20"
        >
          <PackagePlus className="h-3.5 w-3.5" aria-hidden="true" />
          Add inventory
        </button>
      )}

      <button
        type="button"
        onClick={handleOpenReadings}
        className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-[12.5px] font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20"
      >
        <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
        Utility readings
      </button>

      {/* Add Inventory Modal */}
      <Modal.Window
        open={inventoryOpen}
        onClose={() => !savingInventory && setInventoryOpen(false)}
        hideCloseButton
        closeOnOverlayClick={!savingInventory}
        closeOnEscape={!savingInventory}
        className="max-w-lg"
        ariaLabel="Add inventory item"
      >
        <div className="flex flex-col bg-card text-ink">
          <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
            <div>
              <h2 className="text-lg font-bold text-ink">Add inventory item</h2>
              <p className="mt-0.5 text-xs text-mute">
                Record a new asset or fixture for {unitLabel}.
              </p>
            </div>
            <button
              type="button"
              disabled={savingInventory}
              onClick={() => setInventoryOpen(false)}
              aria-label="Close add inventory modal"
              className="cursor-pointer rounded-lg border border-line p-2 text-mute transition-colors hover:bg-soft hover:text-ink disabled:opacity-50"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          <form onSubmit={handleInventorySubmit} className="space-y-4 px-6 py-5">
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
              Name *
              <input
                type="text"
                required
                value={inventoryForm.name}
                onChange={(e) =>
                  setInventoryForm((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="Sofa set"
                className="rounded-lg border border-line bg-canvas px-3 py-2 text-sm font-normal text-ink outline-none focus:border-primary"
              />
            </label>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
                Quantity
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={inventoryForm.quantity}
                  onChange={(e) =>
                    setInventoryForm((prev) => ({
                      ...prev,
                      quantity: e.target.value,
                    }))
                  }
                  className="rounded-lg border border-line bg-canvas px-3 py-2 text-sm font-normal text-ink outline-none focus:border-primary"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
                Condition
                <select
                  value={inventoryForm.condition}
                  onChange={(e) =>
                    setInventoryForm((prev) => ({
                      ...prev,
                      condition: e.target.value,
                    }))
                  }
                  className="rounded-lg border border-line bg-canvas px-3 py-2 text-sm font-normal text-ink outline-none focus:border-primary"
                >
                  {INVENTORY_CONDITIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
              Value (optional)
              <input
                type="number"
                min="0"
                step="0.01"
                value={inventoryForm.value}
                onChange={(e) =>
                  setInventoryForm((prev) => ({ ...prev, value: e.target.value }))
                }
                placeholder="Purchase / replacement value"
                className="rounded-lg border border-line bg-canvas px-3 py-2 text-sm font-normal text-ink outline-none focus:border-primary"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
              Notes (optional)
              <textarea
                rows={3}
                value={inventoryForm.notes}
                onChange={(e) =>
                  setInventoryForm((prev) => ({ ...prev, notes: e.target.value }))
                }
                placeholder="Color, serial number, or current condition notes..."
                className="rounded-lg border border-line bg-canvas px-3 py-2 text-sm font-normal text-ink outline-none focus:border-primary"
              />
            </label>

            <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
              <button
                type="button"
                disabled={savingInventory}
                onClick={() => setInventoryOpen(false)}
                className="cursor-pointer rounded-xl border border-line px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-soft disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingInventory}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savingInventory && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>{savingInventory ? "Saving..." : "Add item"}</span>
              </button>
            </div>
          </form>
        </div>
      </Modal.Window>

      {/* Utility Meter Readings Modal */}
      <Modal.Window
        open={readingsOpen}
        onClose={() => !savingReading && setReadingsOpen(false)}
        hideCloseButton
        closeOnOverlayClick={!savingReading}
        closeOnEscape={!savingReading}
        className="max-w-3xl"
        ariaLabel="Utility meter readings"
      >
        <div className="flex max-h-[88vh] flex-col bg-card text-ink">
          <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
            <div>
              <h2 className="text-lg font-bold text-ink">
                Utility meter readings
              </h2>
              <p className="mt-0.5 text-xs text-mute">
                Track and record meter readings for {unitLabel}.
              </p>
            </div>
            <button
              type="button"
              disabled={savingReading}
              onClick={() => setReadingsOpen(false)}
              aria-label="Close utility readings modal"
              className="cursor-pointer rounded-lg border border-line p-2 text-mute transition-colors hover:bg-soft hover:text-ink disabled:opacity-50"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            {/* Filters & Record toggle */}
            <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-line bg-canvas/60 p-4">
              <div className="flex flex-wrap items-end gap-3">
                <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wide text-mute">
                  From
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="rounded-lg border border-line bg-card px-2.5 py-1.5 text-xs font-normal text-ink outline-none focus:border-primary"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wide text-mute">
                  To
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="rounded-lg border border-line bg-card px-2.5 py-1.5 text-xs font-normal text-ink outline-none focus:border-primary"
                  />
                </label>
                <button
                  type="button"
                  disabled={loadingReadings}
                  onClick={() => void loadReadings(dateFrom, dateTo)}
                  className="cursor-pointer rounded-lg border border-primary bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/20 disabled:opacity-60"
                >
                  Filter
                </button>
                {(dateFrom || dateTo) && (
                  <button
                    type="button"
                    disabled={loadingReadings}
                    onClick={handleResetFilters}
                    className="cursor-pointer rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-mute transition-colors hover:bg-soft hover:text-ink"
                  >
                    Reset
                  </button>
                )}
              </div>

              {canManage && (
                <button
                  type="button"
                  onClick={() => setShowReadingForm((prev) => !prev)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  {showReadingForm ? "Hide form" : "Record reading"}
                </button>
              )}
            </div>

            {/* Record utility reading form */}
            {canManage && showReadingForm && (
              <form
                onSubmit={handleReadingSubmit}
                className="space-y-4 rounded-xl border border-primary/25 bg-primary/5 p-4"
              >
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                  New meter reading
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                    Utility type *
                    <select
                      value={readingForm.utilityType}
                      onChange={(e) =>
                        setReadingForm((prev) => ({
                          ...prev,
                          utilityType: e.target.value,
                        }))
                      }
                      className="rounded-lg border border-line bg-card px-3 py-2 text-sm font-normal text-ink outline-none focus:border-primary"
                    >
                      {UTILITY_TYPES.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                    Reading *
                    <input
                      type="number"
                      step="any"
                      required
                      value={readingForm.reading}
                      onChange={(e) =>
                        setReadingForm((prev) => ({
                          ...prev,
                          reading: e.target.value,
                        }))
                      }
                      placeholder="1450.5"
                      className="rounded-lg border border-line bg-card px-3 py-2 text-sm font-normal text-ink outline-none focus:border-primary"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                    Read at *
                    <input
                      type="date"
                      required
                      value={readingForm.readAt}
                      onChange={(e) =>
                        setReadingForm((prev) => ({
                          ...prev,
                          readAt: e.target.value,
                        }))
                      }
                      className="rounded-lg border border-line bg-card px-3 py-2 text-sm font-normal text-ink outline-none focus:border-primary"
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                  Notes (optional)
                  <textarea
                    rows={2}
                    value={readingForm.notes}
                    onChange={(e) =>
                      setReadingForm((prev) => ({
                        ...prev,
                        notes: e.target.value,
                      }))
                    }
                    placeholder="Optional meter inspection note..."
                    className="rounded-lg border border-line bg-card px-3 py-2 text-sm font-normal text-ink outline-none focus:border-primary"
                  />
                </label>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={savingReading}
                    onClick={() => {
                      setReadingForm(createEmptyReadingForm());
                      setShowReadingForm(false);
                    }}
                    className="cursor-pointer rounded-lg border border-line bg-card px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-soft"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingReading}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {savingReading && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    )}
                    <span>{savingReading ? "Saving..." : "Save reading"}</span>
                  </button>
                </div>
              </form>
            )}

            {/* Readings list */}
            {loadingReadings ? (
              <div className="flex items-center justify-center gap-2 py-10 text-sm text-mute">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Loading utility readings...
              </div>
            ) : readings.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line py-10 text-center text-sm text-mute">
                No utility readings recorded for this range.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-line">
                <table className="w-full text-left text-sm">
                  <thead className="bg-soft/60 text-xs uppercase tracking-wider text-mute">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Utility Type</th>
                      <th className="px-4 py-3 text-right font-semibold">Reading</th>
                      <th className="px-4 py-3 font-semibold">Read At</th>
                      <th className="px-4 py-3 font-semibold">Notes</th>
                      {canManage && (
                        <th className="px-4 py-3 text-right font-semibold">
                          Actions
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {readings.map((item, idx) => {
                      const typeKey = String(item?.utilityType || "OTHER")
                        .trim()
                        .toUpperCase();
                      const readingId = String(
                        item?.id || item?._id || ""
                      ).trim();
                      return (
                        <tr key={readingId || idx} className="hover:bg-soft/40">
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                UTILITY_BADGES[typeKey] || UTILITY_BADGES.OTHER
                              }`}
                            >
                              {typeKey.replace(/_/g, " ")}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-ink tabular-nums">
                            {item?.reading ?? "—"}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-mute whitespace-nowrap">
                            {formatReadingDate(item?.readAt || item?.createdAt)}
                          </td>
                          <td className="px-4 py-3 text-xs text-mute max-w-[240px]">
                            <span className="block truncate" title={item?.notes || undefined}>
                              {item?.notes || "—"}
                            </span>
                          </td>
                          {canManage && (
                            <td className="px-4 py-3 text-right">
                              {readingId ? (
                                <button
                                  type="button"
                                  disabled={isDeletingReading}
                                  onClick={() => setDeletingReading(item)}
                                  aria-label={`Delete ${typeKey.replace(/_/g, " ")} reading`}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/10"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  Delete
                                </button>
                              ) : null}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <footer className="flex justify-end border-t border-line px-6 py-4">
            <button
              type="button"
              disabled={savingReading || isDeletingReading}
              onClick={() => setReadingsOpen(false)}
              className="cursor-pointer rounded-xl border border-line px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-soft disabled:opacity-50"
            >
              Close
            </button>
          </footer>
        </div>
      </Modal.Window>

      {/* Delete Utility Reading Confirmation Modal */}
      <Modal.Window
        open={Boolean(deletingReading)}
        onClose={() => !isDeletingReading && setDeletingReading(null)}
        hideCloseButton
        closeOnOverlayClick={!isDeletingReading}
        closeOnEscape={!isDeletingReading}
        className="max-w-md"
        ariaLabel="Confirm delete utility reading"
      >
        {deletingReading && (
          <ConfirmDeleteModal
            heading="Delete utility reading?"
            description={`Are you sure you want to delete this ${String(
              deletingReading.utilityType || "utility"
            )
              .replace(/_/g, " ")
              .toLowerCase()} reading (${deletingReading.reading ?? "—"})?`}
            confirmLabel="Delete reading"
            cancelLabel="Keep reading"
            icon={Trash2}
            variant="danger"
            onConfirm={() => void handleConfirmDeleteReading()}
            onClose={() => setDeletingReading(null)}
            isPending={isDeletingReading}
          />
        )}
      </Modal.Window>
    </>
  );
}

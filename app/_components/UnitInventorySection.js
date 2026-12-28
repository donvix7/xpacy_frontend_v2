"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Clock,
  Eye,
  Hash,
  Loader2,
  Package,
  Pencil,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import ConfirmDeleteModal from "./ConfirmDeleteModal";
import DashboardGridItem from "./DashboardGridItems";
import DataTable from "./DataTable";
import EmptyState from "./EmptyState";
import Modal from "./Modal";
import TableItemOptionsMenu from "./TableItemOptionsMenu";
import {
  deleteUnitInventoryItem,
  updateUnitInventoryItem,
} from "@/app/_lib/action";
import { formatCurrency } from "@/app/_lib/utils";

const INVENTORY_CONDITIONS = [
  { value: "GOOD", label: "Good" },
  { value: "FAIR", label: "Fair" },
  { value: "POOR", label: "Poor" },
  { value: "NEEDS_REPAIR", label: "Needs repair" },
];

const CONDITION_BADGES = {
  GOOD: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  FAIR: "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
  POOR: "bg-orange-100 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300",
  NEEDS_REPAIR: "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
};

function formatCondition(condition) {
  const key = String(condition || "FAIR").trim().toUpperCase();
  return key.replace(/_/g, " ");
}

function getConditionBadge(condition) {
  const key = String(condition || "FAIR").trim().toUpperCase();
  return CONDITION_BADGES[key] || "bg-soft text-mute";
}

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-NG", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
}

function getItemId(item) {
  return String(item?.id || item?._id || "").trim();
}

export default function UnitInventorySection({
  items = [],
  unitId = "",
  unitLabel = "Unit",
  revalidateTarget = "",
  canManage = true,
}) {
  const router = useRouter();
  const [selectedItem, setSelectedItem] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [editForm, setEditForm] = useState({
    name: "",
    quantity: "1",
    condition: "FAIR",
    value: "",
    notes: "",
  });
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [deletingItem, setDeletingItem] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const list = Array.isArray(items) ? items : [];

  const openEditModal = (item) => {
    setEditingItem(item);
    setEditForm({
      name: String(item?.name || ""),
      quantity: String(item?.quantity ?? 1),
      condition: String(item?.condition || "FAIR").trim().toUpperCase(),
      value:
        item?.value !== undefined && item?.value !== null && item?.value !== ""
          ? String(item.value)
          : "",
      notes: String(item?.notes || ""),
    });
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editingItem || isSavingEdit) return;

    const itemId = getItemId(editingItem);
    const name = editForm.name.trim();
    if (!name) {
      toast.error("Item name is required.");
      return;
    }

    const quantity = Number(editForm.quantity);
    if (!Number.isFinite(quantity) || quantity < 1) {
      toast.error("Quantity must be at least 1.");
      return;
    }

    const hasValue = editForm.value !== "";
    const parsedValue = hasValue ? Number(editForm.value) : undefined;
    if (hasValue && (!Number.isFinite(parsedValue) || parsedValue < 0)) {
      toast.error("Value must be a non-negative number.");
      return;
    }

    setIsSavingEdit(true);
    try {
      const res = await updateUnitInventoryItem(
        unitId,
        itemId,
        {
          name,
          quantity,
          condition: editForm.condition || "FAIR",
          ...(hasValue ? { value: parsedValue } : {}),
          ...(editForm.notes.trim() ? { notes: editForm.notes.trim() } : {}),
        },
        revalidateTarget
      );

      if (!res?.success) {
        toast.error(res?.message || "Failed to update inventory item.");
        return;
      }

      toast.success("Inventory item updated.");
      setEditingItem(null);
      router.refresh();
    } catch (err) {
      toast.error(err?.message || "Failed to update inventory item.");
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem || isDeleting) return;
    const itemId = getItemId(deletingItem);
    setIsDeleting(true);
    try {
      const res = await deleteUnitInventoryItem(unitId, itemId, revalidateTarget);
      if (!res?.success) {
        toast.error(res?.message || "Failed to delete inventory item.");
        return;
      }

      toast.success("Inventory item deleted.");
      setDeletingItem(null);
      router.refresh();
    } catch (err) {
      toast.error(err?.message || "Failed to delete inventory item.");
    } finally {
      setIsDeleting(false);
    }
  };

  const columns = [
    {
      heading: "Item",
      render: (item) => (
        <span className="font-semibold text-ink">{item?.name || "—"}</span>
      ),
    },
    {
      heading: "Quantity",
      center: true,
      render: (item) => (
        <span className="font-mono font-semibold text-ink tabular-nums">
          {item?.quantity ?? 1}
        </span>
      ),
    },
    {
      heading: "Condition",
      center: true,
      render: (item) => (
        <div className="flex justify-center">
          <span
            className={`inline-flex w-max rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${getConditionBadge(
              item?.condition
            )}`}
          >
            {formatCondition(item?.condition)}
          </span>
        </div>
      ),
    },
    {
      heading: "Value",
      align: "right",
      render: (item) => (
        <span className="font-mono font-semibold text-ink tabular-nums">
          {item?.value != null && item?.value !== ""
            ? formatCurrency(item.value)
            : "—"}
        </span>
      ),
    },
    {
      heading: "Notes",
      className: "max-w-[200px]",
      render: (item) => (
        <span
          className="block truncate text-xs text-mute"
          title={item?.notes || undefined}
        >
          {item?.notes || "—"}
        </span>
      ),
    },
    {
      heading: "Options",
      center: true,
      render: (item, index) => {
        const hasId = Boolean(getItemId(item));
        const actions = [
          {
            label: "View inventory",
            onClick: () => setSelectedItem(item),
            icon: <Eye className="h-4 w-4 text-primary" aria-hidden="true" />,
          },
          ...(canManage && hasId
            ? [
                {
                  label: "Edit inventory",
                  onClick: () => openEditModal(item),
                  icon: (
                    <Pencil className="h-4 w-4 text-primary" aria-hidden="true" />
                  ),
                },
                {
                  label: "Delete inventory",
                  onClick: () => setDeletingItem(item),
                  icon: (
                    <Trash2 className="h-4 w-4 text-red-500" aria-hidden="true" />
                  ),
                },
              ]
            : []),
        ];

        return (
          <div className="flex justify-center">
            <TableItemOptionsMenu
              menuId={`inventory-menu-${getItemId(item) || index}`}
              actions={actions}
            />
          </div>
        );
      },
    },
  ];

  return (
    <>
      <DashboardGridItem title={`Inventory (${list.length})`}>
        {list.length === 0 ? (
          <EmptyState message="No inventory items recorded for this unit yet." />
        ) : (
          <DataTable
            data={list}
            columns={columns}
            showPagination={list.length > 10}
            className="p-0! border-none shadow-none"
            rowKey={(item, index) => getItemId(item) || index}
          />
        )}
      </DashboardGridItem>

      {/* View Inventory Details Modal */}
      <Modal.Window
        open={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        hideCloseButton
        className="max-w-lg"
        ariaLabel="Inventory item details"
      >
        {selectedItem && (
          <div className="flex flex-col bg-card text-ink">
            <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
              <div className="min-w-0">
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${getConditionBadge(
                    selectedItem.condition
                  )}`}
                >
                  {formatCondition(selectedItem.condition)}
                </span>
                <h2 className="mt-2 truncate text-lg font-bold text-ink">
                  {selectedItem.name || "Inventory Item"}
                </h2>
                <p className="mt-0.5 text-xs text-mute">{unitLabel}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                aria-label="Close inventory details"
                className="shrink-0 cursor-pointer rounded-lg border border-line p-2 text-mute transition-colors hover:bg-soft hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </header>

            <div className="space-y-4 px-6 py-5">
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-line bg-canvas/70 p-3.5">
                  <dt className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-mute">
                    <Hash className="h-3.5 w-3.5" aria-hidden="true" />
                    Quantity
                  </dt>
                  <dd className="mt-1 font-mono text-base font-bold text-ink tabular-nums">
                    {selectedItem.quantity ?? 1}
                  </dd>
                </div>

                <div className="rounded-xl border border-line bg-canvas/70 p-3.5">
                  <dt className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-mute">
                    <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                    Value
                  </dt>
                  <dd className="mt-1 font-mono text-base font-bold text-ink tabular-nums">
                    {selectedItem.value != null && selectedItem.value !== ""
                      ? formatCurrency(selectedItem.value)
                      : "—"}
                  </dd>
                </div>
              </dl>

              <div className="rounded-xl border border-line bg-canvas/70 p-4">
                <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-mute">
                  <Package className="h-3.5 w-3.5" aria-hidden="true" />
                  Notes
                </p>
                <p className="mt-1.5 whitespace-pre-line text-sm text-ink">
                  {selectedItem.notes || "No notes recorded."}
                </p>
              </div>

              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                <div className="flex items-center gap-2 text-mute">
                  <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Created: {formatDateTime(selectedItem.createdAt)}</span>
                </div>
                <div className="flex items-center gap-2 text-mute">
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Updated: {formatDateTime(selectedItem.updatedAt)}</span>
                </div>
              </dl>
            </div>

            <footer className="flex justify-end border-t border-line px-6 py-4">
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="cursor-pointer rounded-xl border border-line px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-soft"
              >
                Close
              </button>
            </footer>
          </div>
        )}
      </Modal.Window>

      {/* Edit Inventory Modal */}
      <Modal.Window
        open={Boolean(editingItem)}
        onClose={() => !isSavingEdit && setEditingItem(null)}
        hideCloseButton
        closeOnOverlayClick={!isSavingEdit}
        closeOnEscape={!isSavingEdit}
        className="max-w-lg"
        ariaLabel="Edit inventory item"
      >
        {editingItem && (
          <div className="flex flex-col bg-card text-ink">
            <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
              <div>
                <h2 className="text-lg font-bold text-ink">Edit inventory item</h2>
                <p className="mt-0.5 text-xs text-mute">
                  Update details for {editingItem.name || "this item"} in {unitLabel}.
                </p>
              </div>
              <button
                type="button"
                disabled={isSavingEdit}
                onClick={() => setEditingItem(null)}
                aria-label="Close edit inventory modal"
                className="cursor-pointer rounded-lg border border-line p-2 text-mute transition-colors hover:bg-soft hover:text-ink disabled:opacity-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </header>

            <form onSubmit={handleEditSubmit} className="space-y-4 px-6 py-5">
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
                Name *
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, name: e.target.value }))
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
                    value={editForm.quantity}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, quantity: e.target.value }))
                    }
                    className="rounded-lg border border-line bg-canvas px-3 py-2 text-sm font-normal text-ink outline-none focus:border-primary"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
                  Condition
                  <select
                    value={editForm.condition}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, condition: e.target.value }))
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
                  value={editForm.value}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, value: e.target.value }))
                  }
                  placeholder="Purchase / replacement value"
                  className="rounded-lg border border-line bg-canvas px-3 py-2 text-sm font-normal text-ink outline-none focus:border-primary"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
                Notes (optional)
                <textarea
                  rows={3}
                  value={editForm.notes}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, notes: e.target.value }))
                  }
                  placeholder="Color, serial number, or current condition notes..."
                  className="rounded-lg border border-line bg-canvas px-3 py-2 text-sm font-normal text-ink outline-none focus:border-primary"
                />
              </label>

              <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
                <button
                  type="button"
                  disabled={isSavingEdit}
                  onClick={() => setEditingItem(null)}
                  className="cursor-pointer rounded-xl border border-line px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-soft disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSavingEdit && (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  )}
                  <span>{isSavingEdit ? "Saving..." : "Save changes"}</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </Modal.Window>

      {/* Delete Inventory Confirmation Modal */}
      <Modal.Window
        open={Boolean(deletingItem)}
        onClose={() => !isDeleting && setDeletingItem(null)}
        hideCloseButton
        closeOnOverlayClick={!isDeleting}
        closeOnEscape={!isDeleting}
        className="max-w-md"
        ariaLabel="Confirm delete inventory item"
      >
        {deletingItem && (
          <ConfirmDeleteModal
            heading="Delete inventory item?"
            description={`Are you sure you want to delete "${deletingItem.name || "this item"}" from ${unitLabel}?`}
            confirmLabel="Delete item"
            cancelLabel="Keep item"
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

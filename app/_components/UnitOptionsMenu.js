"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Eye, Pencil, Plus, Trash2 } from "lucide-react";
import OptionsMenu from "./OptionsMenu";
import Modal from "./Modal";
import ConfirmDeleteModal from "./ConfirmDeleteModal";
import { deleteUnit } from "@/app/_lib/action";

export default function UnitOptionsMenu({
  propertyId,
  buildingId = "",
  unitId,
  unitLabel = "this unit",
  baseHref,
  returnTo: returnToProp = "",
}) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  if (!propertyId || !unitId) return null;

  const detailsHref = `${baseHref}/units/${encodeURIComponent(unitId)}`;
  const returnTo =
    returnToProp ||
    (buildingId
      ? `${baseHref}/buildings/${encodeURIComponent(buildingId)}`
      : detailsHref);
  const params = new URLSearchParams({ propertyId, unitId, returnTo });
  if (buildingId) params.set("buildingId", buildingId);

  const actions = [
    { label: "View unit", href: detailsHref, icon: Eye },
    { label: "Edit unit", href: `/admin/add-new-unit?${params}`, icon: Pencil },
    {
      label: "Create listing",
      href: `/admin/add-new-listing?${params}`,
      icon: Plus,
    },
  ];

  const handleConfirmDelete = () => {
    if (isDeleting) return;
    setIsDeleting(true);
    toast.promise(deleteUnit(unitId, propertyId), {
      loading: "Deleting unit...",
      success: (res) => {
        setIsDeleting(false);
        if (!res?.success) {
          throw new Error(res?.message || "Failed to delete unit.");
        }
        setConfirmOpen(false);
        router.refresh();
        return res?.message || "Unit deleted successfully!";
      },
      error: (err) => {
        setIsDeleting(false);
        return err?.message || "Failed to delete unit.";
      },
    });
  };

  return (
    <>
      <OptionsMenu id={`unit-menu-${unitId}`}>
        {actions.map(({ label, href, icon: Icon }) => (
          <Link
            key={label}
            href={href}
            data-close-menu="true"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium text-ink transition-colors hover:bg-soft"
          >
            <Icon className="h-4 w-4 text-mute" aria-hidden="true" />
            <span>{label}</span>
          </Link>
        ))}
        <button
          type="button"
          data-close-menu="true"
          onClick={() => setConfirmOpen(true)}
          className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          <span>Delete unit</span>
        </button>
      </OptionsMenu>

      <Modal.Window
        open={confirmOpen}
        onClose={() => !isDeleting && setConfirmOpen(false)}
        hideCloseButton
        closeOnOverlayClick={!isDeleting}
        closeOnEscape={!isDeleting}
        className="max-w-md"
        ariaLabel="Confirm delete unit"
      >
        <ConfirmDeleteModal
          heading="Delete unit?"
          description={`Are you sure you want to delete ${unitLabel}? This action cannot be undone.`}
          confirmLabel="Delete unit"
          cancelLabel="Cancel"
          icon={Trash2}
          variant="danger"
          onConfirm={handleConfirmDelete}
          onClose={() => setConfirmOpen(false)}
          isPending={isDeleting}
        />
      </Modal.Window>
    </>
  );
}

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, LogIn, LogOut, X } from "lucide-react";
import toast from "react-hot-toast";
import { changeBookingStatus } from "@/app/_lib/booking-actions";
import Modal from "./Modal";
import ConfirmDeleteModal from "./ConfirmDeleteModal";

export default function BookingHeroActions({ id, status }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState("");
  const state = String(status || "").toUpperCase().replace(/[- ]/g, "_");
  const actions = [
    { action: "confirm", label: "Confirm booking", icon: Check, states: ["PENDING"] },
    { action: "cancel", label: "Cancel booking", icon: X, states: ["PENDING", "CONFIRMED"] },
    { action: "check-in", label: "Check in", icon: LogIn, states: ["CONFIRMED"] },
    { action: "check-out", label: "Check out", icon: LogOut, states: ["CHECKED_IN"] },
  ];
  const selectedAction = actions.find((item) => item.action === selected);
  const submit = () => {
    if (!selectedAction || pending) return;
    startTransition(async () => {
      try {
        const result = await changeBookingStatus(id, selectedAction.action);
        if (!result.success) toast.error(result.message);
        else {
          toast.success(result.message);
          setSelected("");
          router.refresh();
        }
      } catch {
        toast.error("The booking could not be updated.");
      }
    });
  };
  return (
    <div className="flex flex-wrap justify-end gap-2">
      {actions.map(({ action, label, icon: Icon, states }) => (
        <button key={action} type="button" disabled={pending || !states.includes(state)}
          onClick={() => setSelected(action)}
          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${action === "cancel" ? "border-red-300/40 bg-red-500/20 text-red-100 hover:bg-red-500/30" : "border-white/25 bg-white/10 text-white hover:bg-white/20"}`}>
          <Icon className="h-4 w-4" aria-hidden="true" />
          {pending && selected === action ? "Updating…" : label}
        </button>
      ))}
      <Modal.Window
        open={Boolean(selectedAction)}
        onClose={() => !pending && setSelected("")}
        hideCloseButton
        closeOnOverlayClick={!pending}
        closeOnEscape={!pending}
        className="max-w-md"
        ariaLabel={selectedAction?.label || "Confirm booking action"}
      >
        {selectedAction && (
          <ConfirmDeleteModal
            heading={selectedAction.label}
            description={`Are you sure you want to ${selectedAction.label.toLowerCase()}?`}
            confirmLabel={selectedAction.label}
            cancelLabel="Back"
            variant={selectedAction.action === "cancel" ? "danger" : "success"}
            icon={selectedAction.icon}
            onConfirm={submit}
            onClose={() => setSelected("")}
            isPending={pending}
          />
        )}
      </Modal.Window>
    </div>
  );
}

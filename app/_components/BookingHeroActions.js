"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, CreditCard, Loader2, LogIn, LogOut, Receipt, X } from "lucide-react";
import toast from "react-hot-toast";
import { changeBookingStatus } from "@/app/_lib/booking-actions";
import { initializeBookingPayment } from "@/app/_lib/action";
import Modal from "./Modal";
import ConfirmDeleteModal from "./ConfirmDeleteModal";

export default function BookingHeroActions({
  id,
  status,
  role = "admin",
  invoiceId = "",
  amount = 0,
  currency = "NGN",
  paymentStatus = "UNPAID",
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState("");
  const [isPaying, setIsPaying] = useState(false);
  const state = String(status || "").toUpperCase().replace(/[- ]/g, "_");
  const normalizedPaymentStatus = String(paymentStatus || "")
    .trim()
    .toUpperCase()
    .replace(/[- ]/g, "_");
  const cleanInvoiceId = String(invoiceId || "").trim();
  const payableAmount = Number(amount);
  const isPaid = [
    "PAID",
    "COMPLETED",
    "SUCCESS",
    "SUCCESSFUL",
    "SUCCEEDED",
  ].includes(normalizedPaymentStatus);
  const isClosedBooking = [
    "CANCELLED",
    "CANCELED",
    "REJECTED",
    "DECLINED",
  ].includes(state);
  const showCompletePayment =
    role === "user" &&
    !isPaid &&
    !isClosedBooking &&
    Number.isFinite(payableAmount) &&
    payableAmount > 0;
  const encodedId = id ? encodeURIComponent(String(id)) : "";
  const issueInvoiceHref = encodedId
    ? `/admin/issue-invoice/${encodedId}?type=booking&returnTo=${encodeURIComponent(`/dashboard/${role}/bookings/${encodedId}`)}`
    : "";
  const actions = [
    { action: "confirm", label: "Confirm booking", icon: Check, states: ["PENDING"] },
    { action: "cancel", label: "Cancel booking", icon: X, states: ["PENDING"] },
    { action: "check-in", label: "Check in", icon: LogIn, states: ["CONFIRMED"] },
    { action: "check-out", label: "Check out", icon: LogOut, states: ["CHECKED_IN"] },
  ];
  const visibleActions =
    role === "user" ? actions.filter((item) => item.action === "cancel") : actions;
  const selectedAction = actions.find((item) => item.action === selected);
  const handleCompletePayment = async () => {
    if (!cleanInvoiceId || isPaying || pending) return;
    setIsPaying(true);
    try {
      const res = await initializeBookingPayment({
        invoiceId: cleanInvoiceId,
        amount: payableAmount,
        currency,
        method: "CARD",
      });

      if (res?.success && res?.checkoutUrl) {
        toast.success("Redirecting to Nomba checkout...");
        window.location.assign(res.checkoutUrl);
        return;
      }

      toast.error(res?.message || "Could not start Nomba checkout.");
    } catch (error) {
      toast.error(error?.message || "Could not start Nomba checkout.");
    } finally {
      setIsPaying(false);
    }
  };
  const submit = () => {
    if (!selectedAction || pending || !selectedAction.states.includes(state)) return;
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
      {role === "facility-manager" && issueInvoiceHref && (
        <Link
          href={issueInvoiceHref}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/80 bg-white/95 px-3 py-2 text-xs font-semibold text-side transition-colors hover:bg-white"
        >
          <Receipt className="h-4 w-4" aria-hidden="true" />
          Issue invoice
        </Link>
      )}
      {showCompletePayment && (
        <button
          type="button"
          disabled={isPaying || pending || !cleanInvoiceId}
          title={!cleanInvoiceId ? "Awaiting invoice before payment" : undefined}
          onClick={() => void handleCompletePayment()}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/80 bg-white/95 px-3 py-2 text-xs font-semibold text-side transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-55"
        >
          {isPaying ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <CreditCard className="h-4 w-4" aria-hidden="true" />
          )}
          {isPaying ? "Starting…" : "Complete payment"}
        </button>
      )}
      {visibleActions.map(({ action, label, icon: Icon, states }) => (
        <button key={action} type="button" disabled={isPaying || pending || !states.includes(state)}
          onClick={() => setSelected(action)}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${action === "cancel" ? "border-red-300/40 bg-red-500/20 text-red-100 hover:bg-red-500/30" : "border-white/25 bg-white/10 text-white hover:bg-white/20"}`}>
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
            heading={
              selectedAction.action === "cancel"
                ? "Cancel this booking?"
                : selectedAction.label
            }
            description={
              selectedAction.action === "cancel"
                ? "Are you sure you want to cancel this booking?"
                : `Are you sure you want to ${selectedAction.label.toLowerCase()}?`
            }
            confirmLabel={selectedAction.label}
            cancelLabel={selectedAction.action === "cancel" ? "Keep booking" : "Back"}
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

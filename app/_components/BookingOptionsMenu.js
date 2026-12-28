"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { usePathname } from "next/navigation";
import { CreditCard, Eye, X } from "lucide-react";
import { CiEdit } from "react-icons/ci";
import { MdOutlineReceipt } from "react-icons/md";
import TableItemOptionsMenu from "./TableItemOptionsMenu";
import ConfirmDeleteModal from "./ConfirmDeleteModal";
import toast from "react-hot-toast";
import { changeBookingStatus } from "@/app/_lib/booking-actions";

const CancelBookingModal = ({ bookingId, onClose }) => {
    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    const handleCancel = () => {
        startTransition(async () => {
            try {
                const res = await changeBookingStatus(bookingId, "cancel");
                if (res?.success) {
                    toast.success("Booking cancelled successfully");
                    router.refresh();
                    onClose?.();
                } else {
                    toast.error(res?.message || "Failed to cancel booking");
                }
            } catch (err) {
                toast.error(err.message || "An error occurred");
            }
        });
    };

    return (
        <ConfirmDeleteModal
            heading="Cancel this booking?"
            description="Are you sure you want to cancel this booking?"
            confirmLabel="Cancel booking"
            cancelLabel="Keep booking"
            icon={X}
            variant="danger"
            onConfirm={handleCancel}
            onClose={onClose}
            isPending={isPending}
        />
    );
};

export default function BookingOptionsMenu({
    id,
    readOnly = false,
    allowCancel = false,
    bookingStatus = "",
    onPreview,
    showCompletePayment = false,
    canCompletePayment = false,
    onPayWithNomba,
    hideAdminLinks = false,
}) {
    const pathname = usePathname() || "";
    const role = pathname.startsWith("/dashboard/") ? pathname.split("/")[2] : "admin";
    const encodedId = id ? encodeURIComponent(String(id)) : "";
    const returnTo = pathname || `/dashboard/${role}/bookings`;
    const encodedReturnTo = encodeURIComponent(returnTo);
    const normalizedStatus = String(bookingStatus || "")
        .trim()
        .toUpperCase()
        .replace(/[- ]/g, "_");
    const isConfirmedOrActive = ["CONFIRMED", "CHECKED_IN"].includes(
        normalizedStatus
    );
    const isCancellable =
        Boolean(encodedId) &&
        !["CANCELLED", "CANCELED", "CHECKED_OUT", "COMPLETED", "REJECTED", "DECLINED"].includes(
            normalizedStatus
        );
    const isFacilityManager = role === "facility-manager";
    const showIssueInvoice =
        Boolean(encodedId) &&
        (isFacilityManager || (!hideAdminLinks && !readOnly));
    const showCancelAction =
        isCancellable && ((!hideAdminLinks && !readOnly) || allowCancel);
    const hasPayHandler = typeof onPayWithNomba === "function";
    const shouldRenderCompletePayment = showCompletePayment || hasPayHandler;
    const isCompletePaymentEnabled =
        hasPayHandler && (canCompletePayment || !showCompletePayment);
    const tableOptions = [
        ...(encodedId ? [{
            label: "View details",
            href: `/dashboard/${role}/bookings/${encodedId}`,
            icon: <Eye className="h-4 w-4 text-primary" aria-hidden="true" />,
        }] : []),
        ...(typeof onPreview === "function"
            ? [
                  {
                      label: "Preview booking",
                      onClick: onPreview,
                      icon: <Eye className="h-4 w-4 text-primary" aria-hidden="true" />,
                  },
              ]
            : []),
        ...(shouldRenderCompletePayment
            ? [
                  {
                      label: "Complete payment",
                      disabled: !isCompletePaymentEnabled,
                      title: !isCompletePaymentEnabled
                          ? "Awaiting invoice before payment"
                          : undefined,
                      onClick: isCompletePaymentEnabled ? onPayWithNomba : undefined,
                      icon: <CreditCard className="h-4 w-4 text-primary" aria-hidden="true" />,
                  },
              ]
            : []),
        ...(showIssueInvoice
            ? [
                  {
                      label: "Issue invoice",
                      href: `/admin/issue-invoice/${encodedId}?type=booking&returnTo=${encodedReturnTo}`,
                      icon: <MdOutlineReceipt className="h-4 w-4 text-primary" aria-hidden="true" />,
                  },
              ]
            : []),
        ...(hideAdminLinks
            ? []
            : [
                  ...(readOnly || !encodedId
                      ? []
                      : [
                            {
                                label: "Edit booking",
                                href: `/admin/edit-booking/${encodedId}?returnTo=${encodedReturnTo}`,
                                icon: <CiEdit className="text-gray-400" />,
                            },
                        ]),
              ]),
        ...(showCancelAction
            ? [
                  {
                      label: "Cancel booking",
                      disabled: isConfirmedOrActive,
                      title: isConfirmedOrActive
                          ? "Confirmed bookings cannot be cancelled"
                          : undefined,
                      icon: <X className="h-4 w-4 text-red-500" aria-hidden="true" />,
                      modal: <CancelBookingModal bookingId={id} />,
                  },
              ]
            : []),
    ];

    if (tableOptions.length === 0) return null;

    return (
        <TableItemOptionsMenu actions={tableOptions} menuId={`booking-menu-${id}`} />
    );
}

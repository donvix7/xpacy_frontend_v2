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
    onPreview,
    onPayWithNomba,
    hideAdminLinks = false,
}) {
    const pathname = usePathname() || "";
    const role = pathname.startsWith("/dashboard/") ? pathname.split("/")[2] : "admin";
    const encodedId = id ? encodeURIComponent(String(id)) : "";
    const returnTo = pathname || `/dashboard/${role}/bookings`;
    const encodedReturnTo = encodeURIComponent(returnTo);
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
        ...(typeof onPayWithNomba === "function"
            ? [
                  {
                      label: "Pay with Nomba",
                      onClick: onPayWithNomba,
                      icon: <CreditCard className="h-4 w-4 text-primary" aria-hidden="true" />,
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
                            {
                                label: "Issue invoice",
                                href: `/admin/issue-invoice/${encodedId}?type=booking&returnTo=${encodedReturnTo}`,
                                icon: <MdOutlineReceipt className="text-gray-400" />,
                            },
                            {
                                label: "Cancel booking",
                                icon: <X className="h-4 w-4 text-gray-400" />,
                                modal: <CancelBookingModal bookingId={id} />,
                            },
                        ]),
              ]),
    ];

    if (tableOptions.length === 0) return null;

    return (
        <TableItemOptionsMenu actions={tableOptions} menuId={`booking-menu-${id}`} />
    );
}

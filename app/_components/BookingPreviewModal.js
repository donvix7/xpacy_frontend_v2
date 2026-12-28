"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  ArrowUpRight,
  Calendar,
  CreditCard,
  Hash,
  Home,
  Loader2,
  Moon,
  Receipt,
  User,
  Users,
  X,
} from "lucide-react";
import { changeBookingStatus } from "@/app/_lib/booking-actions";
import { getBookingNames } from "@/app/_lib/booking-details";
import { formatCurrency } from "@/app/_lib/utils";
import ConfirmDeleteModal from "./ConfirmDeleteModal";
import Modal from "./Modal";
import StatusChips from "./StatusChips";

function pick(...values) {
  return values.find((v) => v !== undefined && v !== null && v !== "");
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      });
}

function nightsBetween(a, b) {
  if (!a || !b) return null;
  const start = new Date(a);
  const end = new Date(b);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  const diff = Math.round((end - start) / 86_400_000);
  return diff > 0 ? diff : null;
}

function Skeleton({ className = "" }) {
  return (
    <span
      className={`block animate-pulse rounded-md bg-line/60 ${className}`}
      aria-hidden="true"
    />
  );
}

function Stat({ icon: Icon, label, children }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-line bg-canvas/70 p-4">
      <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-mute">
        <Icon className="h-4 w-4" aria-hidden="true" />
        {label}
      </dt>
      <dd className="text-sm font-semibold text-ink">{children}</dd>
    </div>
  );
}

export default function BookingPreviewModal({
  booking,
  onClose,
  enableNombaPayment = false,
  allowCancel = false,
  onPayWithNomba,
  payingBookingId = "",
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [names, setNames] = useState(null);
  const [loadingNames, setLoadingNames] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [isCancelling, startCancelTransition] = useTransition();

  useEffect(() => {
    let active = true;
    setNames(null);
    if (!booking) return;
    setLoadingNames(true);
    getBookingNames(booking)
      .then((result) => {
        if (active) setNames(result);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingNames(false);
      });
    return () => {
      active = false;
    };
  }, [booking]);

  const scope = useMemo(() => pathname?.split("/")[2] || "user", [pathname]);

  if (!booking) return null;

  const id = pick(booking.id, booking._id);
  const propertyId = pick(
    booking.propertyId,
    booking.property_id,
    booking.property?.id,
    booking.property?._id
  );
  const unitId = pick(
    booking.unitId,
    booking.unit_id,
    booking.unit?.id,
    booking.unit?._id
  );
  const listingId = pick(
    booking.listingId,
    booking.listing_id,
    booking.listing?.id,
    booking.listing?._id
  );
  const guestId = pick(
    booking.guestId,
    booking.guest_id,
    booking.guest?.id,
    booking.guest?._id,
    booking.userId,
    booking.user?.id,
    booking.user?._id
  );
  const property = pick(
    names?.property,
    booking.property?.name,
    booking.property_name,
    booking.property_title
  ) ?? "Property";
  const unit = pick(
    names?.unit,
    booking.unit?.name,
    booking.unit_name,
    booking.unit?.unitNumber ? `Unit ${booking.unit.unitNumber}` : null
  );
  const listing = pick(
    names?.listing,
    booking.listing?.title,
    booking.listing?.name,
    booking.listing_name
  );
  const embeddedGuestName = [
    booking.guest?.firstName || booking.guest?.firstname || booking.user?.firstName || booking.user?.firstname,
    booking.guest?.lastName || booking.guest?.lastname || booking.user?.lastName || booking.user?.lastname,
  ]
    .filter(Boolean)
    .join(" ")
    .trim();
  const guestName = pick(
    names?.guest,
    embeddedGuestName,
    booking.guest?.name,
    booking.guest?.fullName,
    booking.user?.name,
    booking.user?.fullName,
    booking.guest?.email,
    booking.user?.email
  );
  const guestEmail = pick(
    names?.guestEmail,
    booking.guest?.email,
    booking.user?.email
  );
  const linkedEntities = [
    { label: "Property", id: propertyId, name: property, subtext: "" },
    { label: "Unit", id: unitId, name: unit, subtext: "" },
    { label: "Listing", id: listingId, name: listing, subtext: "" },
    {
      label: "Guest",
      id: guestId,
      name: guestName,
      subtext: guestEmail && guestEmail !== guestName ? guestEmail : "",
    },
  ].filter((entry) => entry.id || entry.name);
  const currency = pick(booking.currency) ?? "NGN";
  const total = pick(
    booking.total,
    booking.total_amount,
    booking.amount,
    booking.subtotal
  );
  const checkIn = pick(booking.checkIn, booking.check_in, booking.start_date);
  const checkOut = pick(booking.checkOut, booking.check_out, booking.end_date);
  const guests = pick(booking.numberOfGuests, booking.guests);
  const nights = nightsBetween(checkIn, checkOut);
  const status = pick(booking.status) ?? "PENDING";
  const paymentStatus =
    pick(booking.paymentStatus, booking.payment_status) ?? "UNPAID";

  const detailsHref = id
    ? `/dashboard/${scope}/bookings/${encodeURIComponent(id)}`
    : null;
  const issueInvoiceHref =
    scope === "facility-manager" && id
      ? `/admin/issue-invoice/${encodeURIComponent(String(id))}?type=booking&returnTo=${encodeURIComponent(pathname || "/dashboard/facility-manager/bookings")}`
      : null;
  const invoiceId = String(
    booking.resolvedInvoiceId ||
      booking.invoiceId ||
      booking.invoice?.id ||
      booking.invoice?._id ||
      ""
  ).trim();
  const canPay =
    enableNombaPayment &&
    !["CANCELLED", "CANCELED", "REJECTED", "DECLINED"].includes(
      String(status).toUpperCase()
    ) &&
    !["PAID", "COMPLETED", "SUCCESS", "SUCCESSFUL", "SUCCEEDED"].includes(
      String(paymentStatus).toUpperCase()
    ) &&
    Number(total) > 0;
  const normalizedStatus = String(status || "")
    .trim()
    .toUpperCase()
    .replace(/[- ]/g, "_");
  const isConfirmedOrActive = ["CONFIRMED", "CHECKED_IN"].includes(
    normalizedStatus
  );
  const canCancel =
    allowCancel &&
    Boolean(id) &&
    ![
      "CANCELLED",
      "CANCELED",
      "CHECKED_OUT",
      "COMPLETED",
      "REJECTED",
      "DECLINED",
    ].includes(normalizedStatus);
  const isPayingThis = Boolean(id) && payingBookingId === String(id);

  const handleConfirmCancel = () => {
    if (isConfirmedOrActive) return;
    startCancelTransition(async () => {
      try {
        const res = await changeBookingStatus(String(id), "cancel");
        if (res?.success) {
          toast.success("Booking cancelled successfully");
          setConfirmCancelOpen(false);
          router.refresh();
          onClose?.();
        } else {
          toast.error(res?.message || "Failed to cancel booking");
        }
      } catch (err) {
        toast.error(err?.message || "An error occurred");
      }
    });
  };

  return (
    <Modal.Window
      open
      onClose={onClose}
      hideCloseButton
      className="max-w-2xl"
      ariaLabel="Booking preview"
    >
      <div className="flex max-h-[88vh] flex-col bg-card text-ink">
        {/* Header */}
        <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <StatusChips status={status} />
              <StatusChips status={paymentStatus} />
            </div>
            <h2 className="mt-3 truncate text-lg font-bold leading-tight">
              {property}
            </h2>
           
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking preview"
            className="shrink-0 rounded-lg border border-line p-2 text-mute transition hover:bg-canvas hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Stat icon={Users} label="Guests">
              {guests ?? "—"}
            </Stat>

            <Stat icon={Moon} label="Nights">
              {nights ?? "—"}
            </Stat>

            <div className="sm:col-span-2 rounded-xl border border-line bg-canvas/70 p-4">
              <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-mute">
                <Calendar className="h-4 w-4" aria-hidden="true" />
                Stay dates
              </dt>
              <dd className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs text-mute">Check-in</p>
                  <p className="font-semibold">{formatDate(checkIn)}</p>
                </div>
                <div>
                  <p className="text-xs text-mute">Check-out</p>
                  <p className="font-semibold">{formatDate(checkOut)}</p>
                </div>
              </dd>
            </div>

            <div className="sm:col-span-2 rounded-xl border border-line bg-canvas/70 p-4">
              <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-mute">
                <Hash className="h-4 w-4" aria-hidden="true" />
                Linked records (ID &amp; name)
              </dt>
              <dd className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {linkedEntities.map((entry) => (
                  <div
                    key={entry.label}
                    className="min-w-0 rounded-lg border border-line bg-card p-3"
                  >
                    <p className="text-[10.5px] font-semibold uppercase tracking-wider text-mute">
                      {entry.label} ID
                    </p>
                    <p className="mt-0.5 truncate font-mono text-xs text-mute">
                      {entry.id || "—"}
                    </p>
                    <div className="mt-1.5 border-t border-line/60 pt-1.5">
                      {loadingNames ? (
                        <Skeleton className="h-4 w-36" />
                      ) : (
                        <>
                          <p className="truncate text-sm font-semibold text-ink">
                            {entry.name || "—"}
                          </p>
                          {entry.subtext && (
                            <p className="truncate text-xs text-mute">
                              {entry.subtext}
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </dd>
            </div>

            <div className="sm:col-span-2 rounded-xl border border-line bg-canvas/70 p-4">
              <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-mute">
                <Receipt className="h-4 w-4" aria-hidden="true" />
                Total
              </dt>
              <dd className="mt-2 flex items-baseline justify-between gap-4">
                <span className="text-xl font-bold">
                  {total != null ? formatCurrency(total, currency) : "—"}
                </span>
                {total != null && nights && (
                  <span className="text-xs text-mute">
                    ≈ {formatCurrency(total / nights, currency)} / night
                  </span>
                )}
              </dd>
            </div>
          </dl>
        </div>

        {/* Footer */}
        <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-line px-6 py-4">
          <div className="mr-auto flex flex-wrap items-center gap-2">
            {issueInvoiceHref && (
              <Link
                href={issueInvoiceHref}
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 px-4 py-2 text-sm font-semibold text-primary transition hover:bg-primary/15"
              >
                <Receipt className="h-4 w-4" aria-hidden="true" />
                Issue invoice
              </Link>
            )}
            {canPay &&
              (invoiceId && typeof onPayWithNomba === "function" ? (
                <button
                  type="button"
                  disabled={isPayingThis}
                  onClick={() => void onPayWithNomba(booking)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isPayingThis ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <CreditCard className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{isPayingThis ? "Starting Nomba..." : "Pay with Nomba"}</span>
                </button>
              ) : (
                <span className="text-xs text-mute">
                  Awaiting invoice to pay
                </span>
              ))}
            {canCancel && (
              <button
                type="button"
                disabled={isCancelling || isConfirmedOrActive}
                title={
                  isConfirmedOrActive
                    ? "Confirmed bookings cannot be cancelled"
                    : undefined
                }
                onClick={() => {
                  if (isConfirmedOrActive) return;
                  setConfirmCancelOpen(true);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-red-300 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-red-500/40 dark:text-red-400 dark:hover:bg-red-500/10"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                Cancel booking
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-line px-4 py-2 text-sm font-semibold transition hover:bg-canvas focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Close
          </button>
          {detailsHref ? (
            <Link
              href={detailsHref}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              Open full details
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-xl bg-primary/50 px-4 py-2 text-sm font-semibold text-white"
            >
              Open full details
            </button>
          )}
        </footer>
      </div>

      {confirmCancelOpen && (
        <Modal.Window
          open={confirmCancelOpen}
          onClose={() => !isCancelling && setConfirmCancelOpen(false)}
          hideCloseButton
          className="max-w-md"
          ariaLabel="Confirm booking cancellation"
        >
          <ConfirmDeleteModal
            heading="Cancel this booking?"
            description="Are you sure you want to cancel this booking?"
            confirmLabel="Cancel booking"
            cancelLabel="Keep booking"
            icon={X}
            variant="danger"
            onConfirm={handleConfirmCancel}
            onClose={() => setConfirmCancelOpen(false)}
            isPending={isCancelling}
          />
        </Modal.Window>
      )}
    </Modal.Window>
  );
}
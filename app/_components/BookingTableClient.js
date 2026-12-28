"use client";

import { useState } from "react";
import { format } from "date-fns";
import { CreditCard, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "./DataTable";
import StatusChips from "./StatusChips";
import BookingOptionsMenu from "./BookingOptionsMenu";
import BookingPreviewModal from "./BookingPreviewModal";
import { initializeBookingPayment } from "@/app/_lib/action";
import { formatCurrency } from "@/app/_lib/utils";

const tableHeadings = [
  { heading: "Property" },
  { heading: "Subtotal", align: "right" },
  { heading: "Check-in" },
  { heading: "Check-out" },
  { heading: "Status", center: true },
  { heading: "Payment Status", center: true },
  { heading: "" },
];

const NON_PAYABLE_BOOKING_STATUSES = new Set([
  "CANCELLED",
  "CANCELED",
  "REJECTED",
  "DECLINED",
]);

const PAID_STATUSES = new Set([
  "PAID",
  "COMPLETED",
  "SUCCESS",
  "SUCCESSFUL",
  "SUCCEEDED",
]);

function formatTableDate(value) {
  if (!value) return "N/A";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "N/A";
  return format(d, "MMM dd, yyyy");
}

function getPropertyName(booking) {
  return (
    booking?.property_name ||
    booking?.property_title ||
    booking?.property?.property_name ||
    booking?.property?.name ||
    "N/A"
  );
}

function getSubtotalValue(booking) {
  const raw = booking?.subtotal ?? booking?.subTotal ?? booking?.amount;
  if (raw === undefined || raw === null || raw === "") return null;
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
}

function getBookingPaymentState(booking) {
  const status = String(booking?.status || "PENDING").trim().toUpperCase();
  const paymentStatus = String(
    booking?.paymentStatus || booking?.payment_status || "UNPAID"
  )
    .trim()
    .toUpperCase();
  const invoiceId = String(
    booking?.resolvedInvoiceId ||
      booking?.invoiceId ||
      booking?.invoice?.id ||
      booking?.invoice?._id ||
      ""
  ).trim();
  const rawAmount =
    booking?.resolvedInvoiceAmount ??
    booking?.total ??
    booking?.subtotal ??
    booking?.subTotal ??
    booking?.amount ??
    0;
  const amount = Number(rawAmount);
  const currency =
    booking?.resolvedInvoiceCurrency || booking?.currency || "NGN";

  const canPay =
    !NON_PAYABLE_BOOKING_STATUSES.has(status) &&
    !PAID_STATUSES.has(paymentStatus) &&
    Number.isFinite(amount) &&
    amount > 0;

  return {
    canPay,
    hasInvoice: Boolean(invoiceId),
    invoiceId,
    amount,
    currency,
  };
}

export default function BookingTableClient({
  bookings = [],
  readOnly = false,
  hideAdminLinks = false,
  enableNombaPayment = false,
  allowCancel = false,
}) {

  console.log(bookings)
  const [previewBooking, setPreviewBooking] = useState(null);
  const [payingBookingId, setPayingBookingId] = useState("");

  const handlePayWithNomba = async (booking) => {
    const bookingId = String(booking?.id || booking?._id || "").trim();
    const { invoiceId, amount, currency } = getBookingPaymentState(booking);

    if (!invoiceId) {
      toast.error("An invoice has not been issued for this booking yet.");
      return;
    }

    setPayingBookingId(bookingId);
    try {
      const res = await initializeBookingPayment({
        invoiceId,
        amount,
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
      setPayingBookingId("");
    }
  };

  const renderRow = (booking) => {
    const bookingId = String(booking.id || booking._id || "");
    const propertyName = getPropertyName(booking);
    const subtotal = getSubtotalValue(booking);
    const currency = booking?.currency || "NGN";
    const checkIn = booking?.checkIn || booking?.check_in || booking?.start_date;
    const checkOut = booking?.checkOut || booking?.check_out || booking?.end_date;
    const status = booking?.status || "PENDING";
    const paymentStatus =
      booking?.paymentStatus || booking?.payment_status || "UNPAID";
    const paymentState = getBookingPaymentState(booking);
    const isPaying = payingBookingId === bookingId;

    return (
      <tr
        key={booking.id || booking._id}
        onClick={() => setPreviewBooking(booking)}
        className="cursor-pointer border-b border-line font-mono text-sm text-ink transition-colors last:border-0 hover:bg-soft/60 dark:hover:bg-white/5"
      >
        <td className="p-4 font-semibold text-ink">{propertyName}</td>
        <td className="p-4 text-right font-bold text-primary dark:text-white tabular-nums">
          {subtotal !== null ? formatCurrency(subtotal, currency) : "N/A"}
        </td>
        <td className="p-4 text-mute whitespace-nowrap">
          {formatTableDate(checkIn)}
        </td>
        <td className="p-4 text-mute whitespace-nowrap">
          {formatTableDate(checkOut)}
        </td>
        <td className="p-4 text-center">
          <div className="flex justify-center">
            <StatusChips status={status} />
          </div>
        </td>
        <td
          className="p-4 text-center"
          onClick={(e) => {
            if (enableNombaPayment && paymentState.canPay) {
              e.stopPropagation();
            }
          }}
        >
          <div className="flex flex-col items-center gap-1.5">
            <StatusChips status={paymentStatus} />
            {enableNombaPayment && paymentState.canPay && (
              paymentState.hasInvoice ? (
                <button
                  type="button"
                  disabled={isPaying}
                  onClick={() => void handlePayWithNomba(booking)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-2.5 py-1 font-sans text-[11px] font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isPaying ? (
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  ) : (
                    <CreditCard className="h-3 w-3" aria-hidden="true" />
                  )}
                  <span>{isPaying ? "Starting..." : "Pay with Nomba"}</span>
                </button>
              ) : (
                <span className="font-sans text-[10.5px] text-mute">
                  Awaiting invoice
                </span>
              )
            )}
          </div>
        </td>
        <td
          className="p-4 text-center"
          onClick={(e) => e.stopPropagation()}
        >
          <BookingOptionsMenu
            id={booking.id || booking._id}
            readOnly={readOnly}
            allowCancel={allowCancel}
            bookingStatus={status}
            hideAdminLinks={hideAdminLinks}
            onPreview={() => setPreviewBooking(booking)}
            showCompletePayment={enableNombaPayment && paymentState.canPay}
            canCompletePayment={paymentState.hasInvoice}
            onPayWithNomba={
              enableNombaPayment && paymentState.canPay && paymentState.hasInvoice
                ? () => void handlePayWithNomba(booking)
                : undefined
            }
          />
        </td>
      </tr>
    );
  };

  const renderMobileCard = (booking) => {
    const bookingId = String(booking.id || booking._id || "");
    const propertyName = getPropertyName(booking);
    const subtotal = getSubtotalValue(booking);
    const currency = booking?.currency || "NGN";
    const checkIn = booking?.checkIn || booking?.check_in || booking?.start_date;
    const checkOut = booking?.checkOut || booking?.check_out || booking?.end_date;
    const status = booking?.status || "PENDING";
    const paymentStatus =
      booking?.paymentStatus || booking?.payment_status || "UNPAID";
    const paymentState = getBookingPaymentState(booking);
    const isPaying = payingBookingId === bookingId;

    return (
      <div
        key={booking.id || booking._id}
        onClick={() => setPreviewBooking(booking)}
        className="flex cursor-pointer flex-col gap-3 rounded-xl border border-line bg-card p-4 font-mono text-ink transition-colors hover:bg-soft/40"
      >
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-bold text-ink">{propertyName}</p>
          <div onClick={(e) => e.stopPropagation()}>
            <BookingOptionsMenu
              id={booking.id || booking._id}
              readOnly={readOnly}
              allowCancel={allowCancel}
              bookingStatus={status}
              hideAdminLinks={hideAdminLinks}
              onPreview={() => setPreviewBooking(booking)}
              showCompletePayment={enableNombaPayment && paymentState.canPay}
              canCompletePayment={paymentState.hasInvoice}
              onPayWithNomba={
                enableNombaPayment && paymentState.canPay && paymentState.hasInvoice
                  ? () => void handlePayWithNomba(booking)
                  : undefined
              }
            />
          </div>
        </div>

        <div className="flex justify-between gap-3 text-xs">
          <span className="text-mute">Subtotal</span>
          <span className="font-bold text-primary dark:text-white tabular-nums">
            {subtotal !== null ? formatCurrency(subtotal, currency) : "N/A"}
          </span>
        </div>

        <div className="flex justify-between gap-3 text-xs">
          <span className="text-mute">Check-in</span>
          <span className="text-ink">{formatTableDate(checkIn)}</span>
        </div>

        <div className="flex justify-between gap-3 text-xs">
          <span className="text-mute">Check-out</span>
          <span className="text-ink">{formatTableDate(checkOut)}</span>
        </div>

        <div className="flex items-center justify-between gap-3 text-xs">
          <span className="text-mute">Status</span>
          <StatusChips status={status} />
        </div>

        <div className="flex items-center justify-between gap-3 text-xs">
          <span className="text-mute">Payment Status</span>
          <StatusChips status={paymentStatus} />
        </div>

        {enableNombaPayment && paymentState.canPay && (
          <div
            className="border-t border-line pt-3"
            onClick={(e) => e.stopPropagation()}
          >
            {paymentState.hasInvoice ? (
              <button
                type="button"
                disabled={isPaying}
                onClick={() => void handlePayWithNomba(booking)}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 font-sans text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPaying ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{isPaying ? "Starting Nomba..." : "Pay with Nomba"}</span>
              </button>
            ) : (
              <p className="text-center font-sans text-xs text-mute">
                Awaiting invoice before payment
              </p>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <DataTable
        headers={tableHeadings}
        data={bookings}
        renderRow={renderRow}
        renderMobileCard={renderMobileCard}
        showPagination={false}
        className="p-0! border-none shadow-none"
      />

      <BookingPreviewModal
        booking={previewBooking}
        onClose={() => setPreviewBooking(null)}
        hideAdminLinks={hideAdminLinks}
        enableNombaPayment={enableNombaPayment}
        allowCancel={allowCancel}
        onPayWithNomba={handlePayWithNomba}
        payingBookingId={payingBookingId}
      />
    </>
  );
}

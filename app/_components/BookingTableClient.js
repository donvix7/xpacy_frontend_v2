"use client";

import { useState } from "react";
import { format } from "date-fns";
import DataTable from "./DataTable";
import StatusChips from "./StatusChips";
import BookingOptionsMenu from "./BookingOptionsMenu";
import BookingPreviewModal from "./BookingPreviewModal";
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

export default function BookingTableClient({
  bookings = [],
  readOnly = false,
  hideAdminLinks = false,
}) {
  const [previewBooking, setPreviewBooking] = useState(null);

  const renderRow = (booking) => {
    const propertyName = getPropertyName(booking);
    const subtotal = getSubtotalValue(booking);
    const currency = booking?.currency || "NGN";
    const checkIn = booking?.checkIn || booking?.check_in || booking?.start_date;
    const checkOut = booking?.checkOut || booking?.check_out || booking?.end_date;
    const status = booking?.status || "PENDING";
    const paymentStatus =
      booking?.paymentStatus || booking?.payment_status || "UNPAID";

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
        <td className="p-4 text-center">
          <div className="flex justify-center">
            <StatusChips status={paymentStatus} />
          </div>
        </td>
        <td
          className="p-4 text-center"
          onClick={(e) => e.stopPropagation()}
        >
          <BookingOptionsMenu
            id={booking.id || booking._id}
            readOnly={readOnly}
            hideAdminLinks={hideAdminLinks}
            onPreview={() => setPreviewBooking(booking)}
          />
        </td>
      </tr>
    );
  };

  const renderMobileCard = (booking) => {
    const propertyName = getPropertyName(booking);
    const subtotal = getSubtotalValue(booking);
    const currency = booking?.currency || "NGN";
    const checkIn = booking?.checkIn || booking?.check_in || booking?.start_date;
    const checkOut = booking?.checkOut || booking?.check_out || booking?.end_date;
    const status = booking?.status || "PENDING";
    const paymentStatus =
      booking?.paymentStatus || booking?.payment_status || "UNPAID";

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
              hideAdminLinks={hideAdminLinks}
              onPreview={() => setPreviewBooking(booking)}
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
      />
    </>
  );
}

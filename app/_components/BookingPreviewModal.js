"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Calendar, Home, Receipt, Users, X } from "lucide-react";
import { getBookingNames } from "@/app/_lib/booking-details";
import { formatCurrency } from "@/app/_lib/utils";
import Modal from "./Modal";
import StatusChips from "./StatusChips";

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

export default function BookingPreviewModal({ booking, onClose }) {
  const pathname = usePathname();
  const [names, setNames] = useState(null);
  useEffect(() => {
    let active = true;
    setNames(null);
    if (booking) getBookingNames(booking).then((result) => {
      if (active) setNames(result);
    }).catch(() => {});
    return () => { active = false; };
  }, [booking]);
  if (!booking) return null;

  const id = booking.id || booking._id;
  const property = names?.property || booking.property?.name || booking.property_name || "Property";
  const currency = booking.currency || "NGN";
  const total = booking.total ?? booking.total_amount ?? booking.amount ?? booking.subtotal;
  return (
    <Modal.Window open onClose={onClose} hideCloseButton className="max-w-2xl" ariaLabel="Booking preview">
      <div className="flex max-h-[88vh] flex-col bg-card text-ink">
        <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
          <div>
            <div className="flex flex-wrap gap-2">
              <StatusChips status={booking.status || "PENDING"} />
              <StatusChips status={booking.paymentStatus || booking.payment_status || "UNPAID"} />
            </div>
            <h2 className="mt-2 text-lg font-bold">{property}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close booking preview" className="rounded-lg border border-line p-2 text-mute">
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="grid gap-3 overflow-y-auto p-6 sm:grid-cols-2">
          <section className="rounded-xl border border-line bg-canvas/60 p-4">
            <p className="flex items-center gap-2 text-xs font-semibold text-mute"><Calendar className="h-4 w-4" /> Stay dates</p>
            <p className="mt-2 text-sm">Check-in {formatDate(booking.checkIn || booking.check_in || booking.start_date)}</p>
            <p className="mt-1 text-sm">Check-out {formatDate(booking.checkOut || booking.check_out || booking.end_date)}</p>
          </section>
          <section className="rounded-xl border border-line bg-canvas/60 p-4">
            <p className="flex items-center gap-2 text-xs font-semibold text-mute"><Users className="h-4 w-4" /> Guests</p>
            <p className="mt-2 text-sm font-semibold">{booking.numberOfGuests ?? "—"}</p>
          </section>
          <section className="rounded-xl border border-line bg-canvas/60 p-4">
            <p className="flex items-center gap-2 text-xs font-semibold text-mute"><Home className="h-4 w-4" /> Unit and listing</p>
            <p className="mt-2 text-sm font-semibold">{names?.unit || "—"}</p>
            <p className="mt-1 text-sm text-mute">{names?.listing || "—"}</p>
          </section>
          <section className="rounded-xl border border-line bg-canvas/60 p-4">
            <p className="flex items-center gap-2 text-xs font-semibold text-mute"><Receipt className="h-4 w-4" /> Total</p>
            <p className="mt-2 text-sm font-semibold">{total != null ? formatCurrency(total, currency) : "—"}</p>
          </section>
        </div>
        <footer className="flex justify-end gap-3 border-t border-line px-6 py-4">
          <button type="button" onClick={onClose} className="rounded-xl border border-line px-4 py-2 text-sm font-semibold">Close</button>
          {id && <Link href={`/dashboard/${pathname.split("/")[2] || "user"}/bookings/${encodeURIComponent(id)}`} onClick={onClose} className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white">Open full details</Link>}
        </footer>
      </div>
    </Modal.Window>
  );
}

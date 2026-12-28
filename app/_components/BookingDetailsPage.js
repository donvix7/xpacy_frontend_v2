import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ChevronLeft, Calendar, Clock, Home, Users, Receipt, Tag, Wallet } from "lucide-react";
import { getBookingDetails, getBookingNames } from "@/app/_lib/booking-details";
import { getInvoiceList, getUnitReviews, getUnitReviewSummary } from "@/app/_lib/data-services";
import { attachInvoicesToBookings } from "@/app/_lib/booking-invoices";
import { formatCurrency } from "@/app/_lib/utils";
import StatusChips from "./StatusChips";
import HeroBand from "./HeroBand";
import DashboardGridItem from "./DashboardGridItems";
import BookingHeroActions from "./BookingHeroActions";
import ListingReviewsSection from "./ListingReviewsSection";

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("en-NG", {
    day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit",
  });
}

function titleCase(value) {
  return value ? String(value).replace(/[_-]+/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : "—";
}

function DetailsTable({ rows }) {
  const visible = rows.filter((row) => row.value != null && row.value !== "" && row.value !== "—");
  if (!visible.length) return <p className="text-sm text-mute">No details available.</p>;
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full text-left text-sm">
        <thead className="bg-soft/60 text-xs uppercase tracking-wider text-mute">
          <tr><th className="px-4 py-3 font-semibold">Field</th><th className="px-4 py-3 font-semibold">Details</th></tr>
        </thead>
        <tbody className="divide-y divide-line">
          {visible.map(({ label, value, icon: Icon }) => (
            <tr key={label}>
              <th scope="row" className="px-4 py-3 font-medium text-mute">
                <span className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary"><Icon className="h-3.5 w-3.5" aria-hidden="true" /></span>
                  {label}
                </span>
              </th>
              <td className="px-4 py-3 font-medium text-ink">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function BookingDetailsPage({ id, role }) {
  const booking = await getBookingDetails(id);
  if (!booking) notFound();
  const cookieStore = await cookies();
  const currentUserId = String(cookieStore.get("userId")?.value || "").trim();
  const currentUserEmail = String(cookieStore.get("userEmail")?.value || "").trim();
  const unit = booking.unit || {};
  const normalizedStatus = String(booking.status || "")
    .trim()
    .toUpperCase()
    .replace(/[- ]/g, "_");
  const isCheckedOut = ["CHECKED_OUT", "COMPLETED"].includes(normalizedStatus);
  const resolvedUnitId = String(
    booking.unitId || booking.unit_id || unit?.id || unit?._id || ""
  ).trim();
  const resolvedBookingId = String(booking.id || booking._id || id || "").trim();
  const canReviewStay = role === "user" && isCheckedOut && Boolean(resolvedUnitId);

  const [names, invoices, unitReviews, unitReviewSummary] = await Promise.all([
    getBookingNames(booking),
    role === "user" ? getInvoiceList().catch(() => []) : Promise.resolve([]),
    isCheckedOut && resolvedUnitId
      ? getUnitReviews(resolvedUnitId).catch(() => [])
      : Promise.resolve([]),
    isCheckedOut && resolvedUnitId
      ? getUnitReviewSummary(resolvedUnitId).catch(() => null)
      : Promise.resolve(null),
  ]);
  const enrichedBooking =
    role === "user"
      ? attachInvoicesToBookings([booking], invoices)[0] || booking
      : booking;
  const currency = booking.currency || "NGN";
  const money = (value) => value == null ? "—" : formatCurrency(value, currency);
  const property = booking.property || {};
  const listing = booking.listing || {};
  const total = booking.total ?? booking.amount;
  const invoiceId = String(
    enrichedBooking.resolvedInvoiceId ||
      enrichedBooking.invoiceId ||
      enrichedBooking.invoice?.id ||
      enrichedBooking.invoice?._id ||
      ""
  ).trim();
  const payableAmount = Number(
    enrichedBooking.resolvedInvoiceAmount ??
      total ??
      booking.subtotal ??
      booking.subTotal ??
      0
  );
  const payableCurrency = enrichedBooking.resolvedInvoiceCurrency || currency;
  const paymentStatus =
    booking.paymentStatus || booking.payment_status || "UNPAID";
  const stayRows = [
    { label: "Property", value: property.name || names.property, icon: Home },
    { label: "Unit", value: unit.unitNumber ? `Unit ${unit.unitNumber}` : names.unit, icon: Home },
    { label: "Unit type", value: titleCase(unit.unitType), icon: Home },
    { label: "Listing", value: listing.title || names.listing, icon: Tag },
    { label: "Listing type", value: titleCase(listing.listingType), icon: Tag },
    { label: "Check-in", value: formatDate(booking.checkIn || booking.start_date), icon: Calendar },
    { label: "Check-out", value: formatDate(booking.checkOut || booking.end_date), icon: Clock },
  ];
  const guestRows = [
    { label: "Total guests", value: booking.numberOfGuests, icon: Users },
    { label: "Adults", value: booking.numberOfAdults, icon: Users },
    { label: "Children", value: booking.numberOfChildren, icon: Users },
  ];
  const paymentRows = [
    { label: "Payment status", value: titleCase(booking.paymentStatus || booking.payment_status), icon: Wallet },
    { label: "Subtotal", value: money(booking.subtotal ?? booking.subTotal), icon: Receipt },
    { label: "Discount", value: money(booking.discount), icon: Receipt },
    { label: "Tax", value: money(booking.tax), icon: Receipt },
    { label: "Service fee", value: money(booking.serviceFee ?? booking.service_fee), icon: Receipt },
    { label: "Total", value: money(total), icon: Receipt },
  ];
  return (
    <main className="space-y-8 p-2 sm:p-4 gap-4">
      <Link href={`/dashboard/${role}/bookings`} className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-mute hover:text-primary">
        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to bookings
      </Link>
      <HeroBand
        tagline="Booking profile"
        title={property.name || names.property || "Booking details"}
        description={[listing.title || names.listing, property.address].filter(Boolean).join(" · ") || "Reservation overview"}
        badge={<StatusChips status={booking.status || "PENDING"} />}
        actions={["user", "admin", "property-owner", "property-manager", "facility-manager"].includes(role) ? (
          <BookingHeroActions
            id={id}
            status={booking.status}
            role={role}
            invoiceId={invoiceId}
            amount={payableAmount}
            currency={payableCurrency}
            paymentStatus={paymentStatus}
          />
        ) : null}
        stats={[
          { label: "Listing type", value: titleCase(listing.listingType || booking.listingType) },
          { label: "Check-in", value: formatDate(booking.checkIn || booking.start_date) },
          { label: "Check-out", value: formatDate(booking.checkOut || booking.end_date) },
          { label: "Total", value: money(total) },
        ]}
      />
      <div className="">
        <DashboardGridItem title="Booking details"><DetailsTable rows={stayRows} /></DashboardGridItem>
        <div className="space-y-8">
          <DashboardGridItem title="Payment overview"><DetailsTable rows={paymentRows} /></DashboardGridItem>
          <DashboardGridItem title="Guest overview"><DetailsTable rows={guestRows} /></DashboardGridItem>
        </div>
      </div>
      <DashboardGridItem title="Activity">
        <DetailsTable rows={[
          { label: "Created", value: formatDate(booking.createdAt), icon: Calendar },
          { label: "Last updated", value: formatDate(booking.updatedAt), icon: Clock },
        ]} />
      </DashboardGridItem>
      {isCheckedOut && resolvedUnitId && (
        <ListingReviewsSection
          unitId={resolvedUnitId}
          lockedBookingId={resolvedBookingId}
          initialReviews={unitReviews}
          initialSummary={unitReviewSummary}
          isAuthenticated
          currentUserId={currentUserId}
          currentUserEmail={currentUserEmail}
          revalidateTarget={`/dashboard/${role}/bookings/${encodeURIComponent(String(id))}`}
          allowCreate={canReviewStay}
          allowManageAll={role !== "user"}
          title={canReviewStay ? "Leave a Review" : "Stay Reviews"}
        />
      )}
    </main>
  );
}

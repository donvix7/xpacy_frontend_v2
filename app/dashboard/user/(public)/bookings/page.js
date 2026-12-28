import MobileDashboardHeader from "@/app/_components/MobileDashboardHeader";
import EmptyState from "@/app/_components/EmptyState";
import HeroBand from "@/app/_components/HeroBand";
import BookingTableClient from "@/app/_components/BookingTableClient";
import { getInvoiceList, getMyBookings } from "@/app/_lib/data-services";
import DashboardGridItem from "@/app/_components/DashboardGridItems";
import Link from "next/link";
import { Search } from "lucide-react";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import { toDataServiceError } from "@/app/_lib/api-error";
import { computeBookingHeroStats, formatHeroDate } from "@/app/_lib/booking-stats";
import { attachInvoicesToBookings } from "@/app/_lib/booking-invoices";

export default async function BookingList({ bookings }) {
  let bookingList = bookings;
  let dataErrorMessages = [];

  if (!bookingList) {
    const [bookingsResult, invoicesResult] = await Promise.allSettled([
      getMyBookings(),
      getInvoiceList().catch(() => []),
    ]);

    if (bookingsResult.status === "fulfilled") {
      bookingList = Array.isArray(bookingsResult.value)
        ? bookingsResult.value
        : [];
    } else {
      dataErrorMessages.push(
        toDataServiceError(bookingsResult.reason, "getMyBookings").message
      );
      bookingList = [];
    }

    const invoiceList =
      invoicesResult.status === "fulfilled" && Array.isArray(invoicesResult.value)
        ? invoicesResult.value
        : [];
    bookingList = attachInvoicesToBookings(bookingList, invoiceList);
  } else {
    bookingList = Array.isArray(bookingList) ? bookingList : [];
  }

  // ---- Hero stats ----------------------------------------------------------
  const heroStats = computeBookingHeroStats(bookingList, { includeRevenue: false });

  return (
    <div className="flex flex-col gap-6 p-2">
      {dataErrorMessages.length > 0 ? (
        <DataErrorNotice messages={dataErrorMessages} />
      ) : null}
      <MobileDashboardHeader />

      <HeroBand
        tagline={`Your trips · ${formatHeroDate()}`}
        title="My Bookings"
        description="All your stays in one place — upcoming check-ins, pending payments and past trips."
        stats={heroStats}
        actions={
          <Link
            href="/listings"
            className="inline-flex items-center gap-2 rounded-lg bg-white/95 px-4 py-2.5 text-[13px] font-semibold text-side transition-colors hover:bg-white"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            Browse listings
          </Link>
        }
      />

      <DashboardGridItem title="Bookings">
        {bookingList.length === 0 ? (
          <EmptyState
            message="You have no bookings yet."
            cta="Browse Listings"
            link="/listings"
          />
        ) : (
          <BookingTableClient
            bookings={bookingList}
            readOnly={true}
            hideAdminLinks={true}
            enableNombaPayment={true}
            allowCancel={true}
          />
        )}
      </DashboardGridItem>
    </div>
  );
}

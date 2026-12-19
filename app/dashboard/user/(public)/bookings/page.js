import MobileDashboardHeader from "@/app/_components/MobileDashboardHeader";
import EmptyState from "@/app/_components/EmptyState";
import HeroBand from "@/app/_components/HeroBand";
import BookingTableClient from "@/app/_components/BookingTableClient";
import { getMyBookings } from "@/app/_lib/data-services";
import DashboardGridItem from "@/app/_components/DashboardGridItems";
import Link from "next/link";
import { Search } from "lucide-react";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import { toDataServiceError } from "@/app/_lib/api-error";
import { computeBookingHeroStats, formatHeroDate } from "@/app/_lib/booking-stats";

export default async function BookingList({ bookings }) {
  let bookingList = bookings;
  let dataErrorMessages = [];

  if (!bookingList) {
    try {
      bookingList = await getMyBookings();
    } catch (error) {
      dataErrorMessages.push(toDataServiceError(error, "getMyBookings").message);
      bookingList = [];
    }
  }

  bookingList = Array.isArray(bookingList) ? bookingList : [];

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
          />
        )}
      </DashboardGridItem>
    </div>
  );
}

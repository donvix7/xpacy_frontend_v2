import DashboardGridItem from "@/app/_components/DashboardGridItems";
import HeroBand from "@/app/_components/HeroBand";
import { getPropertyOwnerBookings } from "@/app/_lib/data-services";
import { cookies } from "next/headers";
import AdminBookingList from "@/app/_components/AdminBookingList";
import PaymentsOverviewWrapper from "@/app/_components/PaymentsOverviewWrapper";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import { getSettledErrorMessages } from "@/app/_lib/api-error";
import { computeBookingHeroStats, formatHeroDate } from "@/app/_lib/booking-stats";

export default async function Page() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const results = await Promise.allSettled([getPropertyOwnerBookings(token)]);
  const dataErrorMessages = getSettledErrorMessages(results);
  const bookingsData = results[0].status === "fulfilled" ? results[0].value : [];
  const bookings = Array.isArray(bookingsData) ? bookingsData : [];

  // ---- Hero stats ----------------------------------------------------------
  const heroStats = computeBookingHeroStats(bookings);

  return (
    <div className="space-y-8 p-2">
      {dataErrorMessages.length > 0 ? <DataErrorNotice messages={dataErrorMessages} /> : null}
      <HeroBand
        tagline={`Bookings console · ${formatHeroDate()}`}
        title="Bookings"
        description="All your bookings in one place — upcoming stays, pending payments and revenue in a single glance."
        stats={heroStats}
      />

      {/* ---------- Existing content ---------- */}
      <PaymentsOverviewWrapper bookings={bookings} showFilters={false} />

      <DashboardGridItem title="All Bookings">
        <AdminBookingList bookings={bookings} readOnly={true} />
      </DashboardGridItem>
    </div>
  );
}
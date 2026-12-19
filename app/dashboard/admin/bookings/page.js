import DashboardGridItem from "@/app/_components/DashboardGridItems";
import HeroBand from "@/app/_components/HeroBand";
import { getAdminBooking } from "@/app/_lib/data-services";
import { cookies } from "next/headers";
import AdminBookingList from "@/app/_components/AdminBookingList";
import PaymentsOverviewWrapper from "@/app/_components/PaymentsOverviewWrapper";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import { getSettledErrorMessages } from "@/app/_lib/api-error";
import { computeBookingHeroStats, formatHeroDate } from "@/app/_lib/booking-stats";

export default async function Page() {
    const cookieStore = await cookies();
    const token = cookieStore.get("token");
    const results = await Promise.allSettled([getAdminBooking(token)]);
    const dataErrorMessages = getSettledErrorMessages(results);
    const bookingsData = results[0].status === "fulfilled" ? results[0].value : [];
    const bookings = Array.isArray(bookingsData) ? bookingsData : [];

    const heroStats = computeBookingHeroStats(bookings);

    return (
        <div className="space-y-6">
            {dataErrorMessages.length > 0 ? <DataErrorNotice messages={dataErrorMessages} /> : null}
            <HeroBand
                tagline={`Bookings console · ${formatHeroDate()}`}
                title="Bookings"
                description="All bookings in one place — upcoming stays, pending payments and revenue health at a glance."
                stats={heroStats}
            />

            <PaymentsOverviewWrapper bookings={bookings} showFilters={true} />

            <DashboardGridItem title="All Bookings">
                <AdminBookingList token={token} bookings={bookings} />
            </DashboardGridItem>
        </div>
    );
}


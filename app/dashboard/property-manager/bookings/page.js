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
    const bookings = results[0].status === "fulfilled" ? results[0].value || [] : [];

    const heroStats = computeBookingHeroStats(bookings);

    return (
        <div className="p-2 flex flex-col gap-6">
            {dataErrorMessages.length > 0 ? <DataErrorNotice messages={dataErrorMessages} /> : null}
            <HeroBand
                tagline={`Bookings console · ${formatHeroDate()}`}
                title="Bookings"
                description="All bookings in one place — upcoming stays, pending payments and revenue health at a glance."
                stats={heroStats}
            />
            <PaymentsOverviewWrapper bookings={bookings} showFilters={true} />

            <DashboardGridItem title={"Bookings & Calendar"}>
                    <AdminBookingList token={token} bookings={bookings} />
            </DashboardGridItem>
        </div>
    );
}
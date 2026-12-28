import Link from "next/link";
import { cookies } from "next/headers";
import { ChevronLeft } from "lucide-react";
import DashboardGridItem from "@/app/_components/DashboardGridItems";
import HeroBand from "@/app/_components/HeroBand";
import AdminBookingList from "@/app/_components/AdminBookingList";
import PaymentsOverviewWrapper from "@/app/_components/PaymentsOverviewWrapper";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import { getPropertyBookings, getPropertyById } from "@/app/_lib/data-services";
import { getSettledErrorMessages } from "@/app/_lib/api-error";
import { computeBookingHeroStats, formatHeroDate } from "@/app/_lib/booking-stats";

export default async function Page({ params }) {
  const resolvedParams = await params;
  const propertyId = String(resolvedParams?.propertyId || "").trim();
  const cookieStore = await cookies();
  const token = cookieStore.get("token");

  const results = propertyId
    ? await Promise.allSettled([
        getPropertyById(propertyId),
        getPropertyBookings(propertyId, { token }),
      ])
    : [];
  const dataErrorMessages = getSettledErrorMessages(results);

  const propertyPayload =
    results[0]?.status === "fulfilled" ? results[0].value : null;
  const property =
    propertyPayload?.data?.property ||
    propertyPayload?.property ||
    propertyPayload?.data ||
    propertyPayload ||
    null;
  const propertyName =
    property?.name || property?.property_name || property?.title || "";

  const rawBookings =
    results[1]?.status === "fulfilled" ? results[1].value : [];
  const bookings = (Array.isArray(rawBookings) ? rawBookings : []).map(
    (booking) => ({
      ...booking,
      property_name:
        booking?.property_name || booking?.property_title || propertyName || undefined,
      property_title:
        booking?.property_title || booking?.property_name || propertyName || undefined,
    })
  );

  const heroStats = computeBookingHeroStats(bookings);
  const propertyBaseHref = propertyId
    ? `/dashboard/property-owner/properties/${encodeURIComponent(propertyId)}`
    : "/dashboard/property-owner/properties";

  return (
    <div className="flex flex-col gap-6 p-2 sm:p-4">
      {dataErrorMessages.length > 0 ? (
        <DataErrorNotice messages={dataErrorMessages} />
      ) : null}

      <Link
        href={propertyBaseHref}
        className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-gray-500 transition-colors hover:text-primary"
      >
        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        {propertyName ? `Back to ${propertyName}` : "Back to property"}
      </Link>

      <HeroBand
        tagline={`Bookings console · ${formatHeroDate()}`}
        title={
          propertyName ? `${propertyName} · Bookings` : "Property Bookings"
        }
        description="Upcoming stays, pending payments, and booking activity for this property."
        stats={heroStats}
      />

      <PaymentsOverviewWrapper bookings={bookings} showFilters={false} />

      <DashboardGridItem title={`Bookings (${bookings.length})`}>
        <AdminBookingList token={token} bookings={bookings} readOnly={true} />
      </DashboardGridItem>
    </div>
  );
}

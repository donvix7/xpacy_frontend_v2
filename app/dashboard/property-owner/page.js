import { cookies } from "next/headers";
import {
  getPropertyOwnerBookings,
  getPropertyOwnerServices,
  getPropertyOwnerProfile,
  getUserNotifications,
  getPropertyOwnerInvoices,
  getOwnerDashboard,
} from "@/app/_lib/data-services";
import { fetchScopedDashboardProperties } from "@/app/_lib/dashboard-properties";
import PropertiesOverviewWrapper from "@/app/_components/PropertiesOverviewWrapper";
import ServicesOverviewWrapper from "@/app/_components/ServicesOverviewWrapper";
import PaymentsOverviewWrapper from "@/app/_components/PaymentsOverviewWrapper";
import NotificationsSummary from "@/app/_components/NotificationsSummary";
import PropertiesTableList from "@/app/_components/PropertiesTableList";
import DashboardGridItem from "@/app/_components/DashboardGridItems";
import {
  DashboardSummaryOverview,
  UnitsOccupancySummary,
  normalizeDashboardStats,
} from "@/app/_components/DashboardPortfolioSummary";
import ShareOrganizationListings from "@/app/_components/ShareOrganizationListings";
import { isValidOrganizationId } from "@/app/_lib/public-navigation";
import Link from "next/link";
import { Plus } from "lucide-react";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import { getSettledErrorMessages } from "@/app/_lib/api-error";

export default async function Page() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const organizationId = cookieStore.get("organizationId")?.value;
  const selectedOrgId = String(
    organizationId || cookieStore.get("organization_id")?.value || ""
  ).trim();
  const canShareOrganizationListings = isValidOrganizationId(organizationId);

  const [results, propertyData] = await Promise.all([
    Promise.allSettled([
      getPropertyOwnerProfile(token),
      getPropertyOwnerBookings(token),
      getUserNotifications(token),
      getOwnerDashboard(organizationId),
    ]),
    fetchScopedDashboardProperties(selectedOrgId),
  ]);
  const dataErrorMessages = getSettledErrorMessages([
    ...results,
    ...propertyData.settled,
  ]);

  const profile = results[0].status === "fulfilled" ? results[0].value : null;
  const bookings = results[1].status === "fulfilled" ? results[1].value : [];
  const notifications = results[2].status === "fulfilled" ? results[2].value : [];
  const dashboardStats = results[3].status === "fulfilled" ? results[3].value : null;

  const counts = {
    owned: propertyData.activeOwnedProperties.length,
    managed: propertyData.activeManagedProperties.length,
    rented: propertyData.activeRentedProperties.length,
  };

  const totalPropertiesCount = counts.owned + counts.managed + counts.rented;
  const properties = propertyData.properties;

  const myBookings = Array.isArray(bookings) ? bookings : [];

  const occupiedCount = properties.filter((p) =>
    ["occupied", "rented", "shortlet"].includes(
      String(p.property_status || p.availability_status || "").toLowerCase(),
    ),
  ).length;
  const occupancyRate =
    properties.length > 0 ? Math.round((occupiedCount / properties.length) * 100) : 0;

  const today = new Date().toISOString().split("T")[0];

  const firstName =
    profile?.first_name ||
    profile?.firstname ||
    profile?.name ||
    profile?.full_name ||
    "Owner";

  // ---- Hero stats (from getOwnerDashboard) --------------------------------
  const stats = normalizeDashboardStats(dashboardStats, {
    totalProperties: totalPropertiesCount,
    occupiedUnits: occupiedCount,
    occupancyRate,
  });

  const heroStats = [
    {
      label: "Properties",
      value: stats.totalProperties,
      hint: `${counts.owned} owned · ${counts.managed} managed`,
    },
    {
      label: "Total Units",
      value: stats.totalUnits,
      hint: `${stats.occupiedUnits} occupied · ${stats.vacantUnits} vacant`,
    },
    {
      label: "Occupied Units",
      value: stats.occupiedUnits,
      hint: "Currently leased",
    },
    {
      label: "Vacant Units",
      value: stats.vacantUnits,
      hint: "Ready for occupancy",
    },
    {
      label: "Occupancy Rate",
      value: `${stats.occupancyRate}%`,
      hint: `${stats.occupiedUnits} of ${stats.totalUnits} units`,
    },
  ];

  const formattedDate = new Date().toLocaleDateString("en-NG", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="space-y-8 p-2">
      {dataErrorMessages.length > 0 ? <DataErrorNotice messages={dataErrorMessages} /> : null}
      {/* ---------- Hero summary ---------- */}
      <section className="relative overflow-hidden rounded-2xl border border-line bg-side text-side-ink">
        <div className="relative z-10 flex flex-col gap-6 p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-side-mute">
                Owner console · {formattedDate}
              </p>
              <h1 className="mt-2 font-sans text-[26px] font-semibold leading-tight text-white sm:text-[30px]">
                Welcome back, {firstName}
              </h1>
              <p className="mt-2 max-w-xl text-[13.5px] leading-relaxed text-side-mute">
                Here is the pulse of your portfolio: properties, services, bookings and revenue health in one place.
              </p>
            </div>

            
          </div>

          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {heroStats.map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm sm:p-4"
              >
                <dt className="text-[11px] font-medium uppercase tracking-[0.12em] text-side-mute">
                  {stat.label}
                </dt>
                <dd className="mt-1 text-[22px] font-semibold leading-none tracking-[-0.5px] text-white tabular-nums sm:text-[26px]">
                  {typeof stat.value === "number"
                    ? stat.value.toLocaleString()
                    : stat.value}
                </dd>
                <p className="mt-1.5 truncate text-[11.5px] text-side-mute">
                  {stat.hint}
                </p>
              </div>
            ))}
          </dl>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/10 pt-4">
              {canShareOrganizationListings && (
                <ShareOrganizationListings organizationId={organizationId} variant="hero" />
              )}
              <Link
                href="/dashboard/property-owner/properties"
                className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-4 py-2.5 text-[13px] font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/20"
              >
                View properties
              </Link>
            </div>

         
        </div>
      </section>

      {/* ---------- Existing content ---------- */}


      <UnitsOccupancySummary
        stats={stats}
        propertiesHref="/dashboard/property-owner/properties"
      />

      <div className="flex flex-col gap-8">
       

       
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <DashboardGridItem
            title="Notifications"
            viewAllLink="/dashboard/property-owner/notifications"
          >
            <NotificationsSummary
              notifications={Array.isArray(notifications) ? notifications : []}
            />
          </DashboardGridItem>

          <DashboardGridItem
            title="Properties"
            viewAllLink="/dashboard/property-owner/properties"
          >
            <PropertiesTableList
              properties={properties}
              baseUrl="/dashboard/property-owner/properties"
              recent={true}
            />
          </DashboardGridItem>
        </div>
      </div>
    </div>
  );
}

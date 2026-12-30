import { cookies } from "next/headers";
import Link from "next/link";
import { Plus, Wrench } from "lucide-react";
import {
    getPropertyOwnerBookings,
    getAllMaintenanceRequest,
    getPropertyOwnerProfile,
    getNotifications,
    getPropertyOwnerInvoices,
    getManagerDashboard,
} from "@/app/_lib/data-services";
import {
    fetchScopedDashboardProperties,
    mergePropertyMaintenanceResults,
} from "@/app/_lib/dashboard-properties";
import PropertiesOverviewWrapper from "@/app/_components/PropertiesOverviewWrapper";
import ServicesOverviewWrapper from "@/app/_components/ServicesOverviewWrapper";
import PaymentsOverviewWrapper from "@/app/_components/PaymentsOverviewWrapper";
import NotificationsSummary from "@/app/_components/NotificationsSummary";
import PropertiesTableList from "@/app/_components/PropertiesTableList";
import DashboardGridItem from "@/app/_components/DashboardGridItems";
import {
    DashboardSummaryOverview,
    ListingsMaintenanceSummary,
    UnitsOccupancySummary,
    normalizeDashboardStats,
} from "@/app/_components/DashboardPortfolioSummary";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import { getSettledErrorMessages } from "@/app/_lib/api-error";
import ShareOrganizationListings from "@/app/_components/ShareOrganizationListings";
import { isValidOrganizationId } from "@/app/_lib/public-navigation";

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
            getNotifications(token),
            getPropertyOwnerInvoices(token),
            getManagerDashboard(organizationId),
        ]),
        fetchScopedDashboardProperties(selectedOrgId),
    ]);

    const profile = results[0].status === "fulfilled" ? results[0].value : null;
    const bookings = results[1].status === "fulfilled" ? results[1].value : [];
    const notifications = results[2].status === "fulfilled" ? results[2].value : [];
    const invoices = results[3].status === "fulfilled" ? results[3].value : [];
    const dashboardStats = results[4].status === "fulfilled" ? results[4].value : null;

    const properties = propertyData.properties;
    const ownedProperties = propertyData.activeOwnedProperties;
    const managedProperties = propertyData.activeManagedProperties;

    const seenPropertyIds = new Set();
    const propertyEntries = [];
    for (const p of properties) {
        const id = String(p?.id || p?._id || "").trim();
        if (!id || seenPropertyIds.has(id)) continue;
        seenPropertyIds.add(id);
        propertyEntries.push({
            id,
            name: p?.name || p?.property_name || p?.title || "",
        });
    }

    const maintenanceResults =
        propertyEntries.length > 0
            ? await Promise.allSettled(
                  propertyEntries.map((entry) => getAllMaintenanceRequest(entry.id))
              )
            : [];
    const myServices = mergePropertyMaintenanceResults(propertyEntries, maintenanceResults);
    const allMaintenanceFailed =
        maintenanceResults.length > 0 &&
        maintenanceResults.every((r) => r.status === "rejected");

    const dataErrorMessages = getSettledErrorMessages([
        ...results,
        ...propertyData.settled,
        ...(allMaintenanceFailed ? maintenanceResults.slice(0, 1) : []),
    ]);

    const primaryListingProperty =
        properties.find((p) => Number(p?._count?.listings || 0) > 0) || null;
    const primaryListingPropertyId = String(
        primaryListingProperty?.id ||
            primaryListingProperty?._id ||
            propertyEntries[0]?.id ||
            ""
    ).trim();
    const myBookings = Array.isArray(bookings) ? bookings : [];
    const myInvoices = Array.isArray(invoices) ? invoices : [];

    const occupiedCount = properties.filter(p => (p.availability_status || "").toLowerCase() === "occupied").length;
    const vacancyCount = properties.filter(p => ["vacant", "available", "active"].includes((p.availability_status || "").toLowerCase())).length;

    const activeLeases = myBookings.filter(b => (b.status || "").toLowerCase() === "active" || (b.status || "").toLowerCase() === "confirmed");
    const pendingLeases = myBookings.filter(b => (b.status || "").toLowerCase() === "pending");

    const pendingServices = myServices.filter((s) =>
        ["pending", "open", "new", "submitted", "requested"].includes(
            String(s?.service_status || s?.status || "").trim().toLowerCase()
        )
    );
    const inProgressServices = myServices.filter((s) =>
        [
            "in_progress",
            "in-progress",
            "in progress",
            "inprogress",
            "assigned",
            "scheduled",
            "ongoing",
            "active",
        ].includes(String(s?.service_status || s?.status || "").trim().toLowerCase())
    );

    const totalCollected = myInvoices.filter(inv => (inv.status || "").toLowerCase() === "paid").reduce((sum, inv) => sum + (parseFloat(inv.amount) || 0), 0);

    const firstName =
        profile?.first_name ||
        profile?.firstname ||
        profile?.name ||
        profile?.full_name ||
        "Manager";

    const formattedDate = new Date().toLocaleDateString("en-NG", {
        weekday: "long",
        day: "numeric",
        month: "short",
        year: "numeric",
    });

    const stats = normalizeDashboardStats(dashboardStats, {
        totalProperties: properties.length,
        occupiedUnits: occupiedCount,
        vacantUnits: vacancyCount,
        activeBookings: activeLeases.length,
        openMaintenance: pendingServices.length,
    });

    const heroStats = [
        {
            label: "Properties",
            value: stats.totalProperties,
            hint: `${ownedProperties.length} owned · ${managedProperties.length} managed`,
        },
        {
            label: "Owned Properties",
            value: ownedProperties.length,
            hint: "Active properties you own",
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
        {
            label: "Total Listings",
            value: stats.totalListings,
            hint: "Across portfolio",
        },
        {
            label: "Active Bookings",
            value: stats.activeBookings,
            hint: "Ongoing & upcoming",
        },
        {
            label: "Open Maintenance",
            value: stats.openMaintenance,
            hint: "Pending resolution",
        },
    ];

    return (
        <div className="space-y-8 p-4">
            {dataErrorMessages.length > 0 ? <DataErrorNotice messages={dataErrorMessages} /> : null}
            {/* ---------- Hero summary ---------- */}
            <section
                data-tour="pm-hero"
                className="relative overflow-hidden rounded-2xl border border-line bg-side text-side-ink"
            >
                <div className="relative z-10 flex flex-col gap-6 p-5 sm:p-7">
                    <div className="flex flex-wrap items-start justify-between gap-5">
                        <div className="min-w-0">
                            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-side-mute">
                                Property manager console · {formattedDate}
                            </p>
                            <h1 className="mt-2 font-sans text-[26px] font-semibold leading-tight text-white sm:text-[30px]">
                                Welcome back, {firstName}
                            </h1>
                            <p className="mt-2 max-w-xl text-[13.5px] leading-relaxed text-side-mute">
                                Oversee assigned properties, track tenant leases, maintenance and service tickets in one place.
                            </p>
                        </div>

                        
                    </div>

                    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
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
                                href="/dashboard/property-manager/services"
                                className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-4 py-2.5 text-[13px] font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/20"
                            >
                                <Wrench className="h-4 w-4" aria-hidden="true" />
                                Manage services
                            </Link>
                            <Link
                                href="/property-manager/invite-staff"
                                className="inline-flex items-center gap-2 rounded-lg bg-white/95 px-4 py-2.5 text-[13px] font-semibold text-side transition-colors hover:bg-white"
                            >
                                <Plus className="h-4 w-4" aria-hidden="true" />
                                Invite staff
                            </Link>
                        </div>
                </div>
            </section>

            <div data-tour="pm-summaries" className="grid grid-cols-1 gap-8 lg:grid-cols-2">
                <UnitsOccupancySummary
                    stats={stats}
                    propertiesHref="/dashboard/property-manager/properties"
                />
                <ListingsMaintenanceSummary
                    stats={stats}
                    listingsHref={
                        primaryListingPropertyId
                            ? `/dashboard/property-manager/properties/${encodeURIComponent(primaryListingPropertyId)}/listings`
                            : "/dashboard/property-manager/properties"
                    }
                    bookingsHref="/dashboard/property-manager/bookings"
                    servicesHref="/dashboard/property-manager/services"
                />
            </div>

            <div className="flex flex-col gap-8">
                <DashboardGridItem title="Recent Properties" viewAllLink="/dashboard/property-manager/properties">
                    <PropertiesOverviewWrapper
                        properties={properties}
                        showFilters={false}
                        actionHref="/dashboard/property-manager/properties"
                    />
                </DashboardGridItem>

                <DashboardGridItem
                    title={`Owned Properties (${ownedProperties.length})`}
                    viewAllLink="/dashboard/property-manager/properties"
                >
                    <PropertiesTableList
                        properties={ownedProperties}
                        baseUrl="/dashboard/property-manager/properties"
                    />
                </DashboardGridItem>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    <DashboardGridItem title="Services Summary" viewAllLink="/dashboard/property-manager/services">
                        <ServicesOverviewWrapper
                            services={myServices}
                            showFilters={false}
                            embedded={true}
                            actionHref="/dashboard/property-manager/services"
                        />
                    </DashboardGridItem>

                    <DashboardGridItem title="Bookings Overview" viewAllLink="/dashboard/property-manager/bookings">
                        <PaymentsOverviewWrapper
                            bookings={myBookings}
                            showFilters={false}
                            embedded={true}
                            actionHref="/dashboard/property-manager/bookings"
                        />
                    </DashboardGridItem>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    <DashboardGridItem title="Notifications" viewAllLink="/dashboard/property-manager/notifications">
                        <NotificationsSummary notifications={Array.isArray(notifications) ? notifications : []} />
                    </DashboardGridItem>

                    <DashboardGridItem title="Properties" viewAllLink="/dashboard/property-manager/properties">
                        <PropertiesTableList
                            properties={properties}
                            baseUrl="/dashboard/property-manager/properties"
                            recent={true}
                        />
                    </DashboardGridItem>
                </div>
            </div>
        </div>
    );
}

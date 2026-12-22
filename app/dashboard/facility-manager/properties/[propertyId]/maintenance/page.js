import Link from "next/link";
import { cookies } from "next/headers";
import { ChevronLeft, Plus, Wrench } from "lucide-react";
import {
    getPropertyById,
    getPropertyMaintenanceRequests,
} from "@/app/_lib/data-services";
import DashboardGridItem from "@/app/_components/DashboardGridItems";
import DataTable from "@/app/_components/DataTable";
import EmptyState from "@/app/_components/EmptyState";
import HeroBand from "@/app/_components/HeroBand";
import StatusChips from "@/app/_components/StatusChips";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import { getSettledErrorMessages } from "@/app/_lib/api-error";

export default async function Page({ params }) {
    const resolvedParams = await params;
    const propertyId = String(resolvedParams?.propertyId || "").trim();
    const cookieStore = await cookies();
    const token = cookieStore.get("token");

    const results = propertyId
        ? await Promise.allSettled([
              getPropertyById(propertyId),
              getPropertyMaintenanceRequests(propertyId, { token }),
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

    const rawRequests =
        results[1]?.status === "fulfilled" ? results[1].value : [];
    const maintenanceServices = Array.isArray(rawRequests) ? rawRequests : [];

    const pendingMaintenance = maintenanceServices.filter((s) =>
        ["pending", "open"].includes((s.status || "").toLowerCase())
    );
    const inProgressMaintenance = maintenanceServices.filter((s) =>
        ["in-progress", "in_progress"].includes((s.status || "").toLowerCase())
    );
    const completedMaintenance = maintenanceServices.filter((s) =>
        ["completed", "resolved", "closed"].includes((s.status || "").toLowerCase())
    );

    const today = new Date().toLocaleDateString("en-NG", {
        weekday: "long",
        day: "numeric",
        month: "short",
        year: "numeric",
    });

    const propertyBaseHref = propertyId
        ? `/dashboard/facility-manager/properties/${encodeURIComponent(propertyId)}`
        : "/dashboard/facility-manager/properties";
    const addHref = propertyId
        ? `/admin/add-new-maintenance?propertyId=${encodeURIComponent(
              propertyId
          )}&returnTo=${encodeURIComponent(`${propertyBaseHref}/maintenance`)}`
        : `/admin/add-new-maintenance?returnTo=${encodeURIComponent(
              "/dashboard/facility-manager/maintenance"
          )}`;

    const columns = [
        {
            heading: "Request",
            render: (service, idx) => {
                const reqId = service?.id || service?._id || "";
                const label =
                    service.title || service.description || `Request ${idx + 1}`;
                if (propertyId && reqId) {
                    return (
                        <Link
                            href={`${propertyBaseHref}/maintenance/${encodeURIComponent(reqId)}`}
                            className="text-sm font-medium text-primary hover:underline"
                        >
                            {label}
                        </Link>
                    );
                }
                return <span className="text-sm font-medium text-ink">{label}</span>;
            },
        },
        {
            heading: "Type",
            className: "capitalize text-mute",
            render: (service) =>
                service.service_type || service.category || service.type || "General",
        },
        {
            heading: "Date",
            className: "font-mono text-xs text-mute",
            render: (service) =>
                service.created_at || service.createdAt
                    ? new Date(
                          service.created_at || service.createdAt
                      ).toLocaleDateString("en-NG", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                      })
                    : "—",
        },
        {
            heading: "Status",
            center: true,
            render: (service) => (
                <div className="flex justify-center">
                    <StatusChips status={(service.status || "pending").toLowerCase()} />
                </div>
            ),
        },
    ];

    return (
        <div className="space-y-8 p-2 sm:p-4">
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
                tagline={`Facility operations · ${today}`}
                title={
                    propertyName
                        ? `${propertyName} · Maintenance`
                        : "Maintenance & Work Orders"
                }
                description="Track open maintenance requests, active repairs, and completed work orders for this property."
                stats={[
                    {
                        label: "Total Requests",
                        value: maintenanceServices.length,
                        hint: "All work orders",
                    },
                    {
                        label: "Pending",
                        value: pendingMaintenance.length,
                        hint: "Awaiting action",
                    },
                    {
                        label: "In Progress",
                        value: inProgressMaintenance.length,
                        hint: "Currently active",
                    },
                    {
                        label: "Completed",
                        value: completedMaintenance.length,
                        hint: "Resolved orders",
                    },
                ]}
                badge={
                    <Link
                        href={addHref}
                        className="inline-flex items-center gap-2 rounded-lg bg-white/95 px-4 py-2.5 text-[13px] font-semibold text-side transition-colors hover:bg-white"
                    >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        New request
                    </Link>
                }
            />

            <DashboardGridItem title={`Work Orders (${maintenanceServices.length})`}>
                {maintenanceServices.length === 0 ? (
                    <EmptyState
                        icon={<Wrench className="h-10 w-10 text-primary" aria-hidden="true" />}
                        title="No work orders found"
                        message="Maintenance requests will appear here when submitted."
                        cta="New request"
                        link={addHref}
                    />
                ) : (
                    <DataTable
                        data={maintenanceServices}
                        columns={columns}
                        rowKey={(service, idx) =>
                            service.id || service._id || `maint-${idx}`
                        }
                        showPagination={maintenanceServices.length > 10}
                        pageSize={10}
                        className="p-0! border-none shadow-none"
                    />
                )}
            </DashboardGridItem>
        </div>
    );
}

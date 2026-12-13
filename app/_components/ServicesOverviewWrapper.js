"use client";
import { Suspense, useMemo, useState } from "react";
import DateFilter from "./DateFilter";
import ExportButton from "./ExportButton";
import ServicesSummary from "./ServicesSummary";
import { checkDateInRange } from "@/app/_lib/utils";
import DashboardGridItem from "./DashboardGridItems";

export default function ServicesOverviewWrapper({
    services = [],
    serviceProviders,
    showFilters = true,
    embedded = false,
    actionHref,
}) {
    const [filterRange, setFilterRange] = useState("all_time");
    const serviceList = Array.isArray(services) ? services.filter(Boolean) : [];

    const filteredServices = useMemo(() => {
        if (!filterRange || filterRange === "all_time") return serviceList;
        return serviceList.filter((s) => {
            const dateStr = s.createdAt || s.created_at || s.date || s.booking_date;
            return checkDateInRange(dateStr, filterRange);
        });
    }, [serviceList, filterRange]);

    const summaryContent = (
        <ServicesSummary
            services={filteredServices}
            serviceProviders={serviceProviders}
            showHeading={showFilters}
            actionHref={actionHref}
        />
    );

    return (
        <div className="flex flex-col gap-4">
            {showFilters && (
                <div className="flex items-center justify-between gap-2">
                    <p className="text-[28px] font-bold capitalize text-primary lg:text-4xl">
                        Services
                    </p>
                    <div className="flex gap-2">
                        <Suspense fallback={<div className="h-10 w-32" />}>
                            <DateFilter onFilterChange={setFilterRange} value={filterRange} />
                        </Suspense>
                        <ExportButton
                            data={filteredServices}
                            filename="services_summary"
                            options={[
                                { id: "all", label: "All data" },
                                { id: "summary", label: "Summary" },
                                { id: "overview", label: "services overview" },
                            ]}
                        />
                    </div>
                </div>
            )}
            {embedded ? (
                summaryContent
            ) : (
                <DashboardGridItem title="Services Summary">
                    {summaryContent}
                </DashboardGridItem>
            )}
        </div>
    );
}

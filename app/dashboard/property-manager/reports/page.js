import { cookies } from "next/headers";
import { fetchLivePortfolioReportData } from "@/app/_lib/live-reports";
import { normalizeDashboardStats } from "@/app/_components/DashboardPortfolioSummary";
import DashboardGridItem from "@/app/_components/DashboardGridItems";
import SummaryCards from "@/app/_components/SummaryCards";
import PropertiesPieChart from "@/app/_components/PropertiesPieChart";
import PropertyStatusChart from "@/app/_components/PropertyStatusChart";
import ServiceGrowthChart from "@/app/_components/ServiceGrowthChart";
import RevenueOverviewChart from "@/app/_components/RevenueOverviewChart";
import ServicesByTypeChart from "@/app/_components/ServicesByTypeChart";
import ServiceStatusChart from "@/app/_components/ServiceStatusChart";
import BookingsStatusChart from "@/app/_components/BookingsStatusChart";
import BookingsTrendChart from "@/app/_components/BookingsTrendChart";
import InvoiceStatusChart from "@/app/_components/InvoiceStatusChart";
import ExportButton from "@/app/_components/ExportButton";
import { MdWarning } from "react-icons/md";
import { FaBuilding, FaChartPie, FaFileContract, FaMoneyBillWave } from "react-icons/fa6";
import { formatCurrency } from "@/app/_lib/utils";
import { getReportAmount, getReportPaidAmount, getReportStatus } from "@/app/_lib/report-utils";
import DataErrorNotice from "@/app/_components/DataErrorNotice";

const chartBox = "bg-card text-ink p-3 sm:p-6 rounded-lg border border-line shadow-sm min-h-[320px] min-w-0";

export default async function Page() {
    const cookieStore = await cookies();
    const organizationId = String(
        cookieStore.get("organizationId")?.value ||
            cookieStore.get("organization_id")?.value ||
            ""
    ).trim();

    const {
        properties,
        maintenanceRequests: myServices,
        bookings: myBookings,
        leases,
        revenueRecords: myInvoices,
        dashboardStats,
        dataErrorMessages,
    } = await fetchLivePortfolioReportData({
        organizationId,
        role: "manager",
        includeLeases: true,
    });

    const occupiedCount = properties.filter(p => ["occupied", "rented", "leased"].includes(getReportStatus(p, ["availability_status", "occupancy_status", "status"]))).length;
    const propOccupancyRate = properties.length > 0 ? Math.round((occupiedCount / properties.length) * 100) : 0;

    const stats = normalizeDashboardStats(dashboardStats, {
        totalProperties: properties.length,
        occupiedUnits: occupiedCount,
        occupancyRate: propOccupancyRate,
    });
    const occupancyRate = stats.totalUnits > 0 ? stats.occupancyRate : propOccupancyRate;

    const activeLeases = leases.length > 0
        ? leases.filter((l) => ["active", "confirmed", "signed"].includes(getReportStatus(l, ["lease_status", "status"])))
        : myBookings.filter((b) => ["active", "confirmed"].includes(getReportStatus(b, ["booking_status", "status"])));

    const totalCollected = myInvoices.filter(inv => ["paid", "completed", "successful", "success"].includes(getReportStatus(inv, ["payment_status", "invoice_status", "status"]))).reduce((sum, inv) => sum + getReportPaidAmount(inv), 0);
    const totalOutstanding = myInvoices.filter(inv => ["pending", "overdue", "partial", "partially-paid", "unpaid"].includes(getReportStatus(inv, ["payment_status", "invoice_status", "status"]))).reduce((sum, inv) => sum + getReportAmount(inv), 0);

    
const summaryCards = [
    { 
        label: "Total Properties", 
        value: properties.length, 
        color: "bg-primary-100", 
        icon: <FaBuilding className="w-5 h-5 text-primary-700" /> 
    },
    { 
        label: "Occupancy Rate", 
        value: `${occupancyRate}%`, 
        color: "bg-blue-100", 
        icon: <FaChartPie className="w-5 h-5 text-blue-700" /> 
    },
    { 
        label: "Active Leases", 
        value: activeLeases.length, 
        color: "bg-amber-100", 
        icon: <FaFileContract className="w-5 h-5 text-amber-700" /> 
    },
    { 
        label: "Collected", 
        value: formatCurrency(totalCollected),
        color: "bg-green-100", 
        icon: <FaMoneyBillWave className="w-5 h-5 text-green-700" /> 
    },
    { 
        label: "Outstanding", 
        value: formatCurrency(totalOutstanding),
        color: "bg-red-100", 
        icon: <MdWarning className="w-5 h-5 text-red-700" /> 
    },
];

    return (
        <div className="space-y-8 p-2">
            {dataErrorMessages.length > 0 ? <DataErrorNotice messages={dataErrorMessages} /> : null}
            <div className="flex items-center justify-between mb-8">
                <p className="lg:text-4xl text-[28px] text-primary font-bold capitalize">Reports & Analytics</p>
                <div className="flex gap-2">
                    <ExportButton
                        data={myServices}
                        filename="services_report"
                        options={[
                            { id: "all", label: "All Services" },
                            { id: "summary", label: "Services Summary" },
                        ]}
                    />
                </div>
            </div>

            <SummaryCards cards={summaryCards} title="Report Overview" />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <DashboardGridItem title="Properties Distribution">
                    <div className={`${chartBox} flex items-center justify-center`}>
                        <PropertiesPieChart properties={properties} />
                    </div>
                </DashboardGridItem>

                <DashboardGridItem title="Property Status Distribution">
                    <div className={chartBox}>
                        <PropertyStatusChart properties={properties} />
                    </div>
                </DashboardGridItem>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <DashboardGridItem title="Service Requests by Category">
                    <div className={chartBox}>
                        <ServicesByTypeChart services={myServices} />
                    </div>
                </DashboardGridItem>

                <DashboardGridItem title="Service Status Breakdown">
                    <div className={chartBox}>
                        <ServiceStatusChart services={myServices} />
                    </div>
                </DashboardGridItem>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <DashboardGridItem title="Service Request Growth (by Month)">
                    <div className={chartBox}>
                        <ServiceGrowthChart services={myServices} />
                    </div>
                </DashboardGridItem>

                <DashboardGridItem title="Bookings Trend (by Month)">
                    <div className={chartBox}>
                        <BookingsTrendChart bookings={myBookings} />
                    </div>
                </DashboardGridItem>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <DashboardGridItem title="Bookings Status">
                    <div className={chartBox}>
                        <BookingsStatusChart bookings={myBookings} />
                    </div>
                </DashboardGridItem>

                <DashboardGridItem title="Revenue by Status">
                    <div className={chartBox}>
                        <InvoiceStatusChart invoices={myInvoices} currency />
                    </div>
                </DashboardGridItem>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <DashboardGridItem title="Monthly Revenue Overview">
                    <div className={chartBox}>
                        <RevenueOverviewChart payments={myInvoices} />
                    </div>
                </DashboardGridItem>

                <DashboardGridItem title="Monthly Report Summary">
                    <div className="bg-card text-ink p-6 rounded-lg border border-line shadow-sm h-full">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div className="text-center p-4 border border-line bg-soft/50 rounded-lg">
                                <p className="text-sm text-mute mb-1">Properties Managed</p>
                                <p className="text-2xl font-bold text-primary">{properties.length}</p>
                            </div>
                            <div className="text-center p-4 border border-line bg-soft/50 rounded-lg">
                                <p className="text-sm text-mute mb-1">Service Requests</p>
                                <p className="text-2xl font-bold text-[#73A0BE]">{myServices.length}</p>
                            </div>
                            <div className="text-center p-4 border border-line bg-soft/50 rounded-lg">
                                <p className="text-sm text-mute mb-1">Leases Active</p>
                                <p className="text-2xl font-bold text-green-600">{activeLeases.length}</p>
                            </div>
                        </div>
                    </div>
                </DashboardGridItem>
            </div>
        </div>
    );
}

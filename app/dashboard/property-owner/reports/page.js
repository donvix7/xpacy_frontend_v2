import { cookies } from "next/headers";
import { fetchLivePortfolioReportData } from "@/app/_lib/live-reports";
import { normalizeDashboardStats } from "@/app/_components/DashboardPortfolioSummary";
import PropertiesPieChart from "@/app/_components/PropertiesPieChart";
import PropertyStatusChart from "@/app/_components/PropertyStatusChart";
import ServiceGrowthChart from "@/app/_components/ServiceGrowthChart";
import RevenueOverviewChart from "@/app/_components/RevenueOverviewChart";
import ServicesByTypeChart from "@/app/_components/ServicesByTypeChart";
import ServiceStatusChart from "@/app/_components/ServiceStatusChart";
import BookingsStatusChart from "@/app/_components/BookingsStatusChart";
import BookingsTrendChart from "@/app/_components/BookingsTrendChart";
import InvoiceStatusChart from "@/app/_components/InvoiceStatusChart";
import DashboardGridItem from "@/app/_components/DashboardGridItems";
import { formatCurrency } from "@/app/_lib/utils";
import {
  getReportAmount,
  getReportPaidAmount,
  getReportStatus,
} from "@/app/_lib/report-utils";
import DataErrorNotice from "@/app/_components/DataErrorNotice";

const chartBox =
  "bg-card text-ink p-3 sm:p-6 rounded-lg border border-line shadow-sm min-h-[320px] min-w-0";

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
    expenses,
    revenueRecords: myInvoices,
    dashboardStats,
    dataErrorMessages,
  } = await fetchLivePortfolioReportData({
    organizationId,
    role: "owner",
  });

  const occupiedCount = properties.filter((p) =>
    ["occupied", "rented", "leased"].includes(
      getReportStatus(p, [
        "availability_status",
        "occupancy_status",
        "status",
      ]),
    ),
  ).length;
  const propOccupancyRate =
    properties.length > 0
      ? Math.round((occupiedCount / properties.length) * 100)
      : 0;

  const stats = normalizeDashboardStats(dashboardStats, {
    totalProperties: properties.length,
    occupiedUnits: occupiedCount,
    occupancyRate: propOccupancyRate,
  });
  const occupancyRate =
    stats.totalUnits > 0 ? stats.occupancyRate : propOccupancyRate;
  const occupancyHint =
    stats.totalUnits > 0
      ? `${stats.occupiedUnits} of ${stats.totalUnits} units`
      : `${occupiedCount} of ${properties.length} occupied`;

  const paidInvoices = myInvoices.filter((inv) =>
    ["paid", "completed", "successful", "success"].includes(
      getReportStatus(inv, ["payment_status", "invoice_status", "status"]),
    ),
  );
  const outstandingInvoices = myInvoices.filter((inv) =>
    ["pending", "overdue", "partial", "partially-paid", "unpaid"].includes(
      getReportStatus(inv, ["payment_status", "invoice_status", "status"]),
    ),
  );
  const collected = paidInvoices.reduce(
    (sum, inv) => sum + getReportPaidAmount(inv),
    0,
  );
  const outstanding = outstandingInvoices.reduce(
    (sum, inv) => sum + getReportAmount(inv),
    0,
  );

  const maintenanceCost = myServices.reduce(
    (sum, s) =>
      sum + getReportAmount({ amount: s.actualCost ?? s.estimatedCost ?? s.cost ?? s.amount }),
    0,
  );
  const expensesTotal = expenses.reduce(
    (sum, e) => sum + getReportAmount({ amount: e.amount }),
    0,
  );
  const totalExpenses = expensesTotal > 0 ? expensesTotal : maintenanceCost;

  const serviceChargeInvoices = myInvoices.filter((inv) =>
    (inv.reason || inv.type || inv.category || "").toLowerCase().includes("service charge"),
  );
  const serviceChargeCollected = serviceChargeInvoices
    .filter((inv) =>
      ["paid", "completed", "successful", "success"].includes(
        getReportStatus(inv, ["payment_status", "invoice_status", "status"]),
      ),
    )
    .reduce((sum, inv) => sum + getReportPaidAmount(inv), 0);

  const totalRevenue = collected;
  const netIncome = collected - totalExpenses;

  // ---- Hero stats (top 4 headline numbers) --------------------------------
  const heroStats = [
    {
      label: "Occupancy Rate",
      value: `${occupancyRate}%`,
      hint: occupancyHint,
    },
    {
      label: "Revenue Collected",
      value: formatCurrency(collected),
      hint: `${paidInvoices.length} paid records`,
    },
    {
      label: "Outstanding",
      value: formatCurrency(outstanding),
      hint: `${outstandingInvoices.length} awaiting`,
    },
    {
      label: "Net Income",
      value: formatCurrency(netIncome),
      hint: "Revenue − expenses",
    },
  ];

  // ---- Secondary strip (remaining financials) -----------------------------
  const statusStats = [
    {
      label: "Maintenance Costs",
      value: formatCurrency(maintenanceCost),
      tone: "slate",
    },
    {
      label: "Service Charges",
      value: formatCurrency(serviceChargeCollected),
      tone: "pink",
    },
    { label: "Total Revenue", value: formatCurrency(totalRevenue), tone: "emerald" },
    { label: "Total Expenses", value: formatCurrency(totalExpenses), tone: "red" },
  ];

  const toneClasses = {
    emerald: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
    red: "bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/20",
    amber: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20",
    slate: "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20",
    pink: "bg-pink-500/10 text-pink-700 dark:text-pink-300 border-pink-500/20",
  };

  const today = new Date().toLocaleDateString("en-NG", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="flex flex-col gap-8 p-2">
      {dataErrorMessages.length > 0 ? <DataErrorNotice messages={dataErrorMessages} /> : null}
      {/* ---------- Hero summary ---------- */}
      <section className="relative overflow-hidden rounded-2xl border border-line bg-side text-side-ink">
        <div className="relative z-10 flex flex-col gap-6 p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-side-mute">
                Reports console · {today}
              </p>
              <h1 className="mt-2 font-sans text-[26px] font-semibold leading-tight text-white sm:text-[30px]">
                Reports & Analytics
              </h1>
              <p className="mt-2 max-w-xl text-[13.5px] leading-relaxed text-side-mute">
                Occupancy, revenue, services and expenses — the full financial picture across your portfolio.
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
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
        </div>
      </section>

      {/* ---------- Secondary financials strip ---------- */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {statusStats.map((s) => (
          <div
            key={s.label}
            className={`rounded-xl border p-4 ${toneClasses[s.tone]}`}
          >
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] opacity-80">
              {s.label}
            </p>
            <p className="mt-1 text-[22px] font-semibold leading-none tracking-[-0.5px] tabular-nums sm:text-[26px]">
              {s.value}
            </p>
          </div>
        ))}
      </div>

      {/* ---------- Existing charts ---------- */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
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

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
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

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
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

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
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

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <DashboardGridItem title="Monthly Revenue Overview">
          <div className={chartBox}>
            <RevenueOverviewChart payments={myInvoices} />
          </div>
        </DashboardGridItem>

        <DashboardGridItem title="Financial Summary">
          <div className="h-full rounded-lg border border-line bg-card text-ink p-6 shadow-sm">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              <div className="rounded-lg border border-line bg-soft/50 p-4 text-center">
                <p className="mb-1 text-sm text-mute">Total Revenue</p>
                <p className="text-2xl font-bold text-primary">
                  {formatCurrency(totalRevenue)}
                </p>
              </div>
              <div className="rounded-lg border border-line bg-soft/50 p-4 text-center">
                <p className="mb-1 text-sm text-mute">Total Expenses</p>
                <p className="text-2xl font-bold text-red-600">
                  {formatCurrency(totalExpenses)}
                </p>
              </div>
              <div className="rounded-lg border border-line bg-soft/50 p-4 text-center">
                <p className="mb-1 text-sm text-mute">Net Income</p>
                <p className="text-2xl font-bold text-green-600">
                  {formatCurrency(netIncome)}
                </p>
              </div>
            </div>
          </div>
        </DashboardGridItem>
      </div>
    </div>
  );
}
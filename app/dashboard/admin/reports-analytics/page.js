import DashboardGridItem from "@/app/_components/DashboardGridItems";
import OrganizationDistributionChart from "@/app/_components/OrganizationDistributionChart";
import RevenueOverviewChart from "@/app/_components/RevenueOverviewChart";
import UserDistributionChart from "@/app/_components/UserDistributionChart";
import InvoiceStatusChart from "@/app/_components/InvoiceStatusChart";
import {
  getAccountSubscriptions,
  getAllAdminOrganization,
  getAllUsers,
  getAllInvoices,
  getSubscriptionPayments,
  getSubscriptionPlans,
} from "@/app/_lib/data-services";
import { toReportArray } from "@/app/_lib/report-utils";
import { toRecordArray } from "@/app/_lib/utils";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import { getSettledErrorMessages } from "@/app/_lib/api-error";

const chartBox =
  "bg-card text-ink p-3 sm:p-6 rounded-lg border border-line shadow-sm flex items-center justify-center min-h-[320px] min-w-0";

function unwrapPlans(result) {
  if (!result) return [];
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.plans)) return result.plans;
  if (Array.isArray(result?.data?.plans)) return result.data.plans;
  if (Array.isArray(result?.data)) return result.data;
  return [];
}

function normalizeRole(role) {
  return String(role || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]/g, "");
}

function unwrapOrgs(payload) {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.organizations)) return payload.organizations;
  if (Array.isArray(payload?.data?.organizations)) return payload.data.organizations;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

function getMemberKey(member) {
  const u = member?.user || member?.profile || member || {};
  return String(
    u?.id || u?._id || member?.userId || member?.user_id || member?.id || u?.email || member?.email || ""
  ).trim();
}

export default async function Page() {
  // ⚠️ Keep the array order and the destructuring below in sync!
  const results = await Promise.allSettled([
    getSubscriptionPlans(),      // 0
    getAllAdminOrganization(),   // 1
    getAllUsers(),               // 2
    getAllInvoices(),            // 3
    getSubscriptionPayments(),   // 4
    getAccountSubscriptions(),   // 5
  ]);
  const dataErrorMessages = getSettledErrorMessages(results);

  const subscriptionPlans =
    results[0].status === "fulfilled" ? unwrapPlans(results[0].value) : [];
  const totalPlans = subscriptionPlans.length;
  const activePlans = subscriptionPlans.filter(
    (p) =>
      p?.isActive === true ||
      p?.active === true ||
      String(p?.status || "").toUpperCase() === "ACTIVE"
  ).length;

  const organizations =
    results[1].status === "fulfilled" ? unwrapOrgs(results[1].value) : [];
  const users = results[2].status === "fulfilled" ? results[2].value : [];
  const invoices = results[3].status === "fulfilled" ? results[3].value : [];
  const subscriptionPayments = results[4].status === "fulfilled" ? results[4].value : [];
  const subscriptionsRaw = results[5].status === "fulfilled" ? results[5].value : null;

  const invoiceRecords = toReportArray(invoices);
  const subscriptionRecords = toReportArray(subscriptionPayments);
  const payments = [...invoiceRecords, ...subscriptionRecords];
  const userRecords = toReportArray(users);

  const orgOwnersMap = new Map();
  const facilityManagersMap = new Map();
  const propertyManagersMap = new Map();
  const regularUsersMap = new Map();
  const tenantsMap = new Map();
  const serviceProvidersMap = new Map();
  const adminsMap = new Map();
  const otherUsersMap = new Map();

  userRecords.forEach((u) => {
    const norm = normalizeRole(u?.role || u?.user_role || u?.user_type);
    const key = getMemberKey(u);
    if (!key) return;

    if (norm === "facilitymanager") {
      if (!facilityManagersMap.has(key)) facilityManagersMap.set(key, u);
    } else if (norm === "propertymanager") {
      if (!propertyManagersMap.has(key)) propertyManagersMap.set(key, u);
    } else if (["owner", "organizationowner", "orgowner", "propertyowner"].includes(norm)) {
      if (!orgOwnersMap.has(key)) orgOwnersMap.set(key, u);
    } else if (norm === "user") {
      if (!regularUsersMap.has(key)) regularUsersMap.set(key, u);
    } else if (["resident", "tenant"].includes(norm)) {
      if (!tenantsMap.has(key)) tenantsMap.set(key, u);
    } else if (["serviceprovider", "provider", "vendor"].includes(norm)) {
      if (!serviceProvidersMap.has(key)) serviceProvidersMap.set(key, u);
    } else if (["admin", "superadmin", "administrator"].includes(norm)) {
      if (!adminsMap.has(key)) adminsMap.set(key, u);
    } else {
      if (!otherUsersMap.has(key)) otherUsersMap.set(key, u);
    }
  });

  const userStats = {
    organizationOwners: orgOwnersMap.size,
    facilityManagers: facilityManagersMap.size,
    propertyManagers: propertyManagersMap.size,
    regularUsers: regularUsersMap.size,
    residents: tenantsMap.size,
    serviceProviders: serviceProvidersMap.size,
    admins: adminsMap.size,
    otherUsers: otherUsersMap.size,
  };

  // ---- Hero stats ----------------------------------------------------------
  const allUniqueUserKeys = new Set([
    ...orgOwnersMap.keys(),
    ...facilityManagersMap.keys(),
    ...propertyManagersMap.keys(),
    ...regularUsersMap.keys(),
    ...tenantsMap.keys(),
    ...serviceProvidersMap.keys(),
    ...adminsMap.keys(),
    ...otherUsersMap.keys(),
  ]);
  const totalUsers = allUniqueUserKeys.size;

  const totalOrganizations = organizations.length;

  const subscriptionPaymentRows = toRecordArray(subscriptionPayments);
  const subscription =
    subscriptionsRaw?.subscription ??
    subscriptionsRaw?.data?.subscription ??
    subscriptionsRaw?.data ??
    subscriptionsRaw ??
    null;
  const plan = subscription?.plan ?? null;
  const paymentCount =
    subscription?._count?.payments ?? subscriptionPaymentRows.length;
  // ✅ Simplified: use actual rows if present, otherwise fall back to count
  const totalPayments =
    subscriptionPaymentRows.length > 0 ? subscriptionPaymentRows.length : paymentCount;

  const heroStats = [
    {
      label: "Organizations",
      value: totalOrganizations,
      hint: "Registered accounts",
    },
    {
      label: "Users",
      value: totalUsers,
      hint: "All roles combined",
    },
    {
      label: "Subscription Plans",
      value: totalPlans,
      hint: `${activePlans} active plan${activePlans === 1 ? "" : "s"}`,
    },
    {
      label: "Total Payments",
      value: totalPayments,
      hint: `${paymentCount} payment${paymentCount === 1 ? "" : "s"} recorded`,
    },
  ];

  const today = new Date().toLocaleDateString("en-NG", {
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
                Admin reports · {today}
              </p>
              <h1 className="mt-2 font-sans text-[26px] font-semibold leading-tight text-white sm:text-[30px]">
                Reports & Analytics
              </h1>
              <p className="mt-2 max-w-xl text-[13.5px] leading-relaxed text-side-mute">
                Platform-wide metrics across organizations, users, subscriptions and payments — everything at a glance.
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

      {/* ---------- Charts ---------- */}
      <div className="flex flex-col gap-10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <DashboardGridItem title="Organization Distribution (by State)">
            <div className={chartBox}>
              <OrganizationDistributionChart organizations={organizations} />
            </div>
          </DashboardGridItem>

          <DashboardGridItem title="User Type Distribution">
            <div className={chartBox}>
              <UserDistributionChart stats={userStats} />
            </div>
          </DashboardGridItem>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <DashboardGridItem title="Payments & Subscriptions by Status">
            <div className={chartBox}>
              <InvoiceStatusChart invoices={payments} currency />
            </div>
          </DashboardGridItem>

          <DashboardGridItem title="Monthly Revenue Overview">
            <div className="min-h-[350px] rounded-lg border border-line bg-card text-ink p-6 shadow-sm">
              <RevenueOverviewChart payments={payments} />
            </div>
          </DashboardGridItem>
        </div>
      </div>
    </div>
  );
}
import { cookies } from "next/headers";
import {
  getAllTenants,
  getProperties,
  getUserProfile,
} from "@/app/_lib/data-services";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import HeroBand from "@/app/_components/HeroBand";
import TenantsManager from "@/app/_components/TenantsManager";
import { getSettledErrorMessages } from "@/app/_lib/api-error";
import { SAMPLE_TENANTS } from "@/app/_lib/sample-tenants";

export const metadata = {
  title: "Tenants | Property Owner Dashboard",
  description: "View registered tenants, identity verifications, leases, and occupations across your properties.",
};

export default async function Page() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  const organizationId = cookieStore.get("organization_id")?.value;

  const results = await Promise.allSettled([
    token ? getUserProfile() : Promise.resolve(null),
    token ? getProperties(organizationId) : Promise.resolve([]),
    getAllTenants(),
  ]);
  const dataErrorMessages = getSettledErrorMessages(results);

  const profile = results[0].status === "fulfilled" ? results[0].value : null;
  const rawTenants = results[2].status === "fulfilled" ? results[2].value : null;

  // Ensure robust unwrapping: array or { data: [...] }
  const tenantsList = Array.isArray(rawTenants?.data)
    ? rawTenants.data
    : Array.isArray(rawTenants) && rawTenants.length > 0
      ? rawTenants
      : SAMPLE_TENANTS;

  // Stats calculation aligned with the sample dataset schema
  const totalTenants = tenantsList.length;
  const activeTenants = tenantsList.filter(
    (t) => (t.status || "").toUpperCase() === "ACTIVE"
  ).length;
  const verifiedIdTenants = tenantsList.filter(
    (t) => Boolean(t.identification?.number || t.idNumber)
  ).length;
  const employedTenants = tenantsList.filter((t) => {
    const emp = t.employmentInformation || t.employmentInfo || {};
    return Boolean(emp.employer || emp.jobTitle || t.occupation);
  }).length;

  const today = new Date().toLocaleDateString("en-NG", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const heroStats = [
    {
      label: "Total Tenants",
      value: totalTenants,
      hint: "Registered tenants",
    },
    {
      label: "Active Tenancies",
      value: activeTenants,
      hint: "Current active records",
    },
    {
      label: "Verified ID",
      value: verifiedIdTenants,
      hint: "Valid document on file",
    },
    {
      label: "Employed",
      value: employedTenants,
      hint: "With verified occupation",
    },
  ];

  return (
    <div className="space-y-8 p-2">
      {dataErrorMessages.length > 0 ? (
        <DataErrorNotice messages={dataErrorMessages} />
      ) : null}

      {/* Hero band style header matching properties & organizations */}
      <HeroBand
        tagline={`Tenant Console · ${today}`}
        title="Tenants"
        description="Your rental directory at a glance — view registered tenants, government-issued IDs, employment details, and occupancy."
        stats={heroStats}
      />

      {/* Tenant Directory Manager */}
      <TenantsManager
        tenants={tenantsList}
        basePath="/dashboard/property-owner/tenants"
        canManage={false}
      />
    </div>
  );
}

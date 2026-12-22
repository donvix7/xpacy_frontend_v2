import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import AppHeader from "@/app/_components/AppHeader";
import Footer from "@/app/_components/Footer";
import FacilityManagementClient from "./FacilityManagementClient";
import {
  filterPropertiesByOrganization,
  getManagedProperties,
  getMyProperties,
  getMyRentedProperties,
  getProperties,
  getPublicOrganizationById,
} from "@/app/_lib/data-services";
import { isValidOrganizationId } from "@/app/_lib/public-navigation";

export const metadata = {
  title: "Facility Management Services | Xpacy",
  description:
    "Comprehensive facility management for your property. Book plumbing, cleaning, electrical repairs, pest control, and more.",
};

function dedupeProperties(lists) {
  const seen = new Set();
  const merged = [];
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const id = String(item.id || item._id || "").trim();
      if (!id || seen.has(id)) continue;
      seen.add(id);
      merged.push(item);
    }
  }
  return merged;
}

export default async function Page({ searchParams }) {
  const [params, cookieStore] = await Promise.all([searchParams, cookies()]);
  const hasOrgId = isValidOrganizationId(params?.organizationId);
  const organizationId = hasOrgId ? params.organizationId.trim() : "";
  const isAuthenticated = Boolean(cookieStore.get("token")?.value);

  let organization = null;
  let properties = [];

  if (hasOrgId) {
    const [orgResult, propertyResult] = await Promise.all([
      getPublicOrganizationById(organizationId),
      getProperties({ organizationId, limit: 50 }),
    ]);
    if (!orgResult) notFound();
    organization = orgResult;
    properties = filterPropertiesByOrganization(
      propertyResult?.[0],
      organizationId
    );
  } else if (isAuthenticated) {
    const settled = await Promise.allSettled([
      getMyProperties(),
      getManagedProperties(),
      getMyRentedProperties(),
      getProperties({ limit: 50 }),
    ]);
    properties = dedupeProperties([
      settled[0].status === "fulfilled" ? settled[0].value : [],
      settled[1].status === "fulfilled" ? settled[1].value : [],
      settled[2].status === "fulfilled" ? settled[2].value : [],
      settled[3].status === "fulfilled"
        ? Array.isArray(settled[3].value?.[0])
          ? settled[3].value[0]
          : settled[3].value
        : [],
    ]);
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <AppHeader />
      <FacilityManagementClient
        organization={organization}
        organizationId={organizationId}
        properties={properties}
      />
      <Footer />
    </div>
  );
}

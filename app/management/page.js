import { notFound } from "next/navigation";
import AppHeader from "@/app/_components/AppHeader";
import Footer from "@/app/_components/Footer";
import FacilityManagementClient from "./FacilityManagementClient";
import {
  filterPropertiesByOrganization,
  getProperties,
  getPublicOrganizationById,
} from "@/app/_lib/data-services";
import { isValidOrganizationId } from "@/app/_lib/public-navigation";

export const metadata = {
  title: "Facility Management Services | Xpacy",
  description:
    "Comprehensive facility management for your property. Book plumbing, cleaning, electrical repairs, pest control, and more.",
};

export default async function Page({ searchParams }) {
  const params = await searchParams;
  const hasOrgId = isValidOrganizationId(params?.organizationId);
  const organizationId = hasOrgId ? params.organizationId.trim() : "";

  let organization = null;
  let properties = [];

  if (hasOrgId) {
    const [orgResult, propertyResult] = await Promise.all([
      getPublicOrganizationById(organizationId),
      getProperties({ organizationId, limit: 20 }),
    ]);
    if (!orgResult) notFound();
    organization = orgResult;
    properties = filterPropertiesByOrganization(
      propertyResult?.[0],
      organizationId
    );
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

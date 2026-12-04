import { cookies } from "next/headers";
import Link from "next/link";
import AppHeader from "@/app/_components/AppHeader";
import Footer from "@/app/_components/Footer";
import ListingInsightsClient from "./ListingInsightsClient";
import {
  filterPropertiesByOrganization,
  getActiveOrganizationRole,
  getListingById,
  getManagedProperties,
  getMyProperties,
  getMyRentedProperties,
  getOrganizationById,
  getOrganizationProperties,
  getPublicOrganizationById,
} from "@/app/_lib/data-services";
import { isValidOrganizationId } from "@/app/_lib/public-navigation";
import { resolveMediaUrl } from "@/app/_lib/media-url";
import EmptyState from "@/app/_components/EmptyState";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import { getSettledErrorMessages } from "@/app/_lib/api-error";

export const metadata = {
  title: "Listing Statistics & Insights",
  description: "Explore published listing performance, demand trends, and pricing insights.",
};

function toListingArray(payload) {
  if (Array.isArray(payload)) return payload;
  for (const candidate of [
    payload?.listings,
    payload?.records,
    payload?.results,
    payload?.items,
    payload?.data,
    payload?.data?.listings,
    payload?.data?.records,
    payload?.data?.results,
    payload?.data?.items,
  ]) {
    if (Array.isArray(candidate)) return candidate;
  }
  return payload &&
    typeof payload === "object" &&
    (payload.id || payload._id || payload.title || payload.listingType)
    ? [payload]
    : [];
}

function isPublishedListing(listing) {
  return String(listing?.status || "").trim().toUpperCase() === "PUBLISHED";
}

function normalizeRole(role) {
  return String(role || "").trim().toLowerCase().replace(/[\s_-]/g, "");
}

function resolveListingImages(property, listing) {
  const urls = [];
  const pushUrl = (raw) => {
    const val = typeof raw === "string" ? raw : raw?.url || raw?.image_url || "";
    const trimmed = String(val || "").trim();
    if (!trimmed) return;
    if (trimmed.startsWith("/")) {
      urls.push(resolveMediaUrl(trimmed));
    } else if (/^https?:\/\//i.test(trimmed)) {
      urls.push(trimmed);
    } else {
      urls.push(`https://app.xpacy.com/src/upload/properties/${trimmed}`);
    }
  };

  if (Array.isArray(property?.media)) {
    for (const item of property.media) pushUrl(item);
  }
  if (property?.coverImage) pushUrl(property.coverImage);
  if (Array.isArray(property?.images)) {
    for (const img of property.images) pushUrl(img);
  }
  if (listing?.image) pushUrl(listing.image);

  return urls;
}

export default async function ListingStatisticsPage({ searchParams }) {
  const params = (await searchParams) || {};
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  const userRole = normalizeRole(cookieStore.get("userRole")?.value);
  let organizationRole = normalizeRole(cookieStore.get("organizationRole")?.value);
  if (!organizationRole && token) {
    organizationRole = normalizeRole(
      await getActiveOrganizationRole().catch(() => "")
    );
  }

  const allowedRoles = new Set([
    "propertyowner",
    "owner",
    "organizationowner",
    "organizationadmin",
    "organizationadministrator",
    "orgadmin",
    "facilitymanager",
    "propertymanager",
    "admin",
    "administrator",
    "superadmin",
  ]);
  const isAllowedRole =
    allowedRoles.has(userRole) || allowedRoles.has(organizationRole);

  if (!token || !isAllowedRole) {
    return (
      <div>
        <AppHeader />
        <div className="p-3 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
          <EmptyState message="Only property owners, property managers, and facility managers can view listing statistics." />
        </div>
        <Footer />
      </div>
    );
  }

  // Resolve organizationId from URL query params OR signed-in organization cookie (matching /listings)
  const rawQueryOrgId = params?.organizationId || params?.orgId;
  const organizationIdFromQuery =
    typeof rawQueryOrgId === "string"
      ? rawQueryOrgId.trim()
      : Array.isArray(rawQueryOrgId)
        ? String(rawQueryOrgId[0] || "").trim()
        : "";
  const cookieOrganizationId = String(
    cookieStore.get("organizationId")?.value ||
      cookieStore.get("organization_id")?.value ||
      ""
  ).trim();
  const organizationId = organizationIdFromQuery || cookieOrganizationId || "";
  const hasValidOrgId = isValidOrganizationId(organizationId);
  const backToListingsHref = hasValidOrgId
    ? `/listings?organizationId=${encodeURIComponent(organizationId)}`
    : "/listings";

  if (!hasValidOrgId) {
    return (
      <div>
        <AppHeader />
        <div className="p-3 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
          <div className="flex flex-col gap-4 border-b border-primary-100 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-primary">
                Listing Statistics
              </h1>
              <p className="mt-1 text-sm text-gray-500">
                Organization insights for your published property listings.
              </p>
            </div>
            <Link
              href={backToListingsHref}
              className="inline-flex w-fit items-center rounded-lg border border-primary px-4 py-2.5 text-sm font-bold text-primary transition hover:bg-primary-50"
            >
              Back to Listings
            </Link>
          </div>
          <EmptyState message="Must be invited or belong to an organization to view statistics" />
        </div>
        <Footer />
      </div>
    );
  }

  const results = await Promise.allSettled([
    getOrganizationProperties(organizationId),
    getMyProperties().catch(() => []),
    getManagedProperties().catch(() => []),
    getMyRentedProperties().catch(() => []),
    getPublicOrganizationById(organizationId).catch(() => null),
  ]);
  const dataErrorMessages = getSettledErrorMessages(results.slice(0, 1));

  const orgProperties =
    results[0].status === "fulfilled" && Array.isArray(results[0].value)
      ? results[0].value
      : [];
  const allUserProperties = [
    ...(results[1].status === "fulfilled" && Array.isArray(results[1].value)
      ? results[1].value
      : []),
    ...(results[2].status === "fulfilled" && Array.isArray(results[2].value)
      ? results[2].value
      : []),
    ...(results[3].status === "fulfilled" && Array.isArray(results[3].value)
      ? results[3].value
      : []),
  ];

  let organization =
    results[4].status === "fulfilled" ? results[4].value : null;
  if (!organization && token) {
    try {
      const orgRes = await getOrganizationById(organizationId);
      organization = orgRes?.organization || orgRes?.data || orgRes || null;
    } catch {
      organization = null;
    }
  }

  const scopedFromUser = filterPropertiesByOrganization(
    allUserProperties,
    organizationId
  );
  const mergedProperties = [...orgProperties, ...scopedFromUser];
  const seenPropIds = new Set();
  const uniqueProperties = mergedProperties.filter((property) => {
    const propId = String(
      property?.id || property?._id || property?.propertyId || ""
    ).trim();
    if (!propId || seenPropIds.has(propId)) return false;
    seenPropIds.add(propId);
    return true;
  });

  const listingsByProperty = await Promise.all(
    uniqueProperties.map(async (property) => {
      const propertyId = String(
        property.id || property._id || property.propertyId
      ).trim();
      if (!propertyId) return [];
      try {
        const fetched = await getListingById(propertyId, token);
        return toListingArray(fetched)
          .filter(isPublishedListing)
          .map((listing) => ({
            ...listing,
            property: {
              ...property,
              ...(listing.property &&
              typeof listing.property === "object" &&
              !Array.isArray(listing.property)
                ? listing.property
                : {}),
            },
            propertyId: listing.propertyId || propertyId,
          }));
      } catch {
        return [];
      }
    })
  );

  const seenListingIds = new Set();
  const publishedListings = listingsByProperty.flat().filter((listing) => {
    const lid = String(listing?.id || listing?._id || "").trim();
    if (lid && seenListingIds.has(lid)) return false;
    if (lid) seenListingIds.add(lid);
    return true;
  });

  const statistics = publishedListings.map((listing) => {
    const property = listing.property || {};
    const location = listing.location;
    return {
      ...listing,
      listing_title: listing.title || listing.name || "Untitled listing",
      property_name:
        property.property_name ||
        property.name ||
        property.title ||
        listing.title ||
        "Untitled property",
      property_type:
        property.property_type ||
        property.propertyType ||
        property.type ||
        listing.unit?.unitType ||
        "Other",
      listing_type:
        listing.listingType ||
        listing.listing_type ||
        listing.category ||
        "Other",
      property_status:
        listing.status ||
        property.status ||
        property.property_status ||
        "PUBLISHED",
      property_price: listing.price ?? property.property_price ?? property.price,
      views: Number(listing.views ?? property.views) || 0,
      enquiries:
        Number(
          listing.enquiries ??
            listing.inquiries ??
            listing.enquiry_count ??
            property.enquiries ??
            property.inquiries
        ) || 0,
      contactedCount:
        Number(
          listing.contactedCount ??
            listing.contacted_count ??
            property.contactedCount ??
            property.contacted_count
        ) || 0,
      city:
        (typeof location === "object" ? location?.city : null) ||
        property.city ||
        listing.city,
      state:
        (typeof location === "object" ? location?.state : null) ||
        property.state ||
        listing.state,
      address:
        (typeof location === "string" ? location : location?.address) ||
        property.address ||
        listing.address,
      images: resolveListingImages(property, listing),
    };
  });

  const orgName =
    organization?.name || organization?.organizationName || "";

  return (
    <div>
      <AppHeader />
      <div className="p-3 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
        {dataErrorMessages.length > 0 ? (
          <DataErrorNotice messages={dataErrorMessages} />
        ) : null}

        <div className="flex flex-col gap-4 border-b border-primary-100 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-primary">
              {orgName ? `${orgName} Listing Statistics` : "Listing Statistics"}
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Performance metrics, demand trends, and pricing insights for published listings.
            </p>
          </div>
          <Link
            href={backToListingsHref}
            className="inline-flex w-fit items-center rounded-lg border border-primary px-4 py-2.5 text-sm font-bold text-primary transition hover:bg-primary-50"
          >
            Back to Listings
          </Link>
        </div>

        <ListingInsightsClient listings={statistics} />
      </div>
      <Footer />
    </div>
  );
}

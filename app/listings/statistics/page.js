import { cookies } from "next/headers";
import Link from "next/link";
import { ChevronLeft, Plus } from "lucide-react";
import AppHeader from "@/app/_components/AppHeader";
import Footer from "@/app/_components/Footer";
import HeroBand from "@/app/_components/HeroBand";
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
import { formatCurrency } from "@/app/_lib/utils";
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

  const today = new Date().toLocaleDateString("en-NG", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  if (!hasValidOrgId) {
    return (
      <div className="flex min-h-screen flex-col bg-canvas text-ink">
        <AppHeader />
        <div className="mx-auto w-full max-w-7xl flex-1 space-y-8 p-3 sm:p-6 lg:p-8">
          <Link
            href={backToListingsHref}
            className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-mute transition-colors hover:text-primary"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to listings
          </Link>

          <HeroBand
            tagline={`Analytics console · ${today}`}
            title="Listing Statistics"
            description="Organization insights for your published property listings."
            actions={
              <Link
                href={backToListingsHref}
                className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-4 py-2.5 text-[13px] font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/20"
              >
                Back to listings
              </Link>
            }
          />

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

  const totalViews = statistics.reduce(
    (sum, item) => sum + (Number(item.views) || 0),
    0
  );
  const totalEnquiries = statistics.reduce(
    (sum, item) => sum + (Number(item.enquiries) || 0),
    0
  );
  const conversionRate =
    totalViews > 0 ? Math.round((totalEnquiries / totalViews) * 100) : 0;
  const pricedListings = statistics.filter(
    (item) => Number(item.property_price) > 0
  );
  const avgPrice =
    pricedListings.length > 0
      ? Math.round(
          pricedListings.reduce(
            (sum, item) => sum + Number(item.property_price),
            0
          ) / pricedListings.length
        )
      : 0;

  const heroStats = [
    {
      label: "Published Listings",
      value: statistics.length,
      hint: `Across ${uniqueProperties.length} ${uniqueProperties.length === 1 ? "property" : "properties"}`,
    },
    {
      label: "Total Views",
      value: totalViews,
      hint: "Listing impressions",
    },
    {
      label: "Enquiries",
      value: totalEnquiries,
      hint: `${conversionRate}% view-to-enquiry`,
    },
    {
      label: "Avg. Price",
      value: avgPrice > 0 ? formatCurrency(avgPrice) : "—",
      hint: "Published listings",
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <AppHeader />
      <div className="mx-auto w-full max-w-7xl flex-1 space-y-8 p-3 sm:p-6 lg:p-8">
        {dataErrorMessages.length > 0 ? (
          <DataErrorNotice messages={dataErrorMessages} />
        ) : null}

        <Link
          href={backToListingsHref}
          className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-mute transition-colors hover:text-primary"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to listings
        </Link>

        <HeroBand
          tagline={`Analytics console · ${today}`}
          title={orgName ? `${orgName} Listing Statistics` : "Listing Statistics"}
          description="Performance metrics, demand trends, and pricing insights for published listings."
          badge={
            <Link
              href={`/admin/add-new-listing?returnTo=${encodeURIComponent(
                hasValidOrgId
                  ? `/listings/statistics?organizationId=${encodeURIComponent(organizationId)}`
                  : "/listings/statistics"
              )}`}
              className="inline-flex items-center gap-2 rounded-lg bg-white/95 px-4 py-2.5 text-[13px] font-semibold text-side transition-colors hover:bg-white"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add listing
            </Link>
          }
          stats={heroStats}
        />

        <ListingInsightsClient listings={statistics} />
      </div>
      <Footer />
    </div>
  );
}

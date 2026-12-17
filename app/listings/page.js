import { cookies } from "next/headers";
import {
  filterPropertiesByOrganization,
  getOrganizationById,
  getOrganizationProperties,
  getListingById,
  getAllMedia,
  getPublicOrganizationById,
  getMyProperties,
  getManagedProperties,
  getMyRentedProperties,
} from "@/app/_lib/data-services";
import AdminListingsClient from "./AdminListingsClient";
import AppHeader from "../_components/AppHeader";
import { isValidOrganizationId } from "../_lib/public-navigation";
import { notFound } from "next/navigation";
import Footer from "../_components/Footer";
import DataErrorNotice from "../_components/DataErrorNotice";
import { getSettledErrorMessages } from "../_lib/api-error";

export const metadata = {
  title: "Explore Organization Properties & Listings",
  description: "Browse all properties and listings for this organization.",
};

function toListingArray(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.listings)) return payload.listings;
  if (Array.isArray(payload?.records)) return payload.records;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.listings)) return payload.data.listings;
  if (Array.isArray(payload?.data?.records)) return payload.data.records;
  if (Array.isArray(payload?.data?.results)) return payload.data.results;
  if (Array.isArray(payload?.data?.items)) return payload.data.items;
  if (
    payload &&
    typeof payload === "object" &&
    (payload.id || payload._id || payload.title || payload.listingType)
  ) {
    return [payload];
  }
  return [];
}

function isPublishedListing(listing) {
  return String(listing?.status || "").trim().toUpperCase() === "PUBLISHED";
}

export default async function AdminListingsPage({ searchParams }) {
  const params = (await searchParams) || {};
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  // 1. Resolve organizationId from URL query params OR signed-in organization cookie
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

  // 2. Fetch organization details + property sources in parallel
  const hasValidOrgId = isValidOrganizationId(organizationId);

  const results = await Promise.allSettled([
    hasValidOrgId ? getOrganizationProperties(organizationId) : Promise.resolve([]),
    token ? getMyProperties().catch(() => []) : Promise.resolve([]),
    token ? getManagedProperties().catch(() => []) : Promise.resolve([]),
    token ? getMyRentedProperties().catch(() => []) : Promise.resolve([]),
    hasValidOrgId
      ? getPublicOrganizationById(organizationId).catch(() => null)
      : Promise.resolve(null),
  ]);

  const dataErrorMessages = getSettledErrorMessages(results.slice(0, 1));

  const orgProperties =
    results[0].status === "fulfilled" && Array.isArray(results[0].value)
      ? results[0].value
      : [];
  const myProperties =
    results[1].status === "fulfilled" && Array.isArray(results[1].value)
      ? results[1].value
      : [];
  const managedProperties =
    results[2].status === "fulfilled" && Array.isArray(results[2].value)
      ? results[2].value
      : [];
  const rentedProperties =
    results[3].status === "fulfilled" && Array.isArray(results[3].value)
      ? results[3].value
      : [];

  let organization =
    results[4].status === "fulfilled" ? results[4].value : null;

  if (hasValidOrgId && !organization && token) {
    try {
      const orgRes = await getOrganizationById(organizationId);
      organization = orgRes?.organization || orgRes?.data || orgRes || null;
    } catch {
      organization = null;
    }
  }

  if (organizationIdFromQuery && hasValidOrgId && !organization && orgProperties.length === 0) {
    notFound();
  }

  const allUserProperties = [
    ...myProperties,
    ...managedProperties,
    ...rentedProperties,
  ];

  let uniqueProperties = [];

  if (hasValidOrgId) {
    const scopedFromUser = filterPropertiesByOrganization(
      allUserProperties,
      organizationId
    );
    const merged = [...orgProperties, ...scopedFromUser];
    const seenIds = new Set();
    uniqueProperties = merged.filter((property) => {
      const propId = String(
        property?.id || property?._id || property?.propertyId || ""
      ).trim();
      if (!propId || seenIds.has(propId)) return false;
      seenIds.add(propId);
      return true;
    });
  } else {
    const seenIds = new Set();
    uniqueProperties = allUserProperties.filter((property) => {
      const propId = String(
        property?.id || property?._id || property?.propertyId || ""
      ).trim();
      if (!propId || seenIds.has(propId)) return false;
      seenIds.add(propId);
      return true;
    });
  }

  let listings = [];

  if (uniqueProperties.length > 0) {
    try {
      const itemsByProperty = await Promise.all(
        uniqueProperties.map(async (property) => {
          const propertyId = String(
            property.id || property._id || property.propertyId
          ).trim();

          try {
            const [fetchedListings, fetchedMedia] = await Promise.all([
              getListingById(propertyId, token),
              getAllMedia(propertyId).catch(() => []),
            ]);
            const propertyMedia = Array.isArray(fetchedMedia) ? fetchedMedia : [];
            const publishedListings = toListingArray(fetchedListings).filter(
              isPublishedListing
            );

            return publishedListings.map((listing) => {
              const listingUnitId = String(
                listing.unitId || listing.unit?.id || listing.unit?._id || ""
              ).trim();
              const unitSpecificMedia = listingUnitId
                ? propertyMedia.filter(
                    (m) => String(m?.unitId || m?.unit?.id || "").trim() === listingUnitId
                  )
                : [];
              const otherPropertyMedia = listingUnitId
                ? propertyMedia.filter(
                    (m) => String(m?.unitId || m?.unit?.id || "").trim() !== listingUnitId
                  )
                : propertyMedia;
              const combinedMedia = [
                ...unitSpecificMedia,
                ...(Array.isArray(listing.media) ? listing.media : []),
                ...(Array.isArray(listing.unit?.media) ? listing.unit.media : []),
                ...otherPropertyMedia,
              ];

              return {
                ...listing,
                media: combinedMedia,
                property: {
                  ...property,
                  ...(listing.property &&
                  typeof listing.property === "object" &&
                  !Array.isArray(listing.property)
                    ? listing.property
                    : {}),
                  media: [
                    ...(Array.isArray(listing.property?.media)
                      ? listing.property.media
                      : []),
                    ...(Array.isArray(property.media) ? property.media : []),
                    ...propertyMedia,
                  ],
                },
                propertyId: listing.propertyId || propertyId,
              };
            });
          } catch {
            return [];
          }
        })
      );

      const seenListingIds = new Set();
      listings = itemsByProperty.flat().filter((listing) => {
        const lid = String(listing?.id || listing?._id || "").trim();
        if (lid && seenListingIds.has(lid)) return false;
        if (lid) seenListingIds.add(lid);
        return true;
      });
    } catch (error) {
      console.warn(
        "Failed to load published listings for listings page:",
        error
      );
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <AppHeader />
      {dataErrorMessages.length > 0 ? (
        <div className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 lg:px-8">
          <DataErrorNotice messages={dataErrorMessages} />
        </div>
      ) : null}
      <AdminListingsClient
        listings={listings}
        organization={organization}
        organizationId={organizationId}
      />
      <Footer />
    </div>
  );
}

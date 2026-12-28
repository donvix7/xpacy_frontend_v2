import { cookies } from "next/headers";
import {
  getAllMedia,
  getOrganizationById,
  getPublicListingsForProperty,
  getPublicOrganizationById,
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

  // 2. Fetch published listings directly + organization details in parallel
  const hasValidOrgId = isValidOrganizationId(organizationId);

  const results = await Promise.allSettled([
    getPublicListingsForProperty(),
    hasValidOrgId
      ? getPublicOrganizationById(organizationId).catch(() => null)
      : Promise.resolve(null),
  ]);

  const dataErrorMessages = getSettledErrorMessages(results.slice(0, 1));

  const listingsPayload =
    results[0].status === "fulfilled" ? results[0].value : null;
  let organization =
    results[1].status === "fulfilled" ? results[1].value : null;

  if (hasValidOrgId && !organization && token) {
    try {
      const orgRes = await getOrganizationById(organizationId);
      organization = orgRes?.organization || orgRes?.data || orgRes || null;
    } catch {
      organization = null;
    }
  }

  const rawListings = toListingArray(
    listingsPayload?.listings ?? listingsPayload
  );
  const publishedListings = rawListings.filter(isPublishedListing);

  const scopedListings =
    organizationIdFromQuery && hasValidOrgId
      ? publishedListings.filter((listing) => {
          const listingOrgId =
            listing?.organizationId ||
            listing?.organization_id ||
            listing?.organization?.id ||
            listing?.organization?._id ||
            listing?.property?.organizationId ||
            listing?.property?.organization_id ||
            listing?.property?.organization?.id ||
            listing?.property?.organization?._id ||
            "";
          return String(listingOrgId).trim() === organizationIdFromQuery;
        })
      : publishedListings;

  if (
    organizationIdFromQuery &&
    hasValidOrgId &&
    !organization &&
    scopedListings.length === 0
  ) {
    notFound();
  }

  const seenListingIds = new Set();
  const baseListings = scopedListings.filter((listing) => {
    const lid = String(listing?.id || listing?._id || "").trim();
    if (lid && seenListingIds.has(lid)) return false;
    if (lid) seenListingIds.add(lid);
    return true;
  });

  // Enrich media only for published listings that don't already include images
  const propertyIdsNeedingMedia = [
    ...new Set(
      baseListings
        .filter((listing) => {
          const hasListingMedia =
            Array.isArray(listing?.media) && listing.media.length > 0;
          const hasUnitMedia =
            Array.isArray(listing?.unit?.media) && listing.unit.media.length > 0;
          const hasDirectImage = Boolean(listing?.image || listing?.coverImage);
          return !hasListingMedia && !hasUnitMedia && !hasDirectImage;
        })
        .map((listing) =>
          String(
            listing?.propertyId ||
              listing?.property_id ||
              listing?.property?.id ||
              listing?.unit?.propertyId ||
              ""
          ).trim()
        )
        .filter(Boolean)
    ),
  ];

  const mediaByPropertyId = new Map();
  if (propertyIdsNeedingMedia.length > 0) {
    const mediaResults = await Promise.allSettled(
      propertyIdsNeedingMedia.map((propId) => getAllMedia(propId).catch(() => []))
    );
    propertyIdsNeedingMedia.forEach((propId, index) => {
      const result = mediaResults[index];
      const items =
        result.status === "fulfilled" && Array.isArray(result.value)
          ? result.value
          : [];
      mediaByPropertyId.set(propId, items);
    });
  }

  const listings = baseListings.map((listing) => {
    const propId = String(
      listing?.propertyId ||
        listing?.property_id ||
        listing?.property?.id ||
        listing?.unit?.propertyId ||
        ""
    ).trim();
    const fetchedPropertyMedia = mediaByPropertyId.get(propId) || [];
    if (fetchedPropertyMedia.length === 0) return listing;

    const listingUnitId = String(
      listing?.unitId || listing?.unit?.id || listing?.unit?._id || ""
    ).trim();
    const unitSpecificMedia = listingUnitId
      ? fetchedPropertyMedia.filter(
          (m) => String(m?.unitId || m?.unit?.id || "").trim() === listingUnitId
        )
      : [];
    const otherPropertyMedia = listingUnitId
      ? fetchedPropertyMedia.filter(
          (m) => String(m?.unitId || m?.unit?.id || "").trim() !== listingUnitId
        )
      : fetchedPropertyMedia;

    return {
      ...listing,
      media: [
        ...unitSpecificMedia,
        ...(Array.isArray(listing?.media) ? listing.media : []),
        ...(Array.isArray(listing?.unit?.media) ? listing.unit.media : []),
        ...otherPropertyMedia,
      ],
    };
  });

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

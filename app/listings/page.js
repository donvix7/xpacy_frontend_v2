import { cookies } from "next/headers";
import {
  getAllMedia,
  getAllMediaForListing,
  getAllPublicListings,
  getOrganizationById,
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

  const rawPage = Array.isArray(params?.page) ? params.page[0] : params?.page;
  const rawLimit = Array.isArray(params?.limit) ? params.limit[0] : params?.limit;
  const currentPage = Math.max(1, Math.floor(Number(rawPage) || 1));
  const pageLimit = Math.min(100, Math.max(1, Math.floor(Number(rawLimit) || 20)));

  const results = await Promise.allSettled([
    getAllPublicListings({
      page: currentPage,
      limit: pageLimit,
      sortBy: "createdAt",
      sortOrder: "desc",
    }),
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
  const mediaTargetsMap = new Map();
  for (const listing of baseListings) {
    const hasListingMedia =
      Array.isArray(listing?.media) && listing.media.length > 0;
    const hasUnitMedia =
      Array.isArray(listing?.unit?.media) && listing.unit.media.length > 0;
    const hasDirectImage = Boolean(listing?.image || listing?.coverImage);
    if (hasListingMedia || hasUnitMedia || hasDirectImage) continue;

    const propId = String(
      listing?.propertyId ||
        listing?.property_id ||
        listing?.property?.id ||
        listing?.unit?.propertyId ||
        ""
    ).trim();
    if (!propId) continue;

    const listingUnitId = String(
      listing?.unitId || listing?.unit?.id || listing?.unit?._id || ""
    ).trim();
    const targetKey = `${propId}::${listingUnitId}`;
    if (!mediaTargetsMap.has(targetKey)) {
      mediaTargetsMap.set(targetKey, { propId, unitId: listingUnitId });
    }
  }

  const mediaTargets = Array.from(mediaTargetsMap.entries());
  const mediaByTargetKey = new Map();
  if (mediaTargets.length > 0) {
    const mediaResults = await Promise.allSettled(
      mediaTargets.map(([, { propId, unitId }]) =>
        unitId
          ? getAllMediaForListing(propId, unitId).catch(() => [])
          : getAllMedia(propId).catch(() => [])
      )
    );
    mediaTargets.forEach(([targetKey], index) => {
      const result = mediaResults[index];
      const items =
        result.status === "fulfilled" && Array.isArray(result.value)
          ? result.value
          : [];
      mediaByTargetKey.set(targetKey, items);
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
    const listingUnitId = String(
      listing?.unitId || listing?.unit?.id || listing?.unit?._id || ""
    ).trim();
    const fetchedMedia = mediaByTargetKey.get(`${propId}::${listingUnitId}`) || [];
    if (fetchedMedia.length === 0) return listing;

    const getMediaUnitId = (m) =>
      String(m?.unitId || m?.unit_id || m?.unit?.id || m?.unit?._id || "").trim();

    if (listingUnitId) {
      const unitSpecificMedia = fetchedMedia.filter(
        (m) => getMediaUnitId(m) === listingUnitId
      );
      return {
        ...listing,
        media: [
          ...unitSpecificMedia,
          ...(Array.isArray(listing?.media)
            ? listing.media.filter((m) => getMediaUnitId(m) === listingUnitId)
            : []),
          ...(Array.isArray(listing?.unit?.media) ? listing.unit.media : []),
        ],
      };
    }

    return {
      ...listing,
      media: [
        ...fetchedMedia,
        ...(Array.isArray(listing?.media) ? listing.media : []),
        ...(Array.isArray(listing?.unit?.media) ? listing.unit.media : []),
      ],
    };
  });

  const rawMeta = listingsPayload?.meta || null;
  const totalFromMeta = Number(rawMeta?.total);
  const totalPagesFromMeta = Number(rawMeta?.totalPages);
  const pagination = {
    page: Math.max(1, Number(rawMeta?.page) || currentPage),
    limit: Math.max(1, Number(rawMeta?.limit) || pageLimit),
    total:
      Number.isFinite(totalFromMeta) && totalFromMeta >= 0
        ? totalFromMeta
        : listings.length,
    totalPages: Math.max(
      1,
      Number.isFinite(totalPagesFromMeta) && totalPagesFromMeta > 0
        ? totalPagesFromMeta
        : 1
    ),
  };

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
        pagination={pagination}
      />
      <Footer />
    </div>
  );
}

import { fetchScopedDashboardProperties } from "@/app/_lib/dashboard-properties";
import {
  getAllMedia,
  getAllMediaForListing,
  getListingById,
  getPropertyById,
} from "@/app/_lib/data-services";
import { getSettledErrorMessages } from "@/app/_lib/api-error";

function unwrapListingsArray(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.listings)) return payload.listings;
  if (Array.isArray(payload?.items)) return payload.items;
  if (
    payload &&
    typeof payload === "object" &&
    (payload.id || payload._id || payload.title || payload.listingType)
  ) {
    return [payload];
  }
  return [];
}

function getRecordTimestamp(record) {
  const raw = record?.createdAt || record?.publishedAt || record?.updatedAt;
  if (!raw) return 0;
  const ts = new Date(raw).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

function getMediaUnitId(item) {
  return String(
    item?.unitId || item?.unit_id || item?.unit?.id || item?.unit?._id || ""
  ).trim();
}

function enrichListingForProperty(listing, propId, property, unitMedia) {
  const resolvedPropertyId = String(
    listing.propertyId ||
      listing.property?.id ||
      listing.property?._id ||
      propId
  ).trim();

  const listingUnitId = String(
    listing?.unitId || listing?.unit?.id || listing?.unit?._id || ""
  ).trim();
  const safeMedia = Array.isArray(unitMedia) ? unitMedia : [];
  const scopedMedia = listingUnitId
    ? [
        ...safeMedia.filter((m) => getMediaUnitId(m) === listingUnitId),
        ...(Array.isArray(listing?.media)
          ? listing.media.filter((m) => getMediaUnitId(m) === listingUnitId)
          : []),
        ...(Array.isArray(listing?.unit?.media)
          ? listing.unit.media.filter((m) => {
              const uid = getMediaUnitId(m);
              return !uid || uid === listingUnitId;
            })
          : []),
      ]
    : [
        ...safeMedia,
        ...(Array.isArray(listing?.media) ? listing.media : []),
        ...(Array.isArray(listing?.unit?.media) ? listing.unit.media : []),
      ];

  return {
    ...listing,
    propertyId: resolvedPropertyId,
    media: scopedMedia,
    ...(listing?.unit && typeof listing.unit === "object"
      ? {
          unit: {
            ...listing.unit,
            media: scopedMedia,
          },
        }
      : {}),
    property: {
      ...(property && typeof property === "object" ? property : {}),
      ...(listing?.property &&
      typeof listing.property === "object" &&
      !Array.isArray(listing.property)
        ? listing.property
        : {}),
    },
  };
}

export async function fetchPropertyDashboardListings({
  propertyId = "",
  token = "",
} = {}) {
  const cleanPropertyId = String(propertyId || "").trim();
  if (!cleanPropertyId) {
    return {
      listings: [],
      property: null,
      errorMessages: [],
    };
  }

  const [listingRes, propertyRes] = await Promise.allSettled([
    getListingById(cleanPropertyId, token, { includeAllStatuses: true }),
    getPropertyById(cleanPropertyId).catch(() => null),
  ]);

  const rawProp = propertyRes.status === "fulfilled" ? propertyRes.value : null;
  const property = rawProp?.data ?? rawProp?.property ?? rawProp ?? null;

  if (listingRes.status !== "fulfilled") {
    return {
      listings: [],
      property:
        property && typeof property === "object" && !Array.isArray(property)
          ? property
          : null,
      errorMessages: getSettledErrorMessages([listingRes]),
    };
  }

  const rawListings = unwrapListingsArray(listingRes.value);
  const validListings = [];
  const seenIds = new Set();

  for (const listing of rawListings) {
    if (!listing || typeof listing !== "object") continue;

    const explicitPropertyId = String(
      listing.propertyId || listing.property?.id || listing.property?._id || ""
    ).trim();
    if (explicitPropertyId && explicitPropertyId !== cleanPropertyId) {
      continue;
    }

    const listingId = String(listing.id || listing._id || "").trim();
    if (listingId) {
      if (seenIds.has(listingId)) continue;
      seenIds.add(listingId);
    }
    validListings.push(listing);
  }

  const uniqueUnitIds = [
    ...new Set(
      validListings.map((listing) =>
        String(
          listing?.unitId || listing?.unit?.id || listing?.unit?._id || ""
        ).trim()
      )
    ),
  ];

  const mediaByUnitId = new Map();
  if (uniqueUnitIds.length > 0) {
    const mediaResults = await Promise.allSettled(
      uniqueUnitIds.map((uid) =>
        uid
          ? getAllMediaForListing(cleanPropertyId, uid).catch(() => [])
          : getAllMedia(cleanPropertyId).catch(() => [])
      )
    );
    uniqueUnitIds.forEach((uid, index) => {
      const res = mediaResults[index];
      mediaByUnitId.set(
        uid,
        res.status === "fulfilled" && Array.isArray(res.value) ? res.value : []
      );
    });
  }

  const listings = validListings
    .map((listing) => {
      const listingUnitId = String(
        listing?.unitId || listing?.unit?.id || listing?.unit?._id || ""
      ).trim();
      const unitMedia = mediaByUnitId.get(listingUnitId) || [];
      return enrichListingForProperty(
        listing,
        cleanPropertyId,
        property,
        unitMedia
      );
    })
    .sort((a, b) => getRecordTimestamp(b) - getRecordTimestamp(a));

  return {
    listings,
    property:
      property && typeof property === "object" && !Array.isArray(property)
        ? property
        : null,
    errorMessages: [],
  };
}

export async function fetchAllDashboardListings({
  fallbackPropertyId = "",
  organizationId = "",
  token = "",
} = {}) {
  const cleanFallbackId = String(fallbackPropertyId || "").trim();
  const cleanOrgId = String(organizationId || "").trim();

  const [scopedRes, fallbackPropRes] = await Promise.allSettled([
    fetchScopedDashboardProperties(cleanOrgId),
    cleanFallbackId
      ? getPropertyById(cleanFallbackId).catch(() => null)
      : Promise.resolve(null),
  ]);

  const propertyMap = new Map();
  const scopedProperties =
    scopedRes.status === "fulfilled" && Array.isArray(scopedRes.value?.properties)
      ? scopedRes.value.properties
      : [];

  for (const prop of scopedProperties) {
    const pid = String(prop?.id || prop?._id || "").trim();
    if (pid && !propertyMap.has(pid)) {
      propertyMap.set(pid, prop);
    }
  }

  if (cleanFallbackId) {
    const rawFallback =
      fallbackPropRes.status === "fulfilled" ? fallbackPropRes.value : null;
    const fallbackProp =
      rawFallback?.data ?? rawFallback?.property ?? rawFallback ?? null;
    if (!propertyMap.has(cleanFallbackId)) {
      propertyMap.set(
        cleanFallbackId,
        fallbackProp && typeof fallbackProp === "object"
          ? fallbackProp
          : { id: cleanFallbackId }
      );
    } else if (fallbackProp && typeof fallbackProp === "object") {
      propertyMap.set(cleanFallbackId, {
        ...propertyMap.get(cleanFallbackId),
        ...fallbackProp,
      });
    }
  }

  const entries = Array.from(propertyMap.entries());
  if (entries.length === 0) {
    return {
      listings: [],
      propertyCount: 0,
      errorMessages: [],
    };
  }

  const perPropertyResults = await Promise.all(
    entries.map(async ([propId, property]) => {
      const settled = await Promise.allSettled([
        getListingById(propId, token, { includeAllStatuses: true }),
        getAllMedia(propId).catch(() => []),
      ]);
      return { propId, property, listingRes: settled[0], mediaRes: settled[1] };
    })
  );

  const listingsMap = new Map();
  const failedListingResults = [];

  for (const { propId, property, listingRes, mediaRes } of perPropertyResults) {
    if (listingRes.status !== "fulfilled") {
      failedListingResults.push(listingRes);
      continue;
    }

    const rawListings = unwrapListingsArray(listingRes.value);
    const propertyMedia =
      mediaRes.status === "fulfilled" && Array.isArray(mediaRes.value)
        ? mediaRes.value
        : [];

    for (const listing of rawListings) {
      if (!listing || typeof listing !== "object") continue;
      const listingId = String(listing.id || listing._id || "").trim();
      if (listingId && listingsMap.has(listingId)) continue;

      const resolvedPropertyId = String(
        listing.propertyId ||
          listing.property?.id ||
          listing.property?._id ||
          propId
      ).trim();

      const listingUnitId = String(
        listing?.unitId || listing?.unit?.id || listing?.unit?._id || ""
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

      const enriched = {
        ...listing,
        propertyId: resolvedPropertyId,
        media: [
          ...unitSpecificMedia,
          ...(Array.isArray(listing?.media) ? listing.media : []),
          ...(Array.isArray(listing?.unit?.media) ? listing.unit.media : []),
          ...otherPropertyMedia,
        ],
        property: {
          ...(property && typeof property === "object" ? property : {}),
          ...(listing?.property &&
          typeof listing.property === "object" &&
          !Array.isArray(listing.property)
            ? listing.property
            : {}),
          media: [
            ...(Array.isArray(listing?.property?.media)
              ? listing.property.media
              : []),
            ...(Array.isArray(property?.media) ? property.media : []),
            ...propertyMedia,
          ],
        },
      };

      const key =
        listingId || `${resolvedPropertyId}-${listingsMap.size}`;
      listingsMap.set(key, enriched);
    }
  }

  const listings = Array.from(listingsMap.values()).sort(
    (a, b) => getRecordTimestamp(b) - getRecordTimestamp(a)
  );

  const allFailed =
    entries.length > 0 && failedListingResults.length === entries.length;
  const fallbackFailed =
    cleanFallbackId &&
    listings.length === 0 &&
    perPropertyResults.some(
      (r) => r.propId === cleanFallbackId && r.listingRes.status === "rejected"
    );

  const errorMessages =
    allFailed || fallbackFailed
      ? getSettledErrorMessages(failedListingResults.slice(0, 1))
      : [];

  return {
    listings,
    propertyCount: propertyMap.size,
    errorMessages,
  };
}

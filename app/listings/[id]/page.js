import Link from "next/link";
import Image from "next/image";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ChevronLeft,
  Building2,
  MapPin,
  DoorOpen,
  Layers,
  Sofa,
  Calendar,
  Shield,
  Tag,
  Check,
  Sparkles,
  ArrowUpRight,
  Users,
} from "lucide-react";
import { RiHotelBedLine } from "react-icons/ri";
import { LuBath } from "react-icons/lu";
import { FaRegSquare } from "react-icons/fa6";
import AppHeader from "@/app/_components/AppHeader";
import Footer from "@/app/_components/Footer";
import PropertyDetailsHeader from "@/app/_components/PropertyDetailsHeader";
import PropertySavedIcon from "@/app/_components/ProperySavedIcon";
import ListingMediaGallery from "@/app/_components/ListingMediaGallery";
import ListingReviewsSection from "@/app/_components/ListingReviewsSection";
import ListingBookingModal from "@/app/_components/ListingBookingModal";
import VideoLinkPreview from "@/app/_components/VideoLinkPreview";
import {
  getSingleListing,
  getPropertyById,
  getAllUnits,
  getUnitById,
  getUnitReviews,
  getUnitReviewSummary,
  getAllMedia,
  getPublicListingsForProperty,
} from "@/app/_lib/data-services";
import { formatCurrency } from "@/app/_lib/utils";
import {
  DEFAULT_PROPERTY_IMAGE,
  resolvePropertyImage,
} from "@/app/_lib/media-url";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */
function titleCase(value) {
  if (!value) return "—";
  return String(value)
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString("en-NG", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

function formatAvailability(avail) {
  if (!avail) return null;
  if (typeof avail === "string") return avail.trim() || null;
  if (typeof avail === "object" && !Array.isArray(avail)) {
    const entries = Object.entries(avail).filter(
      ([, v]) => v !== undefined && v !== null && v !== ""
    );
    if (!entries.length) return null;
    return entries.map(([k, v]) => ({
      label: titleCase(k.replace(/([A-Z])/g, " $1")),
      value:
        k.toLowerCase().includes("date") || k.toLowerCase().includes("from")
          ? formatDate(v) !== "—"
            ? formatDate(v)
            : String(v)
          : String(v),
    }));
  }
  return null;
}

function normalizeAmenities(amenities) {
  if (!amenities) return [];
  if (Array.isArray(amenities)) {
    return amenities
      .map((a) => (typeof a === "string" ? titleCase(a) : a?.name || null))
      .filter(Boolean);
  }
  if (typeof amenities === "object") {
    return Object.entries(amenities)
      .filter(([, v]) => Boolean(v))
      .map(([k, v]) =>
        typeof v === "string"
          ? `${titleCase(k.replace(/([A-Z])/g, " $1"))}: ${v}`
          : titleCase(k.replace(/([A-Z])/g, " $1"))
      );
  }
  return [];
}

function extractImages(listing, property, unitMedia = [], propertyMedia = []) {
  const sources = [
    ...(Array.isArray(unitMedia) ? unitMedia : []),
    ...(Array.isArray(listing?.media) ? listing.media : []),
    ...(Array.isArray(listing?.unit?.media) ? listing.unit.media : []),
    ...(Array.isArray(listing?.images) ? listing.images : []),
    ...(Array.isArray(property?.media) ? property.media : []),
    ...(Array.isArray(propertyMedia) ? propertyMedia : []),
    ...(Array.isArray(property?.images) ? property.images : []),
  ];
  const urls = sources
    .map((item) => {
      if (!item) return null;
      if (typeof item === "object") {
        const kind = String(
          item.kind || item.mediaType || item?.media?.kind || item?.media?.mediaType || ""
        ).toUpperCase();
        const mime = String(
          item.mimeType ||
            item.mime_type ||
            item?.media?.mimeType ||
            item?.media?.mime_type ||
            ""
        ).toLowerCase();
        if (kind === "VIDEO" || mime.startsWith("video/")) return null;
      }
      const resolved = resolvePropertyImage(item, "");
      if (!resolved || /\.(mp4|mov|webm|m4v|avi|mkv)(\?|#|$)/i.test(resolved)) {
        return null;
      }
      return resolved;
    })
    .filter(Boolean);
  return [...new Set(urls)];
}

/* -------------------------------------------------------------------------- */
/* Metadata                                                                   */
/* -------------------------------------------------------------------------- */
export async function generateMetadata({ params }) {
  const resolved = await params;
  const id = Array.isArray(resolved?.id) ? resolved.id[0] : resolved?.id;
  try {
    const listing = await getSingleListing(id);
    return {
      title: listing?.title ? `${listing.title} | Xpacy Listings` : "Listing | Xpacy",
      description: listing?.description || "View published property listing details.",
    };
  } catch {
    return {
      title: "Listing | Xpacy",
      description: "View published property listing details.",
    };
  }
}

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */
export default async function PublicListingDetailsPage({ params, searchParams }) {
  const resolvedParams = await params;
  const resolvedQuery = await searchParams;
  const id = Array.isArray(resolvedParams?.id)
    ? resolvedParams.id[0]
    : resolvedParams?.id;
  const organizationId =
    typeof resolvedQuery?.organizationId === "string"
      ? resolvedQuery.organizationId.trim()
      : "";

  if (!id) notFound();

  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const isAuthenticated = Boolean(token?.value);
  const userEmail = cookieStore.get("userEmail")?.value || "";
  const currentUserId = cookieStore.get("userId")?.value || "";
  const currentUserName = userEmail
    ? userEmail
        .split("@")[0]
        .replace(/[._-]+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase())
    : isAuthenticated
      ? "You"
      : "Guest";

  let listing = null;
  try {
    listing = await getSingleListing(id);
  } catch {
    listing = null;
  }

  if (!listing || typeof listing !== "object") {
    try {
      const propRes = await getPropertyById(id);
      const prop = propRes?.data ?? propRes?.property ?? propRes ?? null;
      if (prop && typeof prop === "object" && (prop.id || prop._id || prop.name)) {
        listing = {
          id: prop.id || prop._id || id,
          propertyId: prop.id || prop._id || id,
          title: prop.name || prop.property_name || "Property",
          description: prop.description || prop.property_description || "",
          status: prop.status || prop.property_status || "ACTIVE",
          listingType: prop.propertyType || prop.property_type || "RESIDENTIAL",
          price: prop.price ?? prop.property_price ?? null,
          currency: prop.currency || "NGN",
          property: prop,
        };
      }
    } catch {
      listing = null;
    }
  }

  if (!listing || typeof listing !== "object") {
    notFound();
  }

  // Enrich with property if not embedded
  let property = listing.property || null;
  if (!property && listing.propertyId) {
    try {
      const propRes = await getPropertyById(listing.propertyId);
      property = propRes?.data ?? propRes?.property ?? propRes ?? null;
    } catch {
      property = null;
    }
  }

  const unit = listing.unit || null;
  const title = listing.title || property?.name || "Property Listing";
  const kind = String(listing.listingType || listing.listing_type || "RENT").toUpperCase();
  const categoryLabel = kind.includes("SHORT")
    ? "Shortlet"
    : kind === "SALE" || kind === "BUY"
      ? "For Sale"
      : "For Rent";

  const address =
    listing.location ||
    [property?.address, property?.city, property?.state, property?.country]
      .filter(Boolean)
      .join(", ") ||
    "Location available on request";

  const currency = listing.currency || "NGN";
  const priceText =
    listing.price != null ? formatCurrency(listing.price, currency) : "Price on request";
  const depositText =
    listing.deposit != null && Number(listing.deposit) > 0
      ? formatCurrency(listing.deposit, currency)
      : null;
  const maxGuests =
    listing.maxGuests != null && Number(listing.maxGuests) > 0
      ? Number(listing.maxGuests)
      : unit?.maxGuests != null && Number(unit.maxGuests) > 0
        ? Number(unit.maxGuests)
        : null;

  const amenities = normalizeAmenities(listing.amenities);
  const availability = formatAvailability(listing.availability);
  const backHref = organizationId
    ? `/listings?organizationId=${encodeURIComponent(organizationId)}`
    : "/listings";

  const resolvedListingId = listing.id || listing._id || id;
  const resolvedUnitId = listing.unitId || unit?.id || unit?._id || "";
  const resolvedPropertyId =
    listing.propertyId || property?.id || property?._id || unit?.propertyId || "";

  // Fetch all units, listings, and media belonging to this property
  let propertyUnits = Array.isArray(property?.units) ? property.units : [];
  let propertyListings = [];
  let fetchedPropertyMedia = [];
  if (resolvedPropertyId) {
    const [unitsResult, listingsResult, mediaResult] = await Promise.allSettled([
      getAllUnits(resolvedPropertyId),
      getPublicListingsForProperty(resolvedPropertyId),
      getAllMedia(resolvedPropertyId).catch(() => []),
    ]);

    if (unitsResult.status === "fulfilled") {
      const unitsRes = unitsResult.value;
      const fetchedUnits = Array.isArray(unitsRes)
        ? unitsRes
        : Array.isArray(unitsRes?.data)
          ? unitsRes.data
          : [];
      if (fetchedUnits.length > 0) {
        propertyUnits = fetchedUnits;
      }
    }

    if (listingsResult.status === "fulfilled") {
      const fetchedListings = Array.isArray(listingsResult.value?.listings)
        ? listingsResult.value.listings
        : [];
      const seenIds = new Set();
      for (const item of [listing, ...fetchedListings]) {
        const lid = String(item?.id || item?._id || "").trim();
        if (!lid || seenIds.has(lid)) continue;
        seenIds.add(lid);
        propertyListings.push(item);
      }
    } else if (listing?.id || listing?._id) {
      propertyListings = [listing];
    }

    if (mediaResult.status === "fulfilled" && Array.isArray(mediaResult.value)) {
      fetchedPropertyMedia = mediaResult.value;
    }
  } else if (listing?.id || listing?._id) {
    propertyListings = [listing];
  }

  const effectiveUnitId =
    resolvedUnitId || propertyUnits[0]?.id || propertyUnits[0]?._id || "";
  const matchedUnit =
    propertyUnits.find(
      (u) => String(u?.id || u?._id || "").trim() === String(effectiveUnitId).trim()
    ) || null;
  let videoUrl = String(
    unit?.videoUrl ||
      matchedUnit?.videoUrl ||
      listing?.videoUrl ||
      property?.videoUrl ||
      property?.virtual_tour_url ||
      ""
  ).trim();
  if (!videoUrl && effectiveUnitId) {
    try {
      const fetchedUnit = await getUnitById(effectiveUnitId).catch(() => null);
      videoUrl = String(
        fetchedUnit?.data?.videoUrl ||
          fetchedUnit?.unit?.videoUrl ||
          fetchedUnit?.videoUrl ||
          ""
      ).trim();
    } catch {
      videoUrl = "";
    }
  }

  const unitSpecificMedia = resolvedUnitId
    ? fetchedPropertyMedia.filter(
        (m) => String(m?.unitId || m?.unit?.id || "").trim() === String(resolvedUnitId)
      )
    : [];
  const otherPropertyMedia = resolvedUnitId
    ? fetchedPropertyMedia.filter(
        (m) => String(m?.unitId || m?.unit?.id || "").trim() !== String(resolvedUnitId)
      )
    : fetchedPropertyMedia;
  const images = extractImages(
    listing,
    property,
    unitSpecificMedia,
    otherPropertyMedia
  );
  const allListingMedia = [
    ...(Array.isArray(unitSpecificMedia) ? unitSpecificMedia : []),
    ...(Array.isArray(listing?.media) ? listing.media : []),
    ...(Array.isArray(unit?.media) ? unit.media : []),
    ...(Array.isArray(listing?.images) ? listing.images : []),
    ...(Array.isArray(otherPropertyMedia) ? otherPropertyMedia : []),
    ...(Array.isArray(property?.media) ? property.media : []),
    ...(Array.isArray(property?.images) ? property.images : []),
  ].filter(Boolean);

  const [unitReviews, unitReviewSummary] = await Promise.all([
    effectiveUnitId ? getUnitReviews(effectiveUnitId).catch(() => []) : Promise.resolve([]),
    effectiveUnitId ? getUnitReviewSummary(effectiveUnitId).catch(() => null) : Promise.resolve(null),
  ]);

  const bedrooms = unit?.bedrooms ?? property?.total_bedrooms ?? null;
  const bathrooms = unit?.bathrooms ?? property?.total_bathrooms ?? null;
  const sqm = unit?.squareMeters ?? property?.property_square_area ?? null;
  const floor = unit?.floor ?? null;
  const furnished =
    unit?.furnished === true
      ? "Furnished"
      : unit?.furnished === false
        ? "Unfurnished"
        : null;

  return (
    <>
      <AppHeader />
      <main className="flex flex-col px-6 md:px-[7%] pb-16">
        <div className="pt-6">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-gray-500 transition-colors hover:text-primary"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Back to listings
          </Link>
        </div>

        {/* Header matching Shortlet page */}
        <PropertyDetailsHeader
          propertyName={title}
          propertyStatus={categoryLabel}
          propertyAddress={address}
        >
          <PropertySavedIcon propertyId={listing.propertyId || listing.id} />
        </PropertyDetailsHeader>

        {/* Hero Image + Side Media Gallery */}
        <div className="grid min-w-0 grid-cols-1 gap-4 sm:gap-5 md:grid-cols-4 md:gap-6">
          <div className="relative h-[280px] overflow-hidden rounded-2xl border border-line bg-soft sm:h-[360px] md:col-span-3 md:h-[520px]">
            <Image
              fill
              src={images[0] || DEFAULT_PROPERTY_IMAGE}
              unoptimized
              alt={title}
              className="object-cover"
            />
          </div>
          <div className="md:col-span-1 md:h-[520px]">
            <ListingMediaGallery
              media={allListingMedia}
              title={title}
              className="h-full"
            />
          </div>
        </div>

        {/* Main 4-Column Layout matching Shortlet page */}
        <div className="md:grid md:grid-cols-5 gap-12 py-12 flex flex-col">
          {/* Left 3 Columns */}
          <div className="flex min-w-0 flex-col gap-10 md:col-span-3">
            {/* Specification Bar */}
           

            <div className="border-b border-neutral-200" />

            {/* Description */}
            <div className="flex flex-col gap-3">
              <h2 className="text-lg font-semibold text-primary-900 sm:text-[1.375rem]">
                Description
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-gray-700 whitespace-pre-line">
                {listing.description ||
                  property?.description ||
                  "No detailed description provided for this listing yet."}
              </p>
            </div>

            {videoUrl && (
              <>
                <div className="border-b border-neutral-200" />
                <div className="flex flex-col gap-4">
                  <h2 className="text-lg font-semibold text-primary-900 sm:text-[1.375rem]">
                    Video Tour
                  </h2>
                  <VideoLinkPreview url={videoUrl} title={`${title} video tour`} />
                </div>
              </>
            )}

            {/* Units in this Property */}
            <div className="border-b border-neutral-200" />
           

            {/* Amenities */}
            {amenities.length > 0 && (
              <>
                <div className="border-b border-neutral-200" />
                <div className="flex flex-col gap-4">
                  <h2 className="text-lg font-semibold text-primary-900 sm:text-[1.375rem]">
                    Amenities
                  </h2>
                  <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-sm">
                    {amenities.map((label, idx) => (
                      <li
                        key={idx}
                        className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-ink"
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                        <span>{label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}

            {/* Reviews section */}
            <ListingReviewsSection
              unitId={String(effectiveUnitId || "")}
              initialReviews={unitReviews}
              initialSummary={unitReviewSummary}
              isAuthenticated={isAuthenticated}
              currentUserId={currentUserId}
              currentUserEmail={userEmail}
              revalidateTarget={`/listings/${resolvedListingId}`}
              allowCreate={false}
              allowManageAll={false}
              title="Reviews"
            />

            {/* Interactive action bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-card px-5 py-4 shadow-sm">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={backHref}
                  className="inline-flex items-center gap-2 rounded-xl border border-line bg-soft/60 px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-white transition-colors hover:border-primary/40 hover:bg-soft"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  All listings
                </Link>
                <a
                  href="#"
                  className="inline-flex items-center gap-2 rounded-xl bg-primary dark:bg-side-active px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:opacity-90"
                >
                  Back to top
                </a>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {formatDate(listing.publishedAt || listing.createdAt) !== "—"
                  ? `Published ${formatDate(listing.publishedAt || listing.createdAt)}`
                  : categoryLabel}
              </span>
            </div>
          </div>

          {/* Right 1 Column: Sticky Pricing & Action Sidebar */}
          <aside className="md:col-span-2">
            <div className="sticky top-28 space-y-6">
              <div className="space-y-5 rounded-2xl border border-line bg-card p-6 shadow-lg">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
                    <Tag className="h-3.5 w-3.5" />
                    {categoryLabel}
                  </span>
                  <p className="mt-3 font-mono text-2xl font-extrabold text-primary sm:text-3xl">
                    {priceText}
                  </p>
                  <p className="mt-1 text-xs text-mute">
                    {kind.includes("SHORT")
                      ? `Shortlet rate · ${currency} / night`
                      : kind === "SALE" || kind === "BUY"
                        ? `Asking price · ${currency} · Sales team handles inspection`
                        : `Rental price · ${currency} · Agent calls back after booking`}
                  </p>
                </div>

                <div className="space-y-2.5 border-y border-line py-4 text-sm">
                  {depositText && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-mute">
                        <Shield className="h-4 w-4 text-mute" />
                        Deposit
                      </span>
                      <span className="font-mono font-semibold text-ink">
                        {depositText}
                      </span>
                    </div>
                  )}

                  {maxGuests && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-mute">
                        <Users className="h-4 w-4 text-mute" />
                        Max guests
                      </span>
                      <span className="font-medium text-ink">
                        Up to {maxGuests} guest{maxGuests === 1 ? "" : "s"}
                      </span>
                    </div>
                  )}

                  {listing.publishedAt && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-mute">
                        <Calendar className="h-4 w-4 text-mute" />
                        Published
                      </span>
                      <span className="font-medium text-ink">
                        {formatDate(listing.publishedAt)}
                      </span>
                    </div>
                  )}

                  {listing.expiresAt && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-mute">
                        <Calendar className="h-4 w-4 text-mute" />
                        Expires
                      </span>
                      <span className="font-medium text-ink">
                        {formatDate(listing.expiresAt)}
                      </span>
                    </div>
                  )}

                  {Array.isArray(availability) &&
                    availability.map((item) => (
                      <div
                        key={item.label}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="text-mute">{item.label}</span>
                        <span className="font-medium text-ink">
                          {item.value}
                        </span>
                      </div>
                    ))}

                  {typeof availability === "string" && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-mute">Availability</span>
                      <span className="font-medium text-ink">
                        {availability}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2.5">
                  {(() => {
                    const rawAvailableFrom =
                      (listing?.availability &&
                      typeof listing.availability === "object"
                        ? listing.availability.availableFrom ||
                          listing.availability.available_from ||
                          listing.availability.from ||
                          listing.availability.startDate ||
                          listing.availability.start_date
                        : null) ||
                      listing?.availableFrom ||
                      listing?.available_from ||
                      unit?.availableFrom ||
                      unit?.available_from ||
                      property?.availableFrom ||
                      property?.available_from ||
                      null;

                    return (
                      <ListingBookingModal
                        listingId={String(resolvedListingId || "")}
                        unitId={String(effectiveUnitId || "")}
                        propertyId={String(resolvedPropertyId || "")}
                        organizationId={organizationId}
                        listingType={kind}
                        price={listing.price ?? null}
                        currency={currency}
                        maxGuests={maxGuests}
                        isAuthenticated={isAuthenticated}
                        availability={listing?.availability ?? null}
                        expiresAt={listing?.expiresAt ?? null}
                        availableFrom={
                          rawAvailableFrom ? String(rawAvailableFrom) : null
                        }
                        initialBookings={[
                          ...(Array.isArray(listing?.bookings)
                            ? listing.bookings
                            : []),
                          ...(Array.isArray(unit?.bookings) ? unit.bookings : []),
                          ...(Array.isArray(property?.bookings)
                            ? property.bookings
                            : []),
                        ]}
                      />
                    );
                  })()}

                  <Link
                    href={backHref}
                    className="inline-flex w-full items-center justify-center rounded-xl border border-line px-4 py-2.5 text-xs font-semibold text-ink transition hover:bg-soft"
                  >
                    Browse more listings
                  </Link>
                </div>
              </div>

              {/* Property & Unit Details */}
              <div className="rounded-2xl border border-line bg-card p-5 shadow-sm">
                <h2 className="mb-4 text-sm font-semibold text-ink">
                  Property & Unit Details
                </h2>

                <div className="flex flex-col divide-y divide-line">
                  {property?.name && (
                    <div className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Building2 className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-mute">
                          Property
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-ink">
                          {property.name}
                        </p>
                      </div>
                    </div>
                  )}

                  {unit?.unitNumber && (
                    <div className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <DoorOpen className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-mute">
                          Unit
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-ink">
                          Unit {unit.unitNumber}
                          {unit.unitType ? ` · ${titleCase(unit.unitType)}` : ""}
                        </p>
                      </div>
                    </div>
                  )}

                  {furnished && (
                    <div className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Sofa className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-mute">
                          Furnishing
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-ink">
                          {furnished}
                        </p>
                      </div>
                    </div>
                  )}

                  {maxGuests && (
                    <div className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Users className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-mute">
                          Maximum Guests
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-ink">
                          Up to {maxGuests} guest{maxGuests === 1 ? "" : "s"}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <MapPin className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-mute">
                        Location
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-ink">
                        {address}
                      </p>
                    </div>
                  </div>

                </div>

              </div>
            </div>
          </aside>
        </div>
      </main>
      <Footer />
    </>
  );
}


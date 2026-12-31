import Link from "next/link";
import Image from "next/image";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  ChevronLeft,
  Building2,
  MapPin,
  DoorOpen,
  Layers,
  Sofa,
  Calendar,
  Shield,
  Tag,
  Star,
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
import ListingAmenitiesGrid, {
  formatListingAmenities,
} from "@/app/_components/ListingAmenitiesGrid";
import VideoLinkPreview from "@/app/_components/VideoLinkPreview";
import {
  getListingsById,
  getUnitReviews,
  getUnitReviewSummary,
  getAllMedia,
  getAllMediaForListing,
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

function extractImages(mediaList = []) {
  const sources = Array.isArray(mediaList) ? mediaList : [];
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
    const listing = await getListingsById(id);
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
    listing = await getListingsById(id);
  } catch {
    listing = null;
  }

  if (!listing || typeof listing !== "object") {
    notFound();
  }

  const property = listing.property || null;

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

  const amenities = formatListingAmenities(listing.amenities);
  const availability = formatAvailability(listing.availability);
  const backHref = organizationId
    ? `/listings?organizationId=${encodeURIComponent(organizationId)}`
    : "/listings";

  const resolvedListingId = listing.id || listing._id || id;
  const cleanUnitId = String(listing.unitId || unit?.id || unit?._id || "").trim();
  const resolvedPropertyId =
    listing.propertyId || property?.id || property?._id || unit?.propertyId || "";

  const videoUrl = String(
    unit?.videoUrl ||
     
      ""
  ).trim();

  const [fetchedPropertyMedia, unitReviews, unitReviewSummary] =
    await Promise.all([
      resolvedPropertyId && cleanUnitId
        ? getAllMediaForListing(resolvedPropertyId, cleanUnitId).catch(() => [])
        : resolvedPropertyId
          ? getAllMedia(resolvedPropertyId).catch(() => [])
          : Promise.resolve([]),
      cleanUnitId ? getUnitReviews(cleanUnitId).catch(() => []) : Promise.resolve([]),
      cleanUnitId
        ? getUnitReviewSummary(cleanUnitId).catch(() => null)
        : Promise.resolve(null),
    ]);

  const getMediaUnitId = (m) =>
    String(m?.unitId || m?.unit_id || m?.unit?.id || m?.unit?._id || "").trim();
  const dedupeMedia = (items) => {
    const seen = new Set();
    const out = [];
    for (const item of items) {
      if (!item) continue;
      const key =
        typeof item === "string"
          ? item
          : String(
              item?.id ||
                item?._id ||
                item?.mediaId ||
                item?.url ||
                item?.media?.url ||
                ""
            ).trim();
      if (key) {
        if (seen.has(key)) continue;
        seen.add(key);
      }
      out.push(item);
    }
    return out;
  };
  const allListingMedia = cleanUnitId
    ? dedupeMedia([
        ...fetchedPropertyMedia.filter((m) => getMediaUnitId(m) === cleanUnitId),
        ...(Array.isArray(listing?.media)
          ? listing.media.filter((m) => getMediaUnitId(m) === cleanUnitId)
          : []),
        ...(Array.isArray(unit?.media)
          ? unit.media.filter((m) => {
              const uid = getMediaUnitId(m);
              return !uid || uid === cleanUnitId;
            })
          : []),
      ])
    : dedupeMedia([
        ...fetchedPropertyMedia,
        ...(Array.isArray(listing?.media) ? listing.media : []),
        ...(Array.isArray(listing?.images) ? listing.images : []),
        ...(Array.isArray(property?.media) ? property.media : []),
        ...(Array.isArray(property?.images) ? property.images : []),
      ]);
  const images = extractImages(allListingMedia);

  const effectiveReviewSummary = unitReviewSummary || listing?.reviewSummary || null;
  const summaryCount =
    Number(
      effectiveReviewSummary?.totalReviews ??
        effectiveReviewSummary?.reviewCount ??
        effectiveReviewSummary?.count ??
        (Array.isArray(unitReviews) ? unitReviews.length : 0)
    ) || 0;
  const rawSummaryAvg =
    effectiveReviewSummary?.averageRating ??
    effectiveReviewSummary?.average ??
    effectiveReviewSummary?.avgRating ??
    null;
  const summaryAverage =
    rawSummaryAvg !== null &&
    rawSummaryAvg !== undefined &&
    Number.isFinite(Number(rawSummaryAvg))
      ? Number(rawSummaryAvg)
      : null;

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
  const unitStatus = unit?.status ? titleCase(unit.status) : null;
  const unitTypeLabel = unit?.unitType ? titleCase(unit.unitType) : null;
  const specItems = [
    bedrooms != null && {
      label: "Bedrooms",
      value: `${bedrooms} Bedroom${Number(bedrooms) === 1 ? "" : "s"}`,
      Icon: RiHotelBedLine,
    },
    bathrooms != null && {
      label: "Bathrooms",
      value: `${bathrooms} Bathroom${Number(bathrooms) === 1 ? "" : "s"}`,
      Icon: LuBath,
    },
    maxGuests && {
      label: "Max Guests",
      value: `Up to ${maxGuests} Guest${maxGuests === 1 ? "" : "s"}`,
      Icon: Users,
    },
    floor != null && {
      label: "Floor",
      value: `Floor ${floor}`,
      Icon: Layers,
    },
    sqm != null && {
      label: "Area",
      value: `${sqm} m²`,
      Icon: FaRegSquare,
    },
    unitTypeLabel && {
      label: "Unit Type",
      value: unitTypeLabel,
      Icon: Building2,
    },
    furnished && {
      label: "Furnishing",
      value: furnished,
      Icon: Sofa,
    },
  ].filter(Boolean);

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
            {specItems.length > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {specItems.map(({ label, value, Icon }) => (
                  <div
                    key={label}
                    className="flex items-center gap-3 rounded-xl border border-line bg-card px-3.5 py-3 shadow-xs"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10.5px] font-semibold uppercase tracking-wider text-mute">
                        {label}
                      </p>
                      <p className="truncate text-sm font-semibold text-ink">
                        {value}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="border-b border-neutral-200" />

            {/* Description */}
            <div className="flex flex-col gap-3">
              <h2 className="text-lg font-semibold text-primary-900 sm:text-[1.375rem]">
                Description
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-gray-700 whitespace-pre-line">
                {listing.description ||
                  unit?.description ||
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

            {/* Amenities */}
            {amenities.length > 0 && (
              <>
                <div className="border-b border-neutral-200" />
                <div className="flex flex-col gap-4">
                  <h2 className="text-lg font-semibold text-primary-900 sm:text-[1.375rem]">
                    Amenities
                  </h2>
                  <ListingAmenitiesGrid amenities={amenities} />
                </div>
              </>
            )}

            {/* Reviews section */}
            <ListingReviewsSection
              unitId={cleanUnitId}
              initialReviews={unitReviews}
              initialSummary={effectiveReviewSummary}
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
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
                      <Tag className="h-3.5 w-3.5" />
                      {categoryLabel}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-mute">
                      <Star
                        className={`h-3.5 w-3.5 ${
                          summaryCount > 0 && summaryAverage != null
                            ? "fill-amber-400 text-amber-400"
                            : "text-mute"
                        }`}
                        aria-hidden="true"
                      />
                      {summaryCount > 0 && summaryAverage != null ? (
                        <>
                          <span className="font-semibold text-ink tabular-nums">
                            {summaryAverage.toFixed(1)}
                          </span>
                          <span>
                            ({summaryCount} review{summaryCount === 1 ? "" : "s"})
                          </span>
                        </>
                      ) : (
                        <span>New · No reviews yet</span>
                      )}
                    </span>
                  </div>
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
                        unitId={cleanUnitId}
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
                          {unitTypeLabel ? ` · ${unitTypeLabel}` : ""}
                        </p>
                      </div>
                    </div>
                  )}

                  {(bedrooms != null || bathrooms != null) && (
                    <div className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <RiHotelBedLine className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-mute">
                          Layout
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-ink">
                          {[
                            bedrooms != null
                              ? `${bedrooms} Bedroom${Number(bedrooms) === 1 ? "" : "s"}`
                              : null,
                            bathrooms != null
                              ? `${bathrooms} Bathroom${Number(bathrooms) === 1 ? "" : "s"}`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                    </div>
                  )}

                  {floor != null && (
                    <div className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Layers className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-mute">
                          Floor
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-ink">
                          Floor {floor}
                        </p>
                      </div>
                    </div>
                  )}

                  {unitStatus && (
                    <div className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <BadgeCheck className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-mute">
                          Unit Status
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-ink">
                          {unitStatus}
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


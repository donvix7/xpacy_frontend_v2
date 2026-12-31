"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { SlOptions } from "react-icons/sl";
import { FaMapMarkerAlt } from "react-icons/fa";
import { Archive, ArrowUpRight, Building2, Eye, Globe, Loader2, PauseCircle, Pencil } from "lucide-react";
import StatusChips from "./StatusChips";
import FilterMenu from "./FilterMenu";
import Modal from "./Modal";
import ListingAmenitiesGrid from "./ListingAmenitiesGrid";
import { archiveListing, pauseListing, publishListing } from "@/app/_lib/action";
import {
  DEFAULT_PROPERTY_IMAGE,
  getEntityImageUrl,
} from "@/app/_lib/media-url";
import { formatCurrency } from "@/app/_lib/utils";

function formatListingTypeLabel(rawType) {
  const value = String(rawType || "").trim();
  if (!value) return "Listing";
  return value
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function ListingCardMenuPanel({
  href,
  editHref = "",
  listingId = "",
  propertyId = "",
  status = "",
  showPublishAction = false,
  onPreview,
  onClose,
}) {
  const router = useRouter();
  const [pendingAction, setPendingAction] = useState(null);
  const normalizedStatus = String(status || "").trim().toUpperCase();
  const isPublished =
    normalizedStatus === "PUBLISHED" || normalizedStatus === "ACTIVE";
  const isArchived = normalizedStatus === "ARCHIVED";
  const isDashboardMenu = Boolean(showPublishAction || editHref);

  const handlePublish = () => {
    if (!listingId || pendingAction || isPublished) return;
    onClose?.();
    setPendingAction("publish");
    toast.promise(publishListing(listingId, propertyId), {
      loading: "Publishing listing...",
      success: (res) => {
        setPendingAction(null);
        if (!res?.success) {
          throw new Error(res?.message || "Failed to publish listing.");
        }
        router.refresh();
        return res?.message || "Listing published successfully!";
      },
      error: (err) => {
        setPendingAction(null);
        return err?.message || "Failed to publish listing.";
      },
    });
  };

  const handlePause = () => {
    if (!listingId || pendingAction || !isPublished) return;
    onClose?.();
    setPendingAction("pause");
    toast.promise(pauseListing(listingId, propertyId), {
      loading: "Pausing listing...",
      success: (res) => {
        setPendingAction(null);
        if (!res?.success) {
          throw new Error(res?.message || "Failed to pause listing.");
        }
        router.refresh();
        return res?.message || "Listing paused successfully!";
      },
      error: (err) => {
        setPendingAction(null);
        return err?.message || "Failed to pause listing.";
      },
    });
  };

  const handleArchive = () => {
    if (!listingId || pendingAction || isArchived) return;
    onClose?.();
    setPendingAction("archive");
    toast.promise(archiveListing(listingId, propertyId), {
      loading: "Archiving listing...",
      success: (res) => {
        setPendingAction(null);
        if (!res?.success) {
          throw new Error(res?.message || "Failed to archive listing.");
        }
        router.refresh();
        return res?.message || "Listing archived successfully!";
      },
      error: (err) => {
        setPendingAction(null);
        return err?.message || "Failed to archive listing.";
      },
    });
  };

  if (isDashboardMenu) {
    return (
      <div className="flex min-w-[180px] flex-col rounded-xl bg-card p-1.5 text-ink">
        <Link
          href={href}
          onClick={() => onClose?.()}
          className="flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left transition-colors hover:bg-soft"
        >
          <Eye className="h-4 w-4 shrink-0 text-mute" aria-hidden="true" />
          <span className="text-[13px] font-medium text-ink">View details</span>
        </Link>
        {showPublishAction && listingId && (
          <>
            <button
              type="button"
              disabled={Boolean(pendingAction) || isPublished}
              onClick={handlePublish}
              className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3.5 py-2.5 text-left transition-colors hover:bg-soft disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pendingAction === "publish" ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-mute" aria-hidden="true" />
              ) : (
                <Globe className="h-4 w-4 shrink-0 text-mute" aria-hidden="true" />
              )}
              <span className="text-[13px] font-medium text-ink">Publish listing</span>
            </button>
            <button
              type="button"
              disabled={Boolean(pendingAction) || !isPublished}
              onClick={handlePause}
              className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3.5 py-2.5 text-left transition-colors hover:bg-soft disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pendingAction === "pause" ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-mute" aria-hidden="true" />
              ) : (
                <PauseCircle className="h-4 w-4 shrink-0 text-mute" aria-hidden="true" />
              )}
              <span className="text-[13px] font-medium text-ink">Pause listing</span>
            </button>
            <button
              type="button"
              disabled={Boolean(pendingAction) || isArchived}
              onClick={handleArchive}
              className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3.5 py-2.5 text-left transition-colors hover:bg-soft disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pendingAction === "archive" ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-mute" aria-hidden="true" />
              ) : (
                <Archive className="h-4 w-4 shrink-0 text-mute" aria-hidden="true" />
              )}
              <span className="text-[13px] font-medium text-ink">Archive listing</span>
            </button>
          </>
        )}
        {editHref && (
          <Link
            href={editHref}
            onClick={() => onClose?.()}
            className="flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left transition-colors hover:bg-soft"
          >
            <Pencil className="h-4 w-4 shrink-0 text-mute" aria-hidden="true" />
            <span className="text-[13px] font-medium text-ink">Edit listing</span>
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="flex min-w-[180px] flex-col rounded-xl bg-card p-1.5 text-ink">
      <button
        type="button"
        onClick={() => {
          onClose?.();
          onPreview();
        }}
        className="flex w-full cursor-pointer items-center gap-3 rounded-lg border-b border-line/60 px-3.5 py-2.5 text-left transition-colors hover:bg-soft"
      >
        <Eye className="h-4 w-4 shrink-0 text-mute" aria-hidden="true" />
        <span className="text-[13px] font-medium text-ink">Preview</span>
      </button>
      <Link
        href={href}
        onClick={() => onClose?.()}
        className="flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left transition-colors hover:bg-soft"
      >
        <ArrowUpRight className="h-4 w-4 shrink-0 text-mute" aria-hidden="true" />
        <span className="text-[13px] font-medium text-ink">View listing</span>
      </Link>
    </div>
  );
}

export default function ListingGradientCard({
  listing,
  href = "#",
  editHref = "",
  listingId = "",
  propertyId = "",
  showPublishAction = false,
  title,
  propertyName,
  location,
  listingType,
  status,
  badge = null,
  price,
  deposit,
  showPropertyName = true,
  showDeposit = true,
  maxGuests,
  currency,
  unitDisplay,
  billingCycle,
  availabilityText,
  amenities,
  image,
  size = "compact",
}) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const reactId = useId();

  const resolvedTitle =
    title ||
    listing?.title ||
    listing?.name ||
    listing?.property?.property_name ||
    listing?.property?.name ||
    "Property listing";

  const resolvedStatus =
    status || listing?.status || listing?.listingStatus || listing?.state || "PUBLISHED";

  const resolvedType =
    listingType ||
    listing?.categoryName ||
    formatListingTypeLabel(
      listing?.listingType ||
        listing?.listing_type ||
        listing?.property?.propertyType ||
        "Listing"
    );

  const resolvedLocation =
    location ||
    listing?.address ||
    (typeof listing?.location === "string" ? listing.location.trim() : "") ||
    [
      listing?.city || listing?.property?.city,
      listing?.state || listing?.property?.state,
    ]
      .filter(Boolean)
      .join(", ") ||
    "Location available on request";

  const resolvedImage =
    image ||
    listing?.image ||
    getEntityImageUrl(listing, "") ||
    getEntityImageUrl(listing?.unit, "") ||
    getEntityImageUrl(listing?.property, DEFAULT_PROPERTY_IMAGE);

  const resolvedPrice =
    price ??
    listing?.price ??
    listing?.rentAmount ??
    listing?.rent_amount ??
    listing?.amount ??
    listing?.monthlyRent ??
    listing?.property?.property_price ??
    null;

  const resolvedDeposit = deposit ?? listing?.deposit ?? null;

  const resolvedPropertyName =
    propertyName ||
    listing?.property?.property_name ||
    listing?.property?.name ||
    listing?.propertyName ||
    "";

  const resolvedUnitDisplay =
    unitDisplay ||
    (listing?.unit?.unitNumber
      ? `Unit ${listing.unit.unitNumber}`
      : listing?.unit?.name ||
        listing?.resolvedUnitType ||
        listing?.unitName ||
        "");

  const resolvedBillingCycle =
    billingCycle || listing?.billingCycle || listing?.billing_cycle || "";

  const resolvedAvailability =
    availabilityText || listing?.availabilityText || "";

  const resolvedDescription =
    listing?.description || listing?.property?.description || "";

  const resolvedAmenities = Array.isArray(amenities)
    ? amenities
    : Array.isArray(listing?.amenityItems)
      ? listing.amenityItems
      : [];

  const menuId = `listing-card-menu-${listing?.id || listing?._id || reactId}`;
  const resolvedCurrency = currency || listing?.currency || "NGN";
  const rawMaxGuests = Number(maxGuests ?? listing?.maxGuests ?? 0);
  const resolvedMaxGuests =
    Number.isFinite(rawMaxGuests) && rawMaxGuests > 0
      ? Math.floor(rawMaxGuests)
      : null;
  const hasPrice =
    resolvedPrice !== null &&
    resolvedPrice !== undefined &&
    resolvedPrice !== "";
  const formattedPrice = hasPrice
    ? formatCurrency(resolvedPrice, resolvedCurrency)
    : "Price on request";

  const handleCardKeyDown = (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setPreviewOpen(true);
    }
  };

  return (
    <>
      <article
        role="button"
        tabIndex={0}
        onClick={() => setPreviewOpen(true)}
        onKeyDown={handleCardKeyDown}
        aria-label={`Preview ${resolvedTitle}`}
        className={`relative flex w-full cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-line bg-side text-left text-side-ink shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-side-active ${
          size === "full" ? "min-h-[340px] sm:min-h-[400px]" : "min-h-[250px]"
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={resolvedImage}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent from-5% via-side/70 via-55% to-side to-90%"
        />

        {/* Top bar: status badge + options menu */}
        <div className="relative z-10 flex items-start justify-between gap-2 p-3.5">
          {badge ?? <StatusChips status={resolvedStatus} />}
          <div
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
          >
            <FilterMenu>
              <FilterMenu.Open name={menuId}>
                <button
                  type="button"
                  aria-label="Listing options"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/20 bg-side/65 text-base text-white backdrop-blur-md transition-colors hover:bg-side/85"
                >
                  <SlOptions />
                </button>
              </FilterMenu.Open>
              <FilterMenu.Window name={menuId}>
                <ListingCardMenuPanel
                  href={href}
                  editHref={editHref}
                  listingId={listingId || listing?.id || listing?._id || ""}
                  propertyId={propertyId || listing?.propertyId || ""}
                  status={resolvedStatus}
                  showPublishAction={showPublishAction}
                  onPreview={() => setPreviewOpen(true)}
                />
              </FilterMenu.Window>
            </FilterMenu>
          </div>
        </div>

        {/* Bottom details over gradient */}
        <div className="relative z-10 mt-auto flex flex-col gap-1.5 p-4 pt-16">
          <span className="inline-flex w-fit items-center rounded-full border border-white/20 bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-white backdrop-blur-sm">
            {resolvedType}
          </span>
          <h3
            className={`truncate font-semibold leading-snug text-white ${
              size === "full" ? "text-xl sm:text-2xl" : "text-lg"
            }`}
            title={resolvedTitle}
          >
            {resolvedTitle}
          </h3>
          <div className="flex items-center gap-1.5 text-xs text-side-mute">
            <FaMapMarkerAlt
              className="h-3 w-3 shrink-0 text-white/80"
              aria-hidden="true"
            />
            <span className="truncate">{resolvedLocation}</span>
          </div>
        </div>
      </article>

      <Modal.Window
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        className="max-w-lg"
        ariaLabel={`${resolvedTitle} preview`}
      >
        <div className="flex max-h-[85vh] flex-col">
          {/* Preview banner with matching top-to-bottom image gradient */}
          <div className="relative flex min-h-[190px] flex-col justify-between overflow-hidden border-b border-line bg-side p-5 pr-12 text-side-ink">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resolvedImage}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent from-5% via-side/70 via-55% to-side to-90%"
            />
            <div className="relative z-10 flex flex-wrap items-center gap-2">
              {badge ?? <StatusChips status={resolvedStatus} />}
              <span className="inline-flex items-center rounded-full border border-white/20 bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-white backdrop-blur-sm">
                {resolvedType}
              </span>
            </div>
            <div className="relative z-10 mt-10 space-y-1">
              <h3 className="text-lg font-semibold leading-snug text-white">
                {resolvedTitle}
              </h3>
              <div className="flex items-center gap-1.5 text-xs text-side-mute">
                <FaMapMarkerAlt
                  className="h-3 w-3 shrink-0 text-white/80"
                  aria-hidden="true"
                />
                <span>{resolvedLocation}</span>
              </div>
            </div>
          </div>

          {/* Extra details in scrollable single-column body */}
          <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs sm:p-6">
            <div className="space-y-3 rounded-xl border border-line bg-soft/40 p-4">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-mute">
                <Building2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>Listing Details</span>
              </div>

              <dl className="space-y-2.5">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-mute">Listing Type</dt>
                  <dd className="font-medium capitalize text-ink">
                    {resolvedType}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-mute">Status</dt>
                  <dd>
                    <StatusChips status={resolvedStatus} />
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-mute">Price</dt>
                  <dd className="font-mono font-semibold text-primary">
                    {formattedPrice}
                  </dd>
                </div>
                {showDeposit &&
                  resolvedDeposit != null &&
                  Number(resolvedDeposit) > 0 && (
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-mute">Deposit</dt>
                      <dd className="font-mono font-semibold text-ink">
                        {formatCurrency(resolvedDeposit, resolvedCurrency)}
                      </dd>
                    </div>
                  )}
                {resolvedMaxGuests && (
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Max Guests</dt>
                    <dd className="font-medium text-ink">
                      Up to {resolvedMaxGuests} guest
                      {resolvedMaxGuests === 1 ? "" : "s"}
                    </dd>
                  </div>
                )}
                {showPropertyName &&
                  resolvedPropertyName &&
                  resolvedPropertyName !== resolvedTitle && (
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-mute">Property</dt>
                      <dd className="text-right font-medium text-ink">
                        {resolvedPropertyName}
                      </dd>
                    </div>
                  )}
                {resolvedUnitDisplay && (
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Unit / Type</dt>
                    <dd className="font-medium capitalize text-ink">
                      {resolvedUnitDisplay}
                    </dd>
                  </div>
                )}
                {resolvedBillingCycle && (
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Billing Cycle</dt>
                    <dd className="font-medium capitalize text-ink">
                      {String(resolvedBillingCycle).toLowerCase()}
                    </dd>
                  </div>
                )}
                {resolvedAvailability && (
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Availability</dt>
                    <dd className="text-right font-medium text-ink">
                      {resolvedAvailability}
                    </dd>
                  </div>
                )}
                <div className="flex items-start justify-between gap-4">
                  <dt className="shrink-0 text-mute">Location</dt>
                  <dd className="text-right font-medium text-ink">
                    {resolvedLocation}
                  </dd>
                </div>
                {resolvedDescription && (
                  <div className="space-y-1 border-t border-line pt-2.5">
                    <dt className="text-mute">Description</dt>
                    <dd className="leading-relaxed text-ink">
                      {resolvedDescription}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            {resolvedAmenities.length > 0 && (
              <div className="space-y-2.5 rounded-xl border border-line bg-soft/40 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-mute">
                  Amenities
                </p>
                <ListingAmenitiesGrid amenities={resolvedAmenities} compact />
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-line bg-soft/30 px-5 py-3.5 sm:px-6">
            <button
              type="button"
              onClick={() => setPreviewOpen(false)}
              className="cursor-pointer rounded-lg border border-line bg-card px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-soft"
            >
              Close
            </button>
            <Link
              href={href}
              onClick={() => setPreviewOpen(false)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary/90"
            >
              <span>View listing</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </Modal.Window>
    </>
  );
}

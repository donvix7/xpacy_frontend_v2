"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { SlOptions } from "react-icons/sl";
import { FaMapMarkerAlt } from "react-icons/fa";
import { ArrowUpRight, Building2, Eye } from "lucide-react";
import StatusChips from "./StatusChips";
import FilterMenu from "./FilterMenu";
import Modal from "./Modal";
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

function ListingCardMenuPanel({ href, onPreview, onClose }) {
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
  title,
  propertyName,
  location,
  listingType,
  status,
  price,
  deposit,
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
  const hasPrice =
    resolvedPrice !== null &&
    resolvedPrice !== undefined &&
    resolvedPrice !== "";
  const formattedPrice = hasPrice
    ? formatCurrency(resolvedPrice, listing?.currency || "NGN")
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
          <StatusChips status={resolvedStatus} />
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
              <StatusChips status={resolvedStatus} />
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
                {resolvedDeposit != null && Number(resolvedDeposit) > 0 && (
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Deposit</dt>
                    <dd className="font-mono font-semibold text-ink">
                      {formatCurrency(resolvedDeposit)}
                    </dd>
                  </div>
                )}
                {resolvedPropertyName && resolvedPropertyName !== resolvedTitle && (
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
                <div className="flex flex-wrap gap-2">
                  {resolvedAmenities.map((amenity, idx) => (
                    <span
                      key={`${amenity}-${idx}`}
                      className="rounded-full border border-line bg-card px-3 py-1 text-[11px] font-medium capitalize text-ink"
                    >
                      {amenity}
                    </span>
                  ))}
                </div>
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

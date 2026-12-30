"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SlOptions } from "react-icons/sl";
import { FaMapMarkerAlt } from "react-icons/fa";
import { ArrowUpRight, Building2, Eye, Info, LayoutList, Trash2 } from "lucide-react";
import StatusChips from "./StatusChips";
import FilterMenu from "./FilterMenu";
import Modal from "./Modal";
import { DeletePropertyButton } from "./PropertyActionControls";
import { getEntityImageUrl } from "@/app/_lib/media-url";
import { formatCurrency } from "@/app/_lib/utils";

function resolvePropertyBasePath(pathname) {
  if (pathname.startsWith("/dashboard/admin")) {
    return "/dashboard/admin/properties";
  }
  if (pathname.startsWith("/dashboard/facility-manager")) {
    return "/dashboard/facility-manager/properties";
  }
  if (pathname.startsWith("/dashboard/property-manager")) {
    return "/dashboard/property-manager/properties";
  }
  if (pathname.startsWith("/dashboard/user")) {
    return "/dashboard/user/my-properties";
  }
  return "/dashboard/property-owner/properties";
}

function formatCreatedDate(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function MobilePropertyMenuPanel({ detailHref, listingsHref, onPreview, onDelete, onClose }) {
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
        href={detailHref}
        onClick={() => onClose?.()}
        className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left transition-colors hover:bg-soft ${
          listingsHref || onDelete ? "border-b border-line/60" : ""
        }`}
      >
        <ArrowUpRight className="h-4 w-4 shrink-0 text-mute" aria-hidden="true" />
        <span className="text-[13px] font-medium text-ink">View property</span>
      </Link>
      {listingsHref ? (
        <Link
          href={listingsHref}
          onClick={() => onClose?.()}
          className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left transition-colors hover:bg-soft ${
            onDelete ? "border-b border-line/60" : ""
          }`}
        >
          <LayoutList className="h-4 w-4 shrink-0 text-mute" aria-hidden="true" />
          <span className="text-[13px] font-medium text-ink">View listings</span>
        </Link>
      ) : null}
      {onDelete ? (
        <button
          type="button"
          onClick={() => {
            onClose?.();
            onDelete();
          }}
          className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3.5 py-2.5 text-left text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
        >
          <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="text-[13px] font-medium">Delete property</span>
        </button>
      ) : null}
    </div>
  );
}

export default function MobilePropertyCard({
  property,
  activeBooking = null,
  isOrganizationProperty = false,
}) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const pathname = usePathname() || "";

  const propId = property?.id || property?._id;
  const basePath = resolvePropertyBasePath(pathname);
  const detailHref = propId
    ? `${basePath}/${encodeURIComponent(propId)}`
    : basePath;

  const name = property?.property_name || property?.name || "Untitled property";
  const status = property?.status || property?.property_status || "N/A";
  const isAdmin = pathname.startsWith("/dashboard/admin");
  const isUser = pathname.startsWith("/dashboard/user");
  const listingsHref = propId && !isUser && !isAdmin ? `${detailHref}/listings` : null;
  const isArchived =
    ["ARCHIVED", "DELETED"].includes(String(status || "").toUpperCase()) ||
    Boolean(property?.archivedAt || property?.deletedAt);
  const canDelete = Boolean(propId) && !isUser && !isArchived;
  const location =
    [property?.city, property?.state].filter(Boolean).join(", ") ||
    property?.address ||
    "Location unavailable";
  const rawType =
    property?.propertyType ||
    property?.property_type ||
    property?.type ||
    property?.category ||
    "Property";
  const propertyType = String(rawType).replaceAll("_", " ");
  const imageUrl = getEntityImageUrl(property);
  const menuId = `mobile-property-menu-${propId || name}`;
  const createdDate = formatCreatedDate(property?.createdAt);
  const reserveValue = property?.reserve_amount || activeBooking?.amount;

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
        aria-label={`Preview ${name}`}
        className="relative flex min-h-[250px] w-full cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-line bg-side text-left text-side-ink shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-side-active"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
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
          <StatusChips status={status} />
          <div
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
          >
            <FilterMenu>
              <FilterMenu.Open name={menuId}>
                <button
                  type="button"
                  aria-label="Property options"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/20 bg-side/65 text-base text-white backdrop-blur-md transition-colors hover:bg-side/85"
                >
                  <SlOptions />
                </button>
              </FilterMenu.Open>
              <FilterMenu.Window name={menuId}>
                <MobilePropertyMenuPanel
                  detailHref={detailHref}
                  listingsHref={listingsHref}
                  onPreview={() => setPreviewOpen(true)}
                  onDelete={canDelete ? () => setDeleteOpen(true) : undefined}
                />
              </FilterMenu.Window>
            </FilterMenu>
          </div>
        </div>

        {/* Bottom details over gradient */}
        <div className="relative z-10 mt-auto flex flex-col gap-1.5 p-4 pt-16">
          <span className="inline-flex w-fit items-center rounded-full border border-white/20 bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-white backdrop-blur-sm">
            {propertyType}
          </span>
          <h3
            className="truncate text-lg font-semibold leading-snug text-white"
            title={name}
          >
            {name}
          </h3>
          <div className="flex items-center gap-1.5 text-xs text-side-mute">
            <FaMapMarkerAlt
              className="h-3 w-3 shrink-0 text-white/80"
              aria-hidden="true"
            />
            <span className="truncate">{location}</span>
          </div>
        </div>
      </article>

      <Modal.Window
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        className="max-w-lg"
        ariaLabel={`${name} preview`}
      >
        <div className="flex max-h-[85vh] flex-col">
          {/* Preview banner with matching top-to-bottom image gradient */}
          <div className="relative flex min-h-[190px] flex-col justify-between overflow-hidden border-b border-line bg-side p-5 pr-12 text-side-ink">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent from-5% via-side/70 via-55% to-side to-90%"
            />
            <div className="relative z-10 flex flex-wrap items-center gap-2">
              <StatusChips status={status} />
              <span className="inline-flex items-center rounded-full border border-white/20 bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-white backdrop-blur-sm">
                {propertyType}
              </span>
            </div>
            <div className="relative z-10 mt-10 space-y-1">
              <h3 className="text-lg font-semibold leading-snug text-white">
                {name}
              </h3>
              <div className="flex items-center gap-1.5 text-xs text-side-mute">
                <FaMapMarkerAlt
                  className="h-3 w-3 shrink-0 text-white/80"
                  aria-hidden="true"
                />
                <span>{location}</span>
              </div>
            </div>
          </div>

          {/* Extra details in scrollable single-column body */}
          <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs sm:p-6">
            <div className="space-y-3 rounded-xl border border-line bg-soft/40 p-4">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-mute">
                {isOrganizationProperty ? (
                  <Building2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                ) : (
                  <Info className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                )}
                <span>Property Details</span>
              </div>

              <dl className="space-y-2.5">
                {isOrganizationProperty ? (
                  <>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-mute">Property Type</dt>
                      <dd className="font-medium capitalize text-ink">
                        {propertyType}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-mute">Status</dt>
                      <dd>
                        <StatusChips status={status} />
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-mute">Units</dt>
                      <dd className="font-mono font-semibold text-ink tabular-nums">
                        {property?.totalUnits ?? property?._count?.units ?? "N/A"}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-mute">Buildings</dt>
                      <dd className="font-mono font-semibold text-ink tabular-nums">
                        {property?._count?.buildings ?? "N/A"}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-mute">Organization</dt>
                      <dd className="text-right font-medium text-ink">
                        {property?.organization?.name || "N/A"}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-4">
                      <dt className="shrink-0 text-mute">Address</dt>
                      <dd className="text-right font-medium text-ink">
                        {property?.address || location}
                      </dd>
                    </div>
                    {createdDate && (
                      <div className="flex items-center justify-between gap-4">
                        <dt className="text-mute">Created Date</dt>
                        <dd className="font-mono font-medium text-ink">
                          {createdDate}
                        </dd>
                      </div>
                    )}
                    {property?.description && (
                      <div className="space-y-1 border-t border-line pt-2.5">
                        <dt className="text-mute">Description</dt>
                        <dd className="leading-relaxed text-ink">
                          {property.description}
                        </dd>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-mute">Type</dt>
                      <dd className="font-medium capitalize text-ink">
                        {propertyType}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-mute">Property Status</dt>
                      <dd>
                        <StatusChips status={status} />
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-mute">Availability Status</dt>
                      <dd>
                        <StatusChips status={property?.availability_status || "N/A"} />
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-mute">Price</dt>
                      <dd className="font-mono font-semibold text-primary">
                        {property?.property_price
                          ? formatCurrency(property.property_price)
                          : "N/A"}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-mute">Reserve Amount</dt>
                      <dd className="font-mono font-semibold text-primary">
                        {reserveValue ? formatCurrency(reserveValue) : "None"}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-mute">Views</dt>
                      <dd className="font-mono font-medium text-ink tabular-nums">
                        {property?.views ?? "N/A"}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-mute">Featured</dt>
                      <dd className="font-medium text-ink">
                        {property?.featured ? "Yes" : "No"}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-4">
                      <dt className="shrink-0 text-mute">Address</dt>
                      <dd className="text-right font-medium text-ink">
                        {property?.address || location}
                      </dd>
                    </div>
                  </>
                )}
              </dl>
            </div>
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
              href={detailHref}
              onClick={() => setPreviewOpen(false)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary/90"
            >
              <span>View property</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </Modal.Window>

      {canDelete ? (
        <DeletePropertyButton
          propertyId={String(propId)}
          propertyName={name}
          redirectTo={null}
          open={deleteOpen}
          onClose={() => setDeleteOpen(false)}
          hideTrigger
        />
      ) : null}
    </>
  );
}

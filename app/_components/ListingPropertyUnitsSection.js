import Link from "next/link";
import { ArrowUpRight, DoorOpen } from "lucide-react";
import DashboardGridItem from "./DashboardGridItems";
import EmptyState from "./EmptyState";
import StatusChips from "./StatusChips";
import { formatCurrency } from "@/app/_lib/utils";

function titleCase(value) {
  if (!value) return "—";
  return String(value)
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function ListingPropertyUnitsSection({
  units = [],
  propertyListings = [],
  currency = "NGN",
  listingId = "",
  organizationId = "",
}) {
  const list = Array.isArray(units) ? units : [];
  const listingsArr = Array.isArray(propertyListings) ? propertyListings : [];

  const orgQuery = organizationId
    ? `?organizationId=${encodeURIComponent(organizationId)}`
    : "";

  // Map unitId -> listing, preferring PUBLISHED listings when multiple exist
  const listingByUnitId = new Map();
  for (const item of listingsArr) {
    if (!item || typeof item !== "object") continue;
    const itemUnitId = String(
      item.unitId || item.unit?.id || item.unit?._id || ""
    ).trim();
    if (!itemUnitId) continue;
    const isPublished =
      String(item.status || "").trim().toUpperCase() === "PUBLISHED";
    const existing = listingByUnitId.get(itemUnitId);
    if (!existing || isPublished) {
      listingByUnitId.set(itemUnitId, item);
    }
  }

  const normalized = list.map((u, idx) => {
    const uId = String(u?.id || u?._id || "").trim();
    const rawNumber = u?.unitNumber || u?.name || `Unit ${idx + 1}`;
    const displayName = String(rawNumber).toLowerCase().startsWith("unit")
      ? rawNumber
      : `Unit ${rawNumber}`;
    const uType = u?.unitType || u?.type || "";
    const statusKey = String(
      u?.status || u?.availabilityStatus || "available"
    ).toLowerCase();

    const matchedListing =
      (uId ? listingByUnitId.get(uId) : null) ||
      u?.listing ||
      (Array.isArray(u?.listings) ? u.listings[0] : null) ||
      null;
    const matchedListingId = String(
      matchedListing?.id || matchedListing?._id || u?.listingId || ""
    ).trim();

    const uPrice =
      u?.rentAmount ?? u?.price ?? u?.rent ?? matchedListing?.price ?? null;
    const uCurrency = u?.currency || matchedListing?.currency || currency;
    const priceText =
      uPrice != null && uPrice !== ""
        ? formatCurrency(uPrice, uCurrency)
        : "Price on request";

    const viewHref = matchedListingId
      ? `/listings/${encodeURIComponent(matchedListingId)}${orgQuery}`
      : null;
    const isCurrent =
      Boolean(matchedListingId) &&
      Boolean(listingId) &&
      matchedListingId === String(listingId);

    const specs = [
      uType ? titleCase(uType) : null,
      u?.bedrooms != null
        ? `${u.bedrooms} ${Number(u.bedrooms) === 1 ? "Bed" : "Beds"}`
        : null,
      u?.bathrooms != null
        ? `${u.bathrooms} ${Number(u.bathrooms) === 1 ? "Bath" : "Baths"}`
        : null,
      u?.squareMeters != null ? `${u.squareMeters} m²` : null,
      u?.floor != null ? `Floor ${u.floor}` : null,
      typeof u?.furnished === "boolean"
        ? u.furnished
          ? "Furnished"
          : "Unfurnished"
        : null,
    ]
      .filter(Boolean)
      .join(" · ");

    const subtitle = [specs, priceText].filter(Boolean).join(" · ");

    return {
      key: uId || `unit-${idx}`,
      id: uId,
      displayName,
      subtitle,
      statusKey,
      viewHref,
      isCurrent,
    };
  }).filter((u) => Boolean(u.viewHref));

  return (
    <DashboardGridItem title={`Units in this Property (${normalized.length})`}>
      {normalized.length === 0 ? (
        <EmptyState compact message="No listed units found for this property yet." />
      ) : (
        <div className="flex max-h-[460px] flex-col gap-1.5 overflow-y-auto pr-1">
          {normalized.map((u) => (
            <div
              key={u.key}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-xl px-3 py-3 transition-colors ${
                u.isCurrent
                  ? "bg-primary/10 ring-1 ring-inset ring-primary/25 dark:bg-primary/20"
                  : "border-b border-line/70 last:border-b-0"
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-700 dark:bg-primary-950/40 dark:text-primary-300">
                  <DoorOpen className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <Link
                    href={u.viewHref}
                    className="block truncate text-sm font-semibold text-ink transition-colors hover:text-primary hover:underline"
                    title={u.displayName}
                  >
                    {u.displayName}
                  </Link>
                  {u.subtitle && (
                    <p className="truncate text-xs text-mute" title={u.subtitle}>
                      {u.subtitle}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2.5">
                <StatusChips status={u.statusKey} />
                <Link
                  href={u.viewHref}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    u.isCurrent
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : "border-line bg-soft/50 text-ink hover:border-primary/40 hover:text-primary"
                  }`}
                >
                  <span>{u.isCurrent ? "Current" : "View"}</span>
                  {!u.isCurrent && (
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </DashboardGridItem>
  );
}

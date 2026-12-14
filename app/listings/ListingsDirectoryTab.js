"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  LayoutGrid,
  MapPin,
  Maximize2,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { formatCurrency } from "@/app/_lib/utils";
import {
  DEFAULT_PROPERTY_IMAGE,
  getEntityImageUrl,
} from "@/app/_lib/media-url";

function listingImage(property, listing) {
  return (
    getEntityImageUrl(listing, "") ||
    getEntityImageUrl(property, DEFAULT_PROPERTY_IMAGE)
  );
}

function extractAmenityList(amenities) {
  if (!amenities) return [];
  if (Array.isArray(amenities)) {
    return amenities.map((item) => String(item || "").trim()).filter(Boolean);
  }
  if (typeof amenities === "object") {
    return Object.entries(amenities)
      .filter(([, val]) => Boolean(val))
      .map(([key, val]) =>
        typeof val === "string" && val.trim() && val.trim().toLowerCase() !== "true"
          ? `${key.replace(/[_-]+/g, " ")}: ${val.trim()}`
          : key.replace(/[_-]+/g, " ")
      );
  }
  if (typeof amenities === "string") {
    return amenities
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

export default function ListingsDirectoryTab({ listings = [], organizationId }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [unitType, setUnitType] = useState("all");
  const [availability, setAvailability] = useState("all");
  const [view, setView] = useState("full");
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  const activeFilterCount = [
    Boolean(search.trim()),
    category !== "all",
    status !== "all",
    unitType !== "all",
    availability !== "all",
  ].filter(Boolean).length;

  const cards = useMemo(
    () =>
      listings
        .filter(
          (listing) =>
            String(listing?.status || "").trim().toUpperCase() === "PUBLISHED"
        )
        .map((listing, index) => {
          const property = listing.property || {};
          const kind = String(
            listing.listingType || listing.listing_type || ""
          ).toUpperCase();
          const categoryName = kind.includes("SHORT")
            ? "Shortlet"
            : kind === "SALE" || kind === "BUY"
              ? "For Sale"
              : kind === "RENT" || kind === "LEASE"
                ? "For Rent"
                : kind
                  ? kind
                      .replace(/[_-]+/g, " ")
                      .toLowerCase()
                      .replace(/\b\w/g, (c) => c.toUpperCase())
                  : "Property";
          const name =
            property.property_name ||
            property.name ||
            property.title ||
            listing.title ||
            "Property listing";
          const address = [
            property.address,
            property.city || listing.location?.city,
            property.state || listing.location?.state,
          ]
            .filter(Boolean)
            .join(", ");
          const listingId = listing.id || listing._id;
          const slug = property.property_slug || property.slug;
          const route =
            categoryName === "Shortlet"
              ? "shortlet"
              : categoryName === "For Sale"
                ? "buy"
                : "rent";
          const orgQuery = organizationId
            ? `?organizationId=${encodeURIComponent(organizationId)}`
            : "";
          const href = listingId
            ? `/listings/${encodeURIComponent(listingId)}${orgQuery}`
            : slug
              ? `/${route}/${slug}${orgQuery}`
              : `/listings${orgQuery}`;
          const formatAvailabilityText = (avail) => {
            if (avail == null || avail === "") return "Not specified";
            if (typeof avail === "string") return avail;
            if (typeof avail === "object" && !Array.isArray(avail)) {
              const entries = Object.entries(avail).filter(
                ([, v]) => v != null && v !== ""
              );
              if (!entries.length) return "Not specified";
              return entries.map(([k, v]) => `${k}: ${v}`).join(", ");
            }
            return "Not specified";
          };

          return {
            ...listing,
            key: listingId || `${listing.propertyId}-${index}`,
            property,
            name,
            address,
            categoryName,
            href,
            image: listingImage(property, listing),
            price: listing.price ?? property.property_price ?? property.price,
            unitName:
              listing.unit?.unitNumber ||
              listing.unit?.unitType ||
              "Not specified",
            resolvedUnitType:
              listing.unit?.unitType ||
              property.property_type ||
              property.propertyType ||
              property.type ||
              "Not specified",
            availabilityText: formatAvailabilityText(listing.availability),
            amenityItems: extractAmenityList(
              listing.amenities ?? property.amenities
            ),
          };
        }),
    [listings, organizationId]
  );

  const availableCategories = [...new Set(cards.map((item) => item.categoryName))];
  const availableUnitTypes = [
    ...new Set(
      cards
        .map((item) => item.resolvedUnitType)
        .filter((item) => item !== "Not specified")
    ),
  ];
  const availableStatuses = [
    ...new Set(
      cards.map((item) => String(item.status || "PUBLISHED").toUpperCase())
    ),
  ];
  const visible = cards.filter((item) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      !query ||
      `${item.name} ${item.title || ""} ${item.address} ${item.description || ""} ${item.unitName}`
        .toLowerCase()
        .includes(query);
    const matchesCategory =
      category === "all" || item.categoryName === category;
    const matchesStatus =
      status === "all" ||
      String(item.status || "PUBLISHED").toUpperCase() === status;
    const matchesUnit = unitType === "all" || item.resolvedUnitType === unitType;
    const matchesAvailability =
      availability === "all" ||
      (availability === "specified"
        ? item.availability != null && item.availability !== ""
        : item.availability == null || item.availability === "");
    return (
      matchesSearch &&
      matchesCategory &&
      matchesStatus &&
      matchesUnit &&
      matchesAvailability
    );
  });

  return (
    <div
      className={`flex flex-col gap-6 md:flex-row ${
        !isSidebarOpen ? "md:justify-center" : ""
      }`}
    >
      {isSidebarOpen && (
        <aside
          id="listings-filter-sidebar"
          className="h-fit w-full shrink-0 rounded-xl border border-primary-100 bg-white p-5 md:sticky md:top-28 md:w-[290px]"
        >
          <div className="mb-5 flex items-center justify-between gap-2 border-b border-gray-100 pb-4">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-primary" />
              <h2 className="font-bold text-gray-900">Filter listings</h2>
            </div>
            <button
              type="button"
              onClick={() => setIsSidebarOpen(false)}
              aria-label="Minimize filters sidebar"
              title="Minimize filters"
              className="cursor-pointer rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900"
            >
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        <div className="space-y-4">
          <label className="block text-xs font-semibold text-gray-600">
            Search listings
            <span className="relative mt-1.5 block">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Name, location, unit..."
                className="w-full rounded-lg border border-gray-200 py-2.5 pl-9 pr-3 text-sm font-normal text-gray-900 outline-none focus:border-primary"
              />
            </span>
          </label>
          <FilterSelect
            label="Listing type"
            value={category}
            onChange={setCategory}
            options={availableCategories}
            allLabel="All listing types"
          />
          {availableStatuses.length > 1 && (
            <FilterSelect
              label="Listing status"
              value={status}
              onChange={setStatus}
              options={availableStatuses}
              allLabel="All statuses"
            />
          )}
          <FilterSelect
            label="Unit / property type"
            value={unitType}
            onChange={setUnitType}
            options={availableUnitTypes}
            allLabel="All unit types"
          />
          <label className="block text-xs font-semibold text-gray-600">
            Availability
            <select
              value={availability}
              onChange={(event) => setAvailability(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm font-normal text-gray-800 outline-none focus:border-primary"
            >
              <option value="all">Any availability</option>
              <option value="specified">Availability provided</option>
              <option value="unspecified">Not specified</option>
            </select>
          </label>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setCategory("all");
              setStatus("all");
              setUnitType("all");
              setAvailability("all");
            }}
            className="w-full rounded-lg border border-primary px-3 py-2.5 text-sm font-bold text-primary transition hover:bg-primary-50"
          >
            Clear filters
          </button>
        </div>
      </aside>
      )}

      <section
        className={
          !isSidebarOpen
            ? view === "full"
              ? "min-w-0 w-full max-w-4xl mx-auto space-y-4"
              : "min-w-0 w-full max-w-6xl mx-auto space-y-4"
            : "min-w-0 flex-1 space-y-4"
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary-100 bg-white px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsSidebarOpen((prev) => !prev)}
              aria-expanded={isSidebarOpen}
              aria-controls="listings-filter-sidebar"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-100"
            >
              {isSidebarOpen ? (
                <>
                  <PanelLeftClose className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>Hide filters</span>
                </>
              ) : (
                <>
                  <PanelLeftOpen className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>Show filters</span>
                  {activeFilterCount > 0 && (
                    <span className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">
                      {activeFilterCount}
                    </span>
                  )}
                </>
              )}
            </button>
            <p className="text-sm text-gray-500">
              <span className="font-bold text-gray-900">{visible.length}</span>{" "}
              {visible.length === 1 ? "listing" : "listings"}
            </p>
          </div>
          <div
            className="flex items-center gap-1 rounded-lg border border-gray-200 p-1"
            aria-label="Listing view"
          >
            <button
              type="button"
              onClick={() => setView("full")}
              aria-label="Full page view"
              aria-pressed={view === "full"}
              title="Full page view"
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                view === "full"
                  ? "bg-primary text-white"
                  : "text-gray-500 hover:bg-gray-100"
              }`}
            >
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Full page</span>
            </button>
            <button
              type="button"
              onClick={() => setView("grid")}
              aria-label="Grid view"
              aria-pressed={view === "grid"}
              title="Grid view"
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                view === "grid"
                  ? "bg-primary text-white"
                  : "text-gray-500 hover:bg-gray-100"
              }`}
            >
              <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Grid</span>
            </button>
          </div>
        </div>

        {visible.length ? (
          view === "grid" ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {visible.map((listing) => (
                <article
                  key={listing.key}
                  className="overflow-hidden rounded-xl border border-primary-100 bg-white shadow-sm transition hover:shadow-md"
                >
                  <Link href={listing.href} className="relative block h-52 bg-gray-100">
                    <Image
                      src={listing.image || DEFAULT_PROPERTY_IMAGE}
                      alt={listing.name}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                    <span className="absolute left-3 top-3 rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-white">
                      {listing.categoryName}
                    </span>
                  </Link>
                  <div className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate font-bold text-gray-900">
                          {listing.name}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-sm text-gray-500">
                          {listing.title && listing.title !== listing.name
                            ? listing.title
                            : listing.description ||
                              "View property details and availability."}
                        </p>
                      </div>
                    </div>
                    <p className="flex items-center gap-1.5 text-sm text-gray-500">
                      {listing.address || "Location available on request"}
                    </p>
                    <div className="flex items-end justify-between border-t border-gray-100 pt-3">
                      <div>
                        <p className="text-xs text-gray-400">
                          {listing.unit?.unitNumber
                            ? `Unit ${listing.unit.unitNumber}`
                            : listing.resolvedUnitType}
                        </p>
                        <p className="mt-1 text-sm font-extrabold text-primary">
                          {listing.price == null
                            ? "Price on request"
                            : formatCurrency(listing.price)}
                        </p>
                      </div>
                      <Link
                        href={listing.href}
                        className="rounded-lg bg-primary-50 px-3 py-2 text-sm font-bold text-primary hover:bg-primary-100"
                      >
                        Details
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {visible.map((listing) => {
                const headline = listing.title || listing.name;
                const unitDisplay = listing.unit?.unitNumber
                  ? `Unit ${listing.unit.unitNumber}`
                  : listing.resolvedUnitType;

                return (
                  <article
                    key={listing.key}
                    className="overflow-hidden rounded-2xl border border-line bg-card shadow-sm transition hover:shadow-md"
                  >
                    <Link
                      href={listing.href}
                      className="relative block h-72 w-full bg-soft sm:h-96"
                    >
                      <Image
                        src={listing.image || DEFAULT_PROPERTY_IMAGE}
                        alt={headline}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                      <span className="absolute left-4 top-4 rounded-full bg-primary px-3.5 py-1.5 text-xs font-bold text-white shadow-sm">
                        {listing.categoryName}
                      </span>
                    </Link>

                    <div className="space-y-5 p-5 sm:p-6">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <Link
                            href={listing.href}
                            className="block text-xl font-bold text-ink transition-colors hover:text-primary sm:text-2xl"
                          >
                            {headline}
                          </Link>
                          {listing.title && listing.title !== listing.name && (
                            <p className="mt-1 text-sm font-medium text-mute">
                              {listing.name}
                            </p>
                          )}
                          <p className="mt-2 flex items-center gap-1.5 text-sm text-mute">
                            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>
                              {listing.address || "Location available on request"}
                            </span>
                          </p>
                        </div>

                        <div className="shrink-0 sm:text-right">
                          <p className="text-2xl font-extrabold tabular-nums text-primary">
                            {listing.price == null
                              ? "Price on request"
                              : formatCurrency(listing.price)}
                          </p>
                          {listing.deposit != null && Number(listing.deposit) > 0 && (
                            <p className="mt-1 text-xs font-medium text-mute">
                              Deposit: {formatCurrency(listing.deposit)}
                            </p>
                          )}
                        </div>
                      </div>

                      {listing.description && (
                        <p className="text-sm leading-relaxed text-mute">
                          {listing.description}
                        </p>
                      )}

                      <dl className="grid grid-cols-2 gap-3 rounded-xl border border-line bg-soft/40 p-4 text-xs sm:grid-cols-3">
                        <div>
                          <dt className="text-[11px] font-semibold uppercase tracking-wider text-mute">
                            Unit / Type
                          </dt>
                          <dd className="mt-1 font-semibold text-ink">
                            {unitDisplay}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[11px] font-semibold uppercase tracking-wider text-mute">
                            Listing Type
                          </dt>
                          <dd className="mt-1 font-semibold text-ink">
                            {listing.categoryName}
                          </dd>
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                          <dt className="text-[11px] font-semibold uppercase tracking-wider text-mute">
                            Availability
                          </dt>
                          <dd className="mt-1 font-semibold text-ink">
                            {listing.availabilityText}
                          </dd>
                        </div>
                      </dl>

                      {listing.amenityItems.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {listing.amenityItems.slice(0, 8).map((amenity, idx) => (
                            <span
                              key={`${amenity}-${idx}`}
                              className="rounded-full border border-line bg-soft/60 px-3 py-1 text-xs font-medium capitalize text-ink"
                            >
                              {amenity}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center justify-end border-t border-line pt-4">
                        <Link
                          href={listing.href}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary/90"
                        >
                          <span>View full details</span>
                          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : (
          <div className="rounded-xl border border-primary-100 bg-white p-12 text-center text-sm text-gray-500">
            {cards.length === 0
              ? "No published listings available yet."
              : "No published listings match these filters."}
          </div>
        )}
      </section>
    </div>
  );
}

function FilterSelect({ label, value, onChange, options, allLabel }) {
  return (
    <label className="block text-xs font-semibold text-gray-600">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1.5 w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm font-normal text-gray-800 outline-none focus:border-primary"
      >
        <option value="all">{allLabel}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

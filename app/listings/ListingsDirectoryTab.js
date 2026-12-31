"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Headphones,
  LayoutGrid,
  Maximize2,
  PanelLeftClose,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import ListingGradientCard from "@/app/_components/ListingGradientCard";
import { getBusinessHref } from "@/app/_lib/public-navigation";
import {
  DEFAULT_PROPERTY_IMAGE,
  getEntityImageUrl,
} from "@/app/_lib/media-url";

function listingImage(property, listing) {
  return (
    getEntityImageUrl(listing, "") ||
    getEntityImageUrl(listing?.unit, "") ||
    getEntityImageUrl(property, DEFAULT_PROPERTY_IMAGE)
  );
}

function extractAmenityList(amenities) {
  if (!amenities) return [];
  if (Array.isArray(amenities)) {
    return amenities
      .map((item) => {
        if (item == null || item === false) return "";
        if (typeof item === "string" || typeof item === "number") {
          return String(item).trim();
        }
        if (typeof item === "object") {
          return String(item.name || item.label || item.title || "").trim();
        }
        return "";
      })
      .filter(Boolean);
  }
  if (typeof amenities === "object") {
    return Object.entries(amenities)
      .filter(([, val]) => val !== false && val != null && val !== "")
      .map(([key, val]) => {
        const cleanKey = key
          .replace(/[_-]+/g, " ")
          .replace(/([a-z])([A-Z])/g, "$1 $2")
          .trim();
        if (
          typeof val === "string" &&
          val.trim() &&
          val.trim().toLowerCase() !== "true"
        ) {
          return `${cleanKey}: ${val.trim()}`;
        }
        if (typeof val === "number") {
          return `${cleanKey}: ${val}`;
        }
        return cleanKey;
      });
  }
  if (typeof amenities === "string") {
    return amenities
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeModeParam(rawType) {
  const val = String(rawType || "").trim().toLowerCase();
  if (val === "shortlet" || val === "short_let" || val === "short-let" || val === "stays") {
    return "shortlet";
  }
  if (val === "rent" || val === "lease" || val === "long-stays") {
    return "rent";
  }
  if (val === "buy" || val === "sale" || val === "for-sale") {
    return "buy";
  }
  return "all";
}

function modeToCategory(mode) {
  if (mode === "shortlet") return "Shortlet";
  if (mode === "rent") return "For Rent";
  if (mode === "buy") return "For Sale";
  return "all";
}

function categoryToMode(cat) {
  if (cat === "Shortlet") return "shortlet";
  if (cat === "For Rent") return "rent";
  if (cat === "For Sale") return "buy";
  return "all";
}

function formatListingPrice(amount, currency = "NGN") {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric) || numeric <= 0) return "Price on request";
  const code = String(currency || "NGN").trim().toUpperCase();
  try {
    return new Intl.NumberFormat(code === "NGN" ? "en-NG" : "en-US", {
      style: "currency",
      currency: code,
      maximumFractionDigits: 0,
    }).format(numeric);
  } catch {
    return code === "NGN"
      ? `₦${numeric.toLocaleString()}`
      : `${code} ${numeric.toLocaleString()}`;
  }
}

const MODE_COPY = {
  all: {
    titlePrefix: "Find your next stay in Lagos",
    subtitle: "Verified homes, booked and paid in minutes. Experience Ease.",
    sectionTitle: "Stays you can book today",
    resetLabel: "See all stays",
  },
  shortlet: {
    titlePrefix: "Find your next stay in Lagos",
    subtitle: "Verified homes, booked and paid in minutes. Experience Ease.",
    sectionTitle: "Stays you can book today",
    resetLabel: "See all stays",
  },
  rent: {
    titlePrefix: "Find a home to rent",
    subtitle: "Verified listings. Book an inspection and an agent calls you back.",
    sectionTitle: "Long stays & rentals",
    resetLabel: "See all rentals",
  },
  buy: {
    titlePrefix: "Find a home to buy",
    subtitle: "Verified listings, clear prices. Our sales team handles the inspection.",
    sectionTitle: "Homes for sale",
    resetLabel: "See all homes",
  },
};

const PRESET_AREAS = ["Lekki", "Ikoyi", "Victoria Island", "Yaba", "Ikeja GRA", "Ajah"];

const TRUST_PILLARS = [
  {
    icon: ShieldCheck,
    title: "Verified homes",
    description: "Every listing is checked before it goes live. What you see is what you get.",
  },
  {
    icon: CreditCard,
    title: "Secure payment",
    description: "Pay on Xpacy by card or transfer. Your money is protected until check-in.",
  },
  {
    icon: Headphones,
    title: "Support when you need it",
    description: "A real person on WhatsApp before, during and after your stay.",
  },
  {
    icon: RotateCcw,
    title: "Clear refund rules",
    description: "Cancellation terms shown before you pay. Deposits returned after checkout.",
  },
];

function buildPageNumbers(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  if (start > 2) pages.push("ellipsis-start");
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }
  if (end < totalPages - 1) pages.push("ellipsis-end");
  pages.push(totalPages);
  return pages;
}

export default function ListingsDirectoryTab({
  listings = [],
  organization = null,
  organizationId = "",
  pagination = null,
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const basePath = pathname === "/" ? "/" : "/listings";

  const initialMode = normalizeModeParam(searchParams.get("type"));
  const [listingMode, setListingMode] = useState(initialMode);
  const [where, setWhere] = useState(() => searchParams.get("where") || "");
  const [propertyType, setPropertyType] = useState(() => searchParams.get("propertyType") || "all");
  const [bedrooms, setBedrooms] = useState(() => searchParams.get("bedrooms") || "");
  const [budget, setBudget] = useState(() => searchParams.get("budget") || "");
  const [minPrice, setMinPrice] = useState(() => searchParams.get("minPrice") || "");
  const [maxPrice, setMaxPrice] = useState(() => searchParams.get("maxPrice") || "");
  const [payRent, setPayRent] = useState(() =>
    searchParams.get("payRent") === "monthly" ? "monthly" : "yearly"
  );
  const [checkIn, setCheckIn] = useState(() => searchParams.get("checkIn") || "");
  const [checkOut, setCheckOut] = useState(() => searchParams.get("checkOut") || "");
  const [guests, setGuests] = useState(() => searchParams.get("guests") || "");

  const [search, setSearch] = useState(() => searchParams.get("q") || "");
  const [category, setCategory] = useState(() => modeToCategory(initialMode));
  const [status, setStatus] = useState("all");
  const [unitType, setUnitType] = useState(() => searchParams.get("propertyType") || "all");
  const [availability, setAvailability] = useState("all");
  const [view, setView] = useState("grid");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const urlKey = searchParams.toString();
  useEffect(() => {
    const nextMode = normalizeModeParam(searchParams.get("type"));
    setListingMode(nextMode);
    setCategory(modeToCategory(nextMode));
    setWhere(searchParams.get("where") || "");
    const nextPropType = searchParams.get("propertyType") || "all";
    setPropertyType(nextPropType);
    setUnitType(nextPropType);
    setBedrooms(searchParams.get("bedrooms") || "");
    setBudget(searchParams.get("budget") || "");
    setMinPrice(searchParams.get("minPrice") || "");
    setMaxPrice(searchParams.get("maxPrice") || "");
    setPayRent(searchParams.get("payRent") === "monthly" ? "monthly" : "yearly");
    setCheckIn(searchParams.get("checkIn") || "");
    setCheckOut(searchParams.get("checkOut") || "");
    setGuests(searchParams.get("guests") || "");
    setSearch(searchParams.get("q") || "");
  }, [urlKey, searchParams]);

  const activeFilterCount = [
    Boolean(search.trim()),
    Boolean(where.trim()),
    category !== "all",
    status !== "all",
    unitType !== "all",
    propertyType !== "all",
    Boolean(bedrooms),
    Boolean(budget),
    Boolean(minPrice),
    Boolean(maxPrice),
    Boolean(checkIn),
    Boolean(checkOut),
    Boolean(guests),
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
            listing.title ||
            property.property_name ||
            property.name ||
            property.title ||
            "Property listing";
          const locationString =
            typeof listing.location === "string" ? listing.location.trim() : "";
          const locationParts = locationString
            ? locationString
                .split(",")
                .map((part) => part.trim())
                .filter(Boolean)
            : [];
          const city =
            property.city ||
            (listing.location && typeof listing.location === "object"
              ? listing.location.city
              : "") ||
            (locationParts.length >= 2
              ? locationParts[1]
              : locationParts[0] || "");
          const state =
            property.state ||
            (listing.location && typeof listing.location === "object"
              ? listing.location.state
              : "") ||
            (locationParts.length >= 3 ? locationParts[2] : "");
          const address =
            locationString ||
            [property.address, city, state].filter(Boolean).join(", ");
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

          const resolvedUnitType =
            listing.unit?.unitType ||
            property.property_type ||
            property.propertyType ||
            property.type ||
            "Not specified";

          const bedroomCount = Number(
            listing.unit?.bedrooms ?? property.total_bedrooms ?? NaN
          );
          const maxGuestsCount = Number(
            listing.maxGuests ??
              listing.unit?.maxGuests ??
              (Number.isFinite(bedroomCount) && bedroomCount > 0
                ? bedroomCount * 2
                : NaN)
          );

          const specParts = [];
          if (Number.isFinite(bedroomCount) && bedroomCount > 0) {
            specParts.push(`${bedroomCount} bedroom ${resolvedUnitType !== "Not specified" ? resolvedUnitType.toLowerCase() : "home"}`);
          } else if (resolvedUnitType !== "Not specified") {
            specParts.push(resolvedUnitType);
          }
          if (
            (categoryName === "Shortlet" || listing.maxGuests != null) &&
            Number.isFinite(maxGuestsCount) &&
            maxGuestsCount > 0
          ) {
            specParts.push(`${maxGuestsCount} guests`);
          } else if (city || address) {
            specParts.push(city || address);
          }

          return {
            ...listing,
            key: listingId || `${listing.propertyId}-${index}`,
            property,
            name,
            city,
            address,
            categoryName,
            href,
            image: listingImage(property, listing),
            price: listing.price ?? property.property_price ?? property.price,
            unitName:
              listing.unit?.unitNumber ||
              listing.unit?.unitType ||
              "Not specified",
            resolvedUnitType,
            specSummary: specParts.join(" · ") || address || "Verified Xpacy listing",
            availabilityText: formatAvailabilityText(listing.availability),
            amenityItems: extractAmenityList(
              listing.amenities ?? property.amenities
            ),
          };
        }),
    [listings, organizationId]
  );

  const areaChips = useMemo(() => {
    const seen = new Set(PRESET_AREAS.map((a) => a.toLowerCase()));
    const dynamicCities = [];
    for (const item of cards) {
      const candidate = String(item.city || "").trim();
      if (!candidate) continue;
      const lower = candidate.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        dynamicCities.push(candidate);
      }
      if (dynamicCities.length >= 4) break;
    }
    return [...PRESET_AREAS, ...dynamicCities];
  }, [cards]);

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

  const syncUrlParams = (overrides = {}) => {
    const next = {
      type: listingMode,
      where,
      propertyType,
      bedrooms,
      budget,
      minPrice,
      maxPrice,
      payRent,
      checkIn,
      checkOut,
      guests,
      q: search,
      ...overrides,
    };

    const params = new URLSearchParams();
    if (organizationId) params.set("organizationId", organizationId);
    if (next.type && next.type !== "all") params.set("type", next.type);
    if (next.where?.trim()) params.set("where", next.where.trim());
    if (next.q?.trim()) params.set("q", next.q.trim());
    if (next.propertyType && next.propertyType !== "all") {
      params.set("propertyType", next.propertyType);
    }
    if (next.bedrooms) params.set("bedrooms", next.bedrooms);

    if (next.type === "rent" || next.type === "shortlet") {
      if (next.budget) params.set("budget", next.budget);
    } else {
      if (next.minPrice) params.set("minPrice", next.minPrice);
      if (next.maxPrice) params.set("maxPrice", next.maxPrice);
    }

    if (next.type === "rent" && next.payRent) {
      params.set("payRent", next.payRent);
    }
    if (next.type === "shortlet") {
      if (next.checkIn) params.set("checkIn", next.checkIn);
      if (next.checkOut) params.set("checkOut", next.checkOut);
      if (next.guests) params.set("guests", next.guests);
    }

    const qs = params.toString();
    router.replace(qs ? `${basePath}?${qs}` : basePath, { scroll: false });
  };

  const handleModeSelect = (nextMode) => {
    setListingMode(nextMode);
    setCategory(modeToCategory(nextMode));
    syncUrlParams({ type: nextMode });
  };

  const handleAreaSelect = (areaName) => {
    const nextWhere =
      where.trim().toLowerCase() === areaName.toLowerCase() ? "" : areaName;
    setWhere(nextWhere);
    syncUrlParams({ where: nextWhere });
  };

  const handleHeroSearchSubmit = (event) => {
    event.preventDefault();
    syncUrlParams();
  };

  const handleClearFilters = () => {
    setSearch("");
    setWhere("");
    setListingMode("all");
    setCategory("all");
    setStatus("all");
    setUnitType("all");
    setPropertyType("all");
    setBedrooms("");
    setBudget("");
    setMinPrice("");
    setMaxPrice("");
    setPayRent("yearly");
    setCheckIn("");
    setCheckOut("");
    setGuests("");
    setAvailability("all");

    const params = new URLSearchParams();
    if (organizationId) params.set("organizationId", organizationId);
    const qs = params.toString();
    router.replace(qs ? `${basePath}?${qs}` : basePath, { scroll: false });
  };

  const jumpToMode = (nextMode) => {
    handleModeSelect(nextMode);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const visible = cards.filter((item) => {
    const query = search.trim().toLowerCase();
    const whereQuery = where.trim().toLowerCase();
    const searchableText =
      `${item.name} ${item.title || ""} ${item.address} ${item.description || ""} ${item.unitName}`.toLowerCase();

    const matchesSearch = !query || searchableText.includes(query);
    const matchesWhere = !whereQuery || searchableText.includes(whereQuery);
    const matchesCategory =
      category === "all" || item.categoryName === category;
    const matchesStatus =
      status === "all" ||
      String(item.status || "PUBLISHED").toUpperCase() === status;

    const selectedTypeFilter = unitType !== "all" ? unitType : propertyType;
    const matchesUnit =
      selectedTypeFilter === "all" ||
      String(item.resolvedUnitType || "").toLowerCase() ===
        String(selectedTypeFilter || "").toLowerCase();

    const itemBedrooms = Number(
      item.unit?.bedrooms ?? item.property?.total_bedrooms ?? NaN
    );
    const minBeds = Number(bedrooms);
    const matchesBedrooms =
      !bedrooms ||
      !Number.isFinite(minBeds) ||
      (Number.isFinite(itemBedrooms) && itemBedrooms >= minBeds);

    const itemPrice = Number(item.price);
    const hasPrice =
      item.price !== null &&
      item.price !== undefined &&
      item.price !== "" &&
      Number.isFinite(itemPrice);

    let matchesPrice = true;
    if (listingMode === "rent" || listingMode === "shortlet") {
      const maxBudget = Number(budget);
      if (budget && Number.isFinite(maxBudget) && maxBudget > 0 && hasPrice) {
        matchesPrice = itemPrice <= maxBudget;
      }
    } else {
      const minP = Number(minPrice);
      const maxP = Number(maxPrice);
      if (minPrice && Number.isFinite(minP) && minP >= 0 && hasPrice) {
        matchesPrice = matchesPrice && itemPrice >= minP;
      }
      if (maxPrice && Number.isFinite(maxP) && maxP > 0 && hasPrice) {
        matchesPrice = matchesPrice && itemPrice <= maxP;
      }
    }

    const minGuests = Number(guests);
    const itemCapacity = Number(
      item.maxGuests ??
        item.unit?.maxGuests ??
        (Number.isFinite(itemBedrooms) && itemBedrooms > 0
          ? itemBedrooms * 2
          : NaN)
    );
    const matchesGuests =
      listingMode !== "shortlet" ||
      !guests ||
      !Number.isFinite(minGuests) ||
      !Number.isFinite(itemCapacity) ||
      itemCapacity >= minGuests;

    const billing = String(item.billingCycle || item.billing_cycle || "").toLowerCase();
    const matchesPayRent =
      listingMode !== "rent" ||
      !billing ||
      (payRent === "monthly"
        ? billing.includes("month")
        : billing.includes("year") || billing.includes("ann"));

          const matchesAvailability =
            availability === "all" ||
            (availability === "specified"
              ? item.availabilityText !== "Not specified"
              : item.availabilityText === "Not specified");

    return (
      matchesSearch &&
      matchesWhere &&
      matchesCategory &&
      matchesStatus &&
      matchesUnit &&
      matchesBedrooms &&
      matchesPrice &&
      matchesGuests &&
      matchesPayRent &&
      matchesAvailability
    );
  });

  const activeCopy = MODE_COPY[listingMode] || MODE_COPY.all;
  const heroHeadline = where.trim()
    ? listingMode === "rent"
      ? `Find a home to rent in ${where.trim()}.`
      : listingMode === "buy"
        ? `Find a home to buy in ${where.trim()}.`
        : `Find your next stay in ${where.trim()}.`
    : `${activeCopy.titlePrefix}.`;

  const statsHref = organizationId
    ? `/listings/statistics?organizationId=${encodeURIComponent(organizationId)}`
    : "/listings/statistics";
  const businessHref = getBusinessHref(organizationId);

  const currentPage = Math.max(1, Number(pagination?.page) || 1);
  const pageLimit = Math.max(1, Number(pagination?.limit) || 20);
  const rawTotal = Number(pagination?.total);
  const totalCount =
    Number.isFinite(rawTotal) && rawTotal >= 0 ? rawTotal : cards.length;
  const totalPages = Math.max(1, Number(pagination?.totalPages) || 1);
  const startItem = totalCount > 0 ? (currentPage - 1) * pageLimit + 1 : 0;
  const endItem =
    totalCount > 0 ? Math.min(startItem + cards.length - 1, totalCount) : 0;
  const pageNumbers = buildPageNumbers(currentPage, totalPages);

  const handlePageChange = (nextPage) => {
    const safePage = Math.min(totalPages, Math.max(1, Number(nextPage) || 1));
    if (safePage === currentPage) return;
    const params = new URLSearchParams(searchParams.toString());
    if (safePage <= 1) {
      params.delete("page");
    } else {
      params.set("page", String(safePage));
    }
    const qs = params.toString();
    router.push(qs ? `${basePath}?${qs}` : basePath, { scroll: true });
  };

  const getPriceSuffix = (listing) => {
    if (listing.categoryName === "Shortlet") return " / night";
    if (listing.categoryName === "For Rent") {
      const cycle = String(listing.billingCycle || listing.billing_cycle || "").toLowerCase();
      return cycle.includes("month") ? " / month" : " / year";
    }
    return "";
  };

  return (
    <div className="space-y-12 pb-16">
      {/* 1. Hero Search Band */}
      <section
        id="listings-hero"
        className="border-b border-line bg-[#F7F4ED] dark:bg-soft/35"
      >
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {organization?.name ? (
              <span className="inline-flex items-center rounded-full border border-line bg-card px-3 py-1 text-xs font-semibold text-ink">
                {organization.name} Listings
              </span>
            ) : (
              <span className="sr-only">Xpacy Marketplace</span>
            )}
            <Link
              href={statsHref}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:bg-soft"
            >
              <BarChart3 className="h-3.5 w-3.5 text-[#B8925A]" aria-hidden="true" />
              <span>Listing Statistics</span>
            </Link>
          </div>

          <div className="mt-3 max-w-3xl space-y-2">
            <h1 className="font-sans text-3xl font-extrabold tracking-tight text-ink sm:text-4xl lg:text-[42px]">
              {heroHeadline}
            </h1>
            <p className="text-sm text-mute sm:text-base">{activeCopy.subtitle}</p>
          </div>

          {/* Mode selector pills */}
          <div className="mt-6 flex flex-wrap items-center gap-2">
            {[
              { id: "all", label: "All" },
              { id: "shortlet", label: "Shortlet" },
              { id: "rent", label: "Rent" },
              { id: "buy", label: "Buy" },
            ].map((tab) => {
              const isActive = listingMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleModeSelect(tab.id)}
                  className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
                    isActive
                      ? "bg-[#0F223A] text-white dark:bg-white dark:text-[#0F223A]"
                      : "border border-line bg-card text-ink hover:bg-soft"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Dynamic Horizontal Search Bar */}
          <form
            onSubmit={handleHeroSearchSubmit}
            className="mt-4 flex flex-col gap-3 rounded-2xl border border-line bg-card p-3 shadow-md md:flex-row md:items-center md:gap-0 md:p-2"
          >
            {/* WHERE */}
            <div className="min-w-0 flex-1 px-3 py-1.5">
              <label
                htmlFor="hero-where"
                className="block text-[10px] font-bold uppercase tracking-wider text-ink"
              >
                Where
              </label>
              <input
                id="hero-where"
                type="text"
                value={where}
                onChange={(e) => setWhere(e.target.value)}
                placeholder={
                  listingMode === "buy"
                    ? "Ikoyi, Lekki, Ajah..."
                    : listingMode === "rent"
                      ? "Lekki, Yaba, Ikeja GRA..."
                      : "Lekki, Ikoyi, Victoria Island"
                }
                className="mt-0.5 w-full bg-transparent text-sm text-ink placeholder:text-mute focus:outline-none"
              />
            </div>

            {listingMode === "shortlet" || listingMode === "all" ? (
              <>
                <div className="min-w-0 flex-1 border-t border-line px-3 py-1.5 md:border-l md:border-t-0">
                  <label
                    htmlFor="hero-checkin"
                    className="block text-[10px] font-bold uppercase tracking-wider text-ink"
                  >
                    Check in
                  </label>
                  <input
                    id="hero-checkin"
                    type="date"
                    value={checkIn}
                    onChange={(e) => setCheckIn(e.target.value)}
                    className="mt-0.5 w-full bg-transparent text-sm text-ink focus:outline-none"
                  />
                </div>

                <div className="min-w-0 flex-1 border-t border-line px-3 py-1.5 md:border-l md:border-t-0">
                  <label
                    htmlFor="hero-checkout"
                    className="block text-[10px] font-bold uppercase tracking-wider text-ink"
                  >
                    Check out
                  </label>
                  <input
                    id="hero-checkout"
                    type="date"
                    value={checkOut}
                    min={checkIn || undefined}
                    onChange={(e) => setCheckOut(e.target.value)}
                    className="mt-0.5 w-full bg-transparent text-sm text-ink focus:outline-none"
                  />
                </div>

                <div className="min-w-0 flex-1 border-t border-line px-3 py-1.5 md:border-l md:border-t-0">
                  <label
                    htmlFor="hero-guests"
                    className="block text-[10px] font-bold uppercase tracking-wider text-ink"
                  >
                    Guests
                  </label>
                  <select
                    id="hero-guests"
                    value={guests}
                    onChange={(e) => setGuests(e.target.value)}
                    className="mt-0.5 w-full bg-card text-sm text-ink focus:outline-none"
                  >
                    <option value="">Add guests</option>
                    <option value="1">1+ guest</option>
                    <option value="2">2+ guests</option>
                    <option value="4">4+ guests</option>
                    <option value="6">6+ guests</option>
                    <option value="8">8+ guests</option>
                  </select>
                </div>
              </>
            ) : (
              <>
                <div className="min-w-0 flex-1 border-t border-line px-3 py-1.5 md:border-l md:border-t-0">
                  <label
                    htmlFor="hero-property-type"
                    className="block text-[10px] font-bold uppercase tracking-wider text-ink"
                  >
                    Property type
                  </label>
                  <select
                    id="hero-property-type"
                    value={propertyType}
                    onChange={(e) => {
                      setPropertyType(e.target.value);
                      setUnitType(e.target.value);
                    }}
                    className="mt-0.5 w-full bg-card text-sm text-ink focus:outline-none"
                  >
                    <option value="all">
                      {listingMode === "buy"
                        ? "Detached, terrace, land..."
                        : "Apartment, duplex..."}
                    </option>
                    {availableUnitTypes.map((typeOption) => (
                      <option key={typeOption} value={typeOption}>
                        {typeOption}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="min-w-0 flex-1 border-t border-line px-3 py-1.5 md:border-l md:border-t-0">
                  <label
                    htmlFor="hero-bedrooms"
                    className="block text-[10px] font-bold uppercase tracking-wider text-ink"
                  >
                    Bedrooms
                  </label>
                  <select
                    id="hero-bedrooms"
                    value={bedrooms}
                    onChange={(e) => setBedrooms(e.target.value)}
                    className="mt-0.5 w-full bg-card text-sm text-ink focus:outline-none"
                  >
                    <option value="">Any</option>
                    <option value="1">1+ bedroom</option>
                    <option value="2">2+ bedrooms</option>
                    <option value="3">3+ bedrooms</option>
                    <option value="4">4+ bedrooms</option>
                    <option value="5">5+ bedrooms</option>
                  </select>
                </div>

                {listingMode === "rent" ? (
                  <>
                    <div className="min-w-0 flex-1 border-t border-line px-3 py-1.5 md:border-l md:border-t-0">
                      <label
                        htmlFor="hero-rent-budget"
                        className="block text-[10px] font-bold uppercase tracking-wider text-ink"
                      >
                        Budget
                      </label>
                      <input
                        id="hero-rent-budget"
                        type="number"
                        min={0}
                        value={budget}
                        onChange={(e) => setBudget(e.target.value)}
                        placeholder="Up to ₦"
                        className="mt-0.5 w-full bg-transparent text-sm text-ink placeholder:text-mute focus:outline-none"
                      />
                    </div>

                    <div className="shrink-0 border-t border-line px-3 py-1.5 md:border-l md:border-t-0">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-ink">
                        Pay rent
                      </span>
                      <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-soft p-0.5">
                        {[
                          { id: "yearly", label: "Yearly" },
                          { id: "monthly", label: "Monthly" },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setPayRent(opt.id)}
                            className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                              payRent === opt.id
                                ? "bg-[#0F223A] text-white dark:bg-white dark:text-[#0F223A]"
                                : "text-ink hover:bg-card"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="min-w-0 flex-[1.2] border-t border-line px-3 py-1.5 md:border-l md:border-t-0">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-ink">
                      Price range
                    </span>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <input
                        aria-label="Minimum price"
                        type="number"
                        min={0}
                        value={minPrice}
                        onChange={(e) => setMinPrice(e.target.value)}
                        placeholder="₦ min"
                        className="w-full min-w-0 bg-transparent text-sm text-ink placeholder:text-mute focus:outline-none"
                      />
                      <span className="text-xs text-mute">to</span>
                      <input
                        aria-label="Maximum price"
                        type="number"
                        min={0}
                        value={maxPrice}
                        onChange={(e) => setMaxPrice(e.target.value)}
                        placeholder="₦ max"
                        className="w-full min-w-0 bg-transparent text-sm text-ink placeholder:text-mute focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </>
            )}

            <button
              type="submit"
              className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F223A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#193354] dark:bg-white dark:text-[#0F223A] dark:hover:bg-white/90 md:ml-2"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>Search</span>
            </button>
          </form>
        </div>
      </section>

      {/* Main Content Container */}
      <div className="mx-auto max-w-7xl space-y-14 px-4 sm:px-6 lg:px-8">
        {/* 2. Area Quick-Filter Chips */}
        <div className="-mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setWhere("");
              syncUrlParams({ where: "" });
            }}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              !where.trim()
                ? "bg-[#0F223A] text-white dark:bg-white dark:text-[#0F223A]"
                : "border border-line bg-card text-ink hover:bg-soft"
            }`}
          >
            All areas
          </button>
          {areaChips.map((area) => {
            const isActive = where.trim().toLowerCase() === area.toLowerCase();
            return (
              <button
                key={area}
                type="button"
                onClick={() => handleAreaSelect(area)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  isActive
                    ? "bg-[#0F223A] text-white dark:bg-white dark:text-[#0F223A]"
                    : "border border-line bg-card text-mute hover:bg-soft hover:text-ink"
                }`}
              >
                {area}
              </button>
            );
          })}
        </div>

        {/* 3. Listings Directory Grid */}
        <div className="flex flex-col gap-6 md:flex-row">
          {isSidebarOpen && (
            <aside
              id="listings-filter-sidebar"
              className="h-fit w-full shrink-0 rounded-2xl border border-line bg-card p-5 shadow-xs md:sticky md:top-24 md:w-[280px]"
            >
              <div className="mb-5 flex items-center justify-between gap-2 border-b border-line pb-4">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-[#B8925A]" aria-hidden="true" />
                  <h2 className="font-bold text-ink">Filter listings</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setIsSidebarOpen(false)}
                  aria-label="Minimize filters sidebar"
                  title="Minimize filters"
                  className="cursor-pointer rounded-lg p-1.5 text-mute transition-colors hover:bg-soft hover:text-ink"
                >
                  <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-4">
                <label className="block text-xs font-semibold text-mute">
                  Search listings
                  <span className="relative mt-1.5 block">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" />
                    <input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Name, location, unit..."
                      className="w-full rounded-lg border border-line bg-canvas py-2.5 pl-9 pr-3 text-sm font-normal text-ink placeholder:text-mute outline-none focus:border-[#B8925A]"
                    />
                  </span>
                </label>

                <FilterSelect
                  label="Listing type"
                  value={category}
                  onChange={(val) => {
                    setCategory(val);
                    setListingMode(categoryToMode(val));
                  }}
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
                  onChange={(val) => {
                    setUnitType(val);
                    setPropertyType(val);
                  }}
                  options={availableUnitTypes}
                  allLabel="All unit types"
                />

                <label className="block text-xs font-semibold text-mute">
                  Availability
                  <select
                    value={availability}
                    onChange={(event) => setAvailability(event.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-line bg-canvas px-3 py-2.5 text-sm font-normal text-ink outline-none focus:border-[#B8925A]"
                  >
                    <option value="all">Any availability</option>
                    <option value="specified">Availability provided</option>
                    <option value="unspecified">Not specified</option>
                  </select>
                </label>

                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="w-full cursor-pointer rounded-xl border border-line bg-soft px-3 py-2.5 text-sm font-bold text-ink transition hover:bg-card"
                >
                  Clear filters
                </button>
              </div>
            </aside>
          )}

          <section className="min-w-0 flex-1 space-y-6">
            {/* Section Title & Controls Row */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-baseline gap-3">
                <h2 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
                  {activeCopy.sectionTitle}
                </h2>
                <span className="text-xs font-semibold text-mute">
                  ({visible.length} {visible.length === 1 ? "listing" : "listings"})
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold text-[#8A6732] underline-offset-4 hover:underline dark:text-[#E5C68E]"
                  >
                    {activeCopy.resetLabel}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsSidebarOpen((prev) => !prev)}
                  aria-expanded={isSidebarOpen}
                  aria-controls="listings-filter-sidebar"
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-line bg-card px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:bg-soft"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#B8925A]" aria-hidden="true" />
                  <span>{isSidebarOpen ? "Hide filters" : "Filters"}</span>
                  {activeFilterCount > 0 && (
                    <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0F223A] px-1 text-[10px] font-bold text-white dark:bg-white dark:text-[#0F223A]">
                      {activeFilterCount}
                    </span>
                  )}
                </button>

                <div
                  className="flex items-center gap-1 rounded-full border border-line bg-card p-0.5"
                  aria-label="Listing view"
                >
                  <button
                    type="button"
                    onClick={() => setView("grid")}
                    aria-label="Grid view"
                    aria-pressed={view === "grid"}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                      view === "grid"
                        ? "bg-[#0F223A] text-white dark:bg-white dark:text-[#0F223A]"
                        : "text-mute hover:text-ink"
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Grid</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setView("full")}
                    aria-label="Full page view"
                    aria-pressed={view === "full"}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                      view === "full"
                        ? "bg-[#0F223A] text-white dark:bg-white dark:text-[#0F223A]"
                        : "text-mute hover:text-ink"
                    }`}
                  >
                    <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Full</span>
                  </button>
                </div>
              </div>
            </div>

            {visible.length ? (
              view === "grid" ? (
                <div
                  className={`grid grid-cols-1 gap-6 sm:grid-cols-2 ${
                    isSidebarOpen ? "lg:grid-cols-3" : "lg:grid-cols-4"
                  }`}
                >
                  {visible.map((listing) => {
                    const isManaged = listing.categoryName === "Shortlet";
                    return (
                      <Link
                        key={listing.key}
                        href={listing.href}
                        className="group flex flex-col focus:outline-none"
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-line bg-[#EFECE4] dark:bg-soft">
                          <img
                            src={listing.image}
                            alt={listing.title || listing.name}
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                          />
                          <span
                            className={`absolute left-3 top-3 inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-wide shadow-xs ${
                              isManaged
                                ? "bg-[#0F223A] text-white"
                                : "border border-line bg-card/90 text-ink backdrop-blur-xs"
                            }`}
                          >
                            {isManaged ? "Managed by Xpacy" : "Verified"}
                          </span>
                        </div>

                        <div className="mt-3 space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="truncate text-sm font-bold text-ink transition-colors group-hover:text-[#8A6732] dark:group-hover:text-[#E5C68E]">
                              {listing.name || listing.title}
                            </h3>
                            <span className="shrink-0 text-[11px] font-medium text-mute">
                              {listing.categoryName}
                            </span>
                          </div>
                          <p className="truncate text-xs text-mute">
                            {listing.specSummary}
                          </p>
                          <p className="pt-0.5 text-sm font-bold text-ink">
                            {formatListingPrice(listing.price, listing.currency)}
                            {listing.price ? (
                              <span className="font-normal text-mute">
                                {getPriceSuffix(listing)}
                              </span>
                            ) : null}
                          </p>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col gap-6">
                  {visible.map((listing) => {
                    const isManaged = listing.categoryName === "Shortlet";
                    return (
                      <ListingGradientCard
                        key={listing.key}
                        listing={listing}
                        href={listing.href}
                        title={listing.title || listing.name}
                        propertyName={listing.name}
                        location={listing.address || "Location available on request"}
                        listingType={listing.categoryName}
                        status={listing.status || "PUBLISHED"}
                        badge={
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-wide shadow-xs ${
                              isManaged
                                ? "bg-[#0F223A] text-white"
                                : "border border-line bg-card/90 text-ink backdrop-blur-xs"
                            }`}
                          >
                            {isManaged ? "Managed by Xpacy" : "Verified"}
                          </span>
                        }
                        price={listing.price}
                        deposit={listing.deposit}
                        maxGuests={listing.maxGuests}
                        currency={listing.currency}
                        unitDisplay={
                          listing.unit?.unitNumber
                            ? `Unit ${listing.unit.unitNumber}`
                            : listing.resolvedUnitType
                        }
                        availabilityText={listing.availabilityText}
                        amenities={listing.amenityItems}
                        image={listing.image}
                        size="full"
                      />
                    );
                  })}
                </div>
              )
            ) : (
              <div className="rounded-2xl border border-line bg-card p-12 text-center">
                <p className="text-sm font-medium text-mute">
                  {cards.length === 0
                    ? "No published listings available yet."
                    : "No published listings match these filters."}
                </p>
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="mt-4 inline-flex cursor-pointer items-center rounded-full bg-[#0F223A] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#193354] dark:bg-white dark:text-[#0F223A]"
                  >
                    Reset filters
                  </button>
                )}
              </div>
            )}

            {(totalCount > 0 || totalPages > 1) && (
              <nav
                aria-label="Listings pagination"
                className="flex flex-col items-center justify-between gap-4 border-t border-line pt-6 sm:flex-row"
              >
                <p className="text-xs text-mute">
                  {totalCount > 0 ? (
                    <>
                      Showing{" "}
                      <span className="font-semibold text-ink tabular-nums">
                        {startItem.toLocaleString()}–{endItem.toLocaleString()}
                      </span>{" "}
                      of{" "}
                      <span className="font-semibold text-ink tabular-nums">
                        {totalCount.toLocaleString()}
                      </span>{" "}
                      listing{totalCount === 1 ? "" : "s"}
                      {activeFilterCount > 0 && visible.length !== cards.length
                        ? ` (${visible.length} shown on this page after filters)`
                        : ""}
                    </>
                  ) : (
                    <>
                      Page {currentPage} of {totalPages}
                    </>
                  )}
                </p>

                {totalPages > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={currentPage <= 1}
                      onClick={() => handlePageChange(currentPage - 1)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-line bg-card px-3.5 py-2 text-xs font-semibold text-ink transition hover:bg-soft disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Previous</span>
                    </button>

                    {pageNumbers.map((entry) =>
                      typeof entry === "number" ? (
                        <button
                          key={entry}
                          type="button"
                          onClick={() => handlePageChange(entry)}
                          aria-current={entry === currentPage ? "page" : undefined}
                          className={`inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-full px-2.5 text-xs font-semibold tabular-nums transition ${
                            entry === currentPage
                              ? "bg-[#0F223A] text-white dark:bg-white dark:text-[#0F223A]"
                              : "border border-line bg-card text-ink hover:bg-soft"
                          }`}
                        >
                          {entry}
                        </button>
                      ) : (
                        <span
                          key={entry}
                          aria-hidden="true"
                          className="px-1 text-xs text-mute"
                        >
                          …
                        </span>
                      )
                    )}

                    <button
                      type="button"
                      disabled={currentPage >= totalPages}
                      onClick={() => handlePageChange(currentPage + 1)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-line bg-card px-3.5 py-2 text-xs font-semibold text-ink transition hover:bg-soft disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <span>Next</span>
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </nav>
            )}
          </section>
        </div>

        {/* 4. Trust Pillars Strip */}
        <section
          aria-label="Why book with Xpacy"
          className="grid grid-cols-1 gap-8 border-y border-line py-10 sm:grid-cols-2 lg:grid-cols-4"
        >
          {TRUST_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div key={pillar.title} className="space-y-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-soft text-[#8A6732] dark:text-[#E5C68E]">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="text-sm font-bold text-ink">{pillar.title}</h3>
                <p className="text-xs leading-relaxed text-mute">
                  {pillar.description}
                </p>
              </div>
            );
          })}
        </section>

        {/* 5. Staying longer, or buying? */}
        <section className="space-y-6">
          <h2 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
            Staying longer, or buying?
          </h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Rentals Split Card */}
            <article className="flex flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-xs">
              <div className="aspect-[16/9] w-full overflow-hidden bg-soft">
                <img
                  src="/image1.png"
                  alt="Long stays and annual rental homes"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col justify-between gap-4 p-6">
                <div className="space-y-1.5">
                  <h3 className="text-lg font-bold text-ink">
                    Long stays and annual rent
                  </h3>
                  <p className="text-sm leading-relaxed text-mute">
                    Verified homes across Lagos. Tell us what you need and we will set up inspections.
                  </p>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => jumpToMode("rent")}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#0F223A] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#193354] dark:bg-white dark:text-[#0F223A]"
                  >
                    <span>Browse rentals</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>

            {/* Sales Split Card */}
            <article className="flex flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-xs">
              <div className="aspect-[16/9] w-full overflow-hidden bg-soft">
                <img
                  src="/image2.png"
                  alt="Homes for sale"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col justify-between gap-4 p-6">
                <div className="space-y-1.5">
                  <h3 className="text-lg font-bold text-ink">Homes for sale</h3>
                  <p className="text-sm leading-relaxed text-mute">
                    Verified titles, clear prices. Book an inspection and our sales team takes it from there.
                  </p>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => jumpToMode("buy")}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#0F223A] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#193354] dark:bg-white dark:text-[#0F223A]"
                  >
                    <span>Browse homes</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          </div>
        </section>

        {/* 6. Dark Navy Xpacy For Business CTA Banner */}
        <section className="rounded-2xl bg-[#0B1C31] px-6 py-8 text-white shadow-lg sm:px-10 sm:py-10">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-xl space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C8A46B]">
                XPACY FOR BUSINESS
              </p>
              <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Own or manage property in Lagos?
              </h2>
              <p className="text-sm leading-relaxed text-slate-300">
                List it on Xpacy, run it on our software, or let us manage it for you.
              </p>
            </div>
            <Link
              href={businessHref}
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#C8A46B] px-5 py-3 text-xs font-bold text-[#0B1C31] transition hover:bg-[#d6b680] sm:text-sm"
            >
              <span>Go to Xpacy For Business</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

function FilterSelect({ label, value, onChange, options, allLabel }) {
  return (
    <label className="block text-xs font-semibold text-mute">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1.5 w-full rounded-lg border border-line bg-canvas px-3 py-2.5 text-sm font-normal text-ink outline-none focus:border-[#B8925A]"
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

import Link from "next/link";
import { cookies } from "next/headers";
import {
    Building2,
    CheckCircle2,
    Clock,
    XCircle,
    ChevronLeft,
    Plus,
    Sparkles,
} from "lucide-react";
import DashboardGridItem from "@/app/_components/DashboardGridItems";
import DataTable from "@/app/_components/DataTable";
import EmptyState from "@/app/_components/EmptyState";
import StatusChips from "@/app/_components/StatusChips";
import ListingGradientCard from "@/app/_components/ListingGradientCard";
import ListingOptionsMenu from "@/app/_components/ListingOptionsMenu";
import { fetchPropertyDashboardListings } from "@/app/_lib/dashboard-listings";
import { DEFAULT_PROPERTY_IMAGE, getEntityImageUrl } from "@/app/_lib/media-url";
import { formatCurrency } from "@/app/_lib/utils";
import DataErrorNotice from "@/app/_components/DataErrorNotice";

const headers = [
    { heading: "Listing" },
    { heading: "Unit" },
    { heading: "Location" },
    { heading: "Price", center: true },
    { heading: "Status", center: true },
    { heading: "" },
];

const valueFrom = (listing, keys, fallback = "—") => {
    for (const key of keys) {
        const value = key
            .split(".")
            .reduce((object, part) => object?.[part], listing);
        if (value !== undefined && value !== null && value !== "") return value;
    }
    return fallback;
};

const statusOf = (listing) =>
    String(valueFrom(listing, ["status", "listingStatus", "state"], "Unknown"));

const listingTitle = (listing, index) =>
    valueFrom(
        listing,
        ["title", "name", "listingTitle", "listingNumber", "reference", "id", "_id"],
        `Listing ${index + 1}`,
    );

const formatListingType = (listing) => {
    const raw = String(
        valueFrom(listing, ["listingType", "listing_type"], "")
    ).trim();
    if (!raw) return "Listing";
    const upper = raw.toUpperCase();
    if (upper === "RENT") return "Rent";
    if (upper === "SHORTLET") return "Shortlet";
    if (upper === "SALE") return "Sale";
    return raw
        .replace(/[_-]+/g, " ")
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase());
};

const currencyOf = (listing) =>
    String(valueFrom(listing, ["currency"], "NGN")).trim().toUpperCase();

const maxGuestsOf = (listing) => {
    const raw = Number(listing?.maxGuests);
    return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : null;
};

const unitDisplay = (listing) => {
    const unit = listing.unit;
    if (unit?.unitNumber) return `Unit ${unit.unitNumber}`;
    if (unit?.name) return unit.name;
    if (unit?.unitType) return unit.unitType;
    return valueFrom(listing, ["unitNumber", "unit_number", "unitName"], "—");
};

const locationDisplay = (listing) => {
    if (typeof listing?.location === "string" && listing.location.trim()) {
        return listing.location.trim();
    }
    const city = valueFrom(
        listing,
        ["city", "property.city", "address.city", "location.city"],
        "",
    );
    const state = valueFrom(
        listing,
        ["state", "property.state", "address.state", "location.state"],
        "",
    );
    const country = valueFrom(
        listing,
        ["country", "property.country", "address.country", "location.country"],
        "",
    );
    const parts = [city, state, country].filter((p) => p && p !== "—");
    return parts.length ? parts.join(", ") : "—";
};

const priceAmount = (listing) =>
    valueFrom(
        listing,
        ["rentAmount", "rent_amount", "price", "amount", "monthlyRent"],
        null,
    );

export default async function UserListingsPage({ params, searchParams }) {
    const resolved = await params;
    const resolvedSearch = (await searchParams) || {};
    const id = resolved?.propertyId || resolved?.id;
    const rawUnitId = Array.isArray(resolvedSearch?.unitId)
        ? resolvedSearch.unitId[0]
        : resolvedSearch?.unitId;
    const unitId = String(rawUnitId || "").trim();
    const baseHref = `/dashboard/property-manager/properties/${id}`;
    const newListingHref = unitId
        ? `/admin/add-new-listing?propertyId=${encodeURIComponent(id)}&unitId=${encodeURIComponent(unitId)}&returnTo=${encodeURIComponent(`${baseHref}/listings?unitId=${unitId}`)}`
        : `/admin/add-new-listing?propertyId=${encodeURIComponent(id)}&returnTo=${encodeURIComponent(`${baseHref}/listings`)}`;

    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    const {
        listings: propertyListings,
        property,
        errorMessages: dataErrorMessages,
    } = await fetchPropertyDashboardListings({
        propertyId: id,
        token,
    });
    const propertyName = property?.name || property?.property_name || null;
    const list = unitId
        ? propertyListings.filter(
              (listing) =>
                  String(
                      listing?.unitId ||
                          listing?.unit?.id ||
                          listing?.unit?._id ||
                          ""
                  ).trim() === unitId
          )
        : propertyListings;
    const heroImage = getEntityImageUrl(list[0], DEFAULT_PROPERTY_IMAGE);

    const normalizedStatus = (listing) => statusOf(listing).toLowerCase();

    const activeCount = list.filter((l) =>
        ["active", "published", "available", "confirmed"].includes(
            normalizedStatus(l),
        ),
    ).length;
    const draftCount = list.filter((l) =>
        ["draft", "pending", "review"].includes(normalizedStatus(l)),
    ).length;
    const pausedOrInactiveCount = list.filter((l) =>
        [
            "paused",
            "inactive",
            "unpublished",
            "archived",
            "closed",
            "sold",
            "rented",
            "cancelled",
            "canceled",
        ].includes(normalizedStatus(l)),
    ).length;

    // Health signal: % of listings currently live
    const activeShare =
        list.length > 0 ? Math.round((activeCount / list.length) * 100) : 0;

    const heroStats = [
        {
            label: "All listings",
            value: list.length,
            hint: unitId ? "Filtered to this unit" : "For this property",
        },
        {
            label: "Published",
            value: activeCount,
            hint: "Live & published",
        },
        {
            label: "Draft",
            value: draftCount,
            hint: "Saved drafts",
        },
        {
            label: "Paused / Inactive",
            value: pausedOrInactiveCount,
            hint: "Paused or archived",
        },
    ];

    const today = new Date().toLocaleDateString("en-NG", {
        weekday: "long",
        day: "numeric",
        month: "short",
        year: "numeric",
    });

    const renderRow = (listing, index) => {
        const listingId = listing.id || listing._id;
        const listingPropertyId = String(
            listing?.propertyId ||
                listing?.property?.id ||
                listing?.property?._id ||
                id
        ).trim();
        const detailsHref = `/dashboard/property-manager/properties/${listingPropertyId}/listings/${listingId}`;
        const editHref = `/admin/add-new-listing?listingId=${encodeURIComponent(listingId)}&propertyId=${encodeURIComponent(listingPropertyId)}&returnTo=${encodeURIComponent(unitId ? `${baseHref}/listings?unitId=${unitId}` : `${baseHref}/listings`)}`;
        const thumbUrl = getEntityImageUrl(listing, DEFAULT_PROPERTY_IMAGE);
        const currency = currencyOf(listing);
        const guests = maxGuestsOf(listing);
        const typeLabel = formatListingType(listing);

        return (
            <tr
                key={listingId || index}
                className="border-b border-gray-100 text-sm last:border-0 transition-colors hover:bg-gray-50/60"
            >
                <td className="p-4 font-semibold text-primary">
                    <div className="flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src={thumbUrl}
                            alt=""
                            className="h-11 w-14 shrink-0 rounded-lg border border-line object-cover"
                        />
                        <div className="flex flex-col">
                            <Link href={detailsHref} className="hover:underline">
                                {listingTitle(listing, index)}
                            </Link>
                            <span className="text-xs font-normal text-gray-500">
                                {typeLabel}
                                {guests
                                    ? ` · Max ${guests} guest${guests === 1 ? "" : "s"}`
                                    : ""}
                            </span>
                        </div>
                    </div>
                </td>
                <td className="p-4 text-gray-700">{unitDisplay(listing)}</td>
                <td className="p-4 text-gray-600">{locationDisplay(listing)}</td>
                <td className="p-4 text-center font-bold text-gray-900">
                    {priceAmount(listing) === null
                        ? "—"
                        : formatCurrency(priceAmount(listing), currency)}
                </td>
                <td className="p-4 text-center">
                    <div className="flex justify-center">
                        <StatusChips status={statusOf(listing)} />
                    </div>
                </td>
                <td className="p-4 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                        <ListingOptionsMenu
                            listingId={listingId}
                            propertyId={listingPropertyId}
                            detailsHref={detailsHref}
                            editHref={editHref}
                            currentStatus={statusOf(listing)}
                        />
                    </div>
                </td>
            </tr>
        );
    };

    const renderMobileCard = (listing, index) => {
        const listingId = listing.id || listing._id;
        const listingPropertyId = String(
            listing?.propertyId ||
                listing?.property?.id ||
                listing?.property?._id ||
                id
        ).trim();
        const detailsHref = `/dashboard/property-manager/properties/${listingPropertyId}/listings/${listingId}`;
        const editHref = `/admin/add-new-listing?listingId=${encodeURIComponent(listingId)}&propertyId=${encodeURIComponent(listingPropertyId)}&returnTo=${encodeURIComponent(unitId ? `${baseHref}/listings?unitId=${unitId}` : `${baseHref}/listings`)}`;

        return (
            <ListingGradientCard
                key={listingId || index}
                listing={listing}
                listingId={listingId}
                propertyId={listingPropertyId}
                href={detailsHref}
                editHref={editHref}
                showPublishAction
                title={listingTitle(listing, index)}
                location={locationDisplay(listing)}
                listingType={formatListingType(listing)}
                status={statusOf(listing)}
                price={priceAmount(listing)}
                showPropertyName={false}
                showDeposit={false}
                maxGuests={maxGuestsOf(listing)}
                currency={currencyOf(listing)}
                unitDisplay={unitDisplay(listing)}
                billingCycle={valueFrom(listing, ["billingCycle", "billing_cycle"], "")}
                image={getEntityImageUrl(listing, DEFAULT_PROPERTY_IMAGE)}
            />
        );
    };

    return (
        <div className="space-y-8 p-2 sm:p-4">
            {dataErrorMessages.length > 0 ? (
                <DataErrorNotice messages={dataErrorMessages} />
            ) : null}

            {/* ---------- Back link ---------- */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <Link
                    href={baseHref}
                    className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-gray-500 transition-colors hover:text-primary"
                >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Back to {propertyName || "property"}
                </Link>
                {unitId && (
                    <Link
                        href={`${baseHref}/listings`}
                        className="text-[11px] font-medium uppercase tracking-[0.2em] text-primary transition-opacity hover:opacity-80"
                    >
                        View all listings
                    </Link>
                )}
            </div>

            {/* ---------- Hero summary ---------- */}
            <section className="relative overflow-hidden rounded-2xl border border-line bg-side text-side-ink">
                {heroImage && (
                    <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src={heroImage}
                            alt=""
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
                        />
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-side from-15% via-side/80 via-50% to-side/15"
                        />
                    </>
                )}
                <div className="relative z-10 flex flex-col gap-6 p-5 sm:p-7">
                    <div className="flex flex-wrap items-start justify-between gap-5">
                        <div className="min-w-0">
                           
                            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-side-mute">
                                Listings console · {today}
                            </p>
                            <h1 className="mt-2 font-sans text-[26px] font-semibold leading-tight text-white sm:text-[30px]">
                                {propertyName ? `${propertyName} — Listings` : "Property Listings"}
                            </h1>
                            <p className="mt-2 max-w-xl text-[13.5px] leading-relaxed text-side-mute">
                                {propertyName
                                    ? `View and manage listings for ${propertyName}.`
                                    : "View and manage listings for this property."}
                            </p>
                        </div>

                        
                    </div>

                    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {heroStats.map((stat) => (
                            <div
                                key={stat.label}
                                className="rounded-xl border border-white/15 bg-side/50 p-3.5 backdrop-blur-md sm:p-4"
                            >
                                <dt className="text-[11px] font-medium uppercase tracking-[0.12em] text-side-mute">
                                    {stat.label}
                                </dt>
                                <dd className="mt-1 text-[22px] font-semibold leading-none tracking-[-0.5px] text-white tabular-nums sm:text-[26px]">
                                    {typeof stat.value === "number"
                                        ? stat.value.toLocaleString()
                                        : stat.value}
                                </dd>
                                <p className="mt-1.5 truncate text-[11.5px] text-side-mute">
                                    {stat.hint}
                                </p>
                            </div>
                        ))}
                    </dl>

                      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/10 pt-4">
                            <Link
                                href={newListingHref}
                                className="inline-flex items-center gap-2 rounded-lg bg-white/95 px-4 py-2.5 text-[13px] font-semibold text-side transition-colors hover:bg-white"
                            >
                                <Plus className="h-4 w-4" aria-hidden="true" />
                                New listing
                            </Link>
                        </div>

                   
                </div>
            </section>

            {/* ---------- Listings table ---------- */}
            <DashboardGridItem title="Listings">
                {list.length === 0 ? (
                    <EmptyState
                        message={
                            unitId
                                ? "No listings found for this unit."
                                : "No listings found for this property."
                        }
                        cta="Back to property"
                        link={baseHref}
                    />
                ) : (
                    <DataTable
                        headers={headers}
                        data={list}
                        renderRow={renderRow}
                        renderMobileCard={renderMobileCard}
                        showPagination={list.length > 10}
                        pageSize={10}
                        className="p-0! border-none shadow-none"
                        emptyMessage="No listings found."
                    />
                )}
            </DashboardGridItem>
        </div>
    );
}
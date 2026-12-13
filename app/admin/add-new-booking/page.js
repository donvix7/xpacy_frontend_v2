import { Suspense } from "react";
import { cookies } from "next/headers";
import BookingForm from "@/app/_components/BookingForm";
import {
    getListingById,
    getAllUnits,
    getSingleListing,
} from "@/app/_lib/data-services";
import { fetchScopedDashboardProperties } from "@/app/_lib/dashboard-properties";

export const metadata = {
    title: "Add New Booking | Xpacy",
    description: "Book a listing or schedule a stay on Xpacy.",
};

function extractListingsArray(payload) {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.listings)) return payload.listings;
    if (Array.isArray(payload?.data?.listings)) return payload.data.listings;
    return [];
}

export default async function AddNewBookingPage({ searchParams }) {
    const resolved = await searchParams;
    const cookieStore = await cookies();
    const selectedOrgId = String(
        cookieStore.get("organizationId")?.value ||
            cookieStore.get("organization_id")?.value ||
            ""
    ).trim();

    const rawListingId = resolved?.listingId || resolved?.id;
    const listingId = Array.isArray(rawListingId)
        ? rawListingId[0]
        : rawListingId || "";

    const rawPropertyId = resolved?.propertyId;
    const propertyId = Array.isArray(rawPropertyId)
        ? rawPropertyId[0]
        : rawPropertyId || "";

    const rawUnitId = resolved?.unitId;
    const unitId = Array.isArray(rawUnitId) ? rawUnitId[0] : rawUnitId || "";

    const cleanListingId =
        typeof listingId === "string" && listingId.trim() ? listingId.trim() : "";
    const cleanPropertyId =
        typeof propertyId === "string" && propertyId.trim()
            ? propertyId.trim()
            : "";
    const cleanUnitId =
        typeof unitId === "string" && unitId.trim() ? unitId.trim() : "";

    const [listingResult, propertyListingsResult, unitsResult] =
        await Promise.allSettled([
            cleanListingId
                ? getSingleListing(cleanListingId)
                : Promise.resolve(null),
            cleanPropertyId
                ? getListingById(cleanPropertyId)
                : Promise.resolve([]),
            cleanPropertyId
                ? getAllUnits(cleanPropertyId)
                : Promise.resolve([]),
        ]);

    let allListings = extractListingsArray(
        propertyListingsResult.status === "fulfilled"
            ? propertyListingsResult.value
            : []
    ).filter((l) => String(l?.status || "").toUpperCase() === "PUBLISHED");

    let listing = null;
    if (cleanListingId) {
        const res =
            listingResult.status === "fulfilled" ? listingResult.value : null;
        listing = res?.data ?? res?.listing ?? res ?? null;

        if (!listing && allListings.length > 0) {
            listing =
                allListings.find(
                    (l) => String(l.id || l._id) === cleanListingId
                ) || null;
        }
    }

    const resolvedPropertyId =
        cleanPropertyId ||
        listing?.propertyId ||
        listing?.property?.id ||
        listing?.unit?.propertyId ||
        "";

    const rawUnits = unitsResult.status === "fulfilled" ? unitsResult.value : [];
    let units = Array.isArray(rawUnits)
        ? rawUnits
        : Array.isArray(rawUnits?.data)
          ? rawUnits.data
          : [];

    if (!cleanPropertyId && resolvedPropertyId && units.length === 0) {
        try {
            const fetchedUnits = await getAllUnits(resolvedPropertyId);
            units = Array.isArray(fetchedUnits)
                ? fetchedUnits
                : Array.isArray(fetchedUnits?.data)
                  ? fetchedUnits.data
                  : [];
        } catch {
            units = [];
        }
    }

    if (!cleanListingId && !cleanPropertyId && allListings.length === 0) {
        try {
            const propertyData =
                await fetchScopedDashboardProperties(selectedOrgId);
            const propIds = propertyData.properties
                .map((p) => String(p?.id || p?._id || "").trim())
                .filter(Boolean);

            if (propIds.length > 0) {
                const [listingBatches, unitBatches] = await Promise.all([
                    Promise.allSettled(propIds.map((pid) => getListingById(pid))),
                    Promise.allSettled(propIds.map((pid) => getAllUnits(pid))),
                ]);

                const seenListingIds = new Set();
                allListings = listingBatches
                    .flatMap((res) =>
                        res.status === "fulfilled"
                            ? extractListingsArray(res.value)
                            : []
                    )
                    .filter((l) => {
                        if (
                            String(l?.status || "").toUpperCase() !==
                            "PUBLISHED"
                        ) {
                            return false;
                        }
                        const lid = String(l?.id || l?._id || "").trim();
                        if (!lid || seenListingIds.has(lid)) return false;
                        seenListingIds.add(lid);
                        return true;
                    });

                const seenUnitIds = new Set();
                units = unitBatches
                    .flatMap((res) => {
                        if (res.status !== "fulfilled") return [];
                        const val = res.value;
                        return Array.isArray(val)
                            ? val
                            : Array.isArray(val?.data)
                              ? val.data
                              : [];
                    })
                    .filter((u) => {
                        const uid = String(u?.id || u?._id || "").trim();
                        if (!uid || seenUnitIds.has(uid)) return false;
                        seenUnitIds.add(uid);
                        return true;
                    });
            }
        } catch {
            // Fall back to manual UUID inputs in BookingForm
        }
    }

    const resolvedUnitId =
        cleanUnitId ||
        listing?.unitId ||
        listing?.unit?.id ||
        (units.length === 1 ? String(units[0]?.id || units[0]?._id || "") : "");

    return (
        <Suspense fallback={null}>
            <BookingForm
                listing={listing}
                listings={allListings}
                units={units}
                defaultListingId={cleanListingId}
                defaultUnitId={resolvedUnitId}
                defaultPropertyId={resolvedPropertyId}
            />
        </Suspense>
    );
}

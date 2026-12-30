import { Suspense } from "react";
import UnitForm from "@/app/_components/UnitForm";
import {
    getAllBuildings,
    getAllMedia,
    getPropertyById,
    getUnitById,
} from "@/app/_lib/data-services";

function getMediaUnitId(item) {
    return String(
        item?.unitId || item?.unit_id || item?.unit?.id || item?.unit?._id || ""
    ).trim();
}

function dedupeMedia(items) {
    const seen = new Set();
    const out = [];
    for (const item of items) {
        if (!item) continue;
        const key =
            typeof item === "string"
                ? item.trim()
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
}

export async function generateMetadata({ searchParams }) {
    const resolved = await searchParams;
    const isEdit = Boolean(resolved?.unitId || resolved?.id || resolved?.edit);
    return {
        title: isEdit ? "Edit Unit | Xpacy" : "Add New Unit | Xpacy",
        description: isEdit
            ? "Update unit specifications, pricing, and availability."
            : "Create a new unit under a property.",
    };
}

export default async function AddNewUnitPage({ searchParams }) {
    const resolved = await searchParams;
    const rawUnitId = resolved?.unitId || resolved?.id || resolved?.edit;
    const unitId = Array.isArray(rawUnitId) ? rawUnitId[0] : rawUnitId;
    const cleanUnitId =
        unitId && typeof unitId === "string" ? unitId.trim() : "";

    const rawPropertyId = resolved?.propertyId;
    const propertyId = Array.isArray(rawPropertyId)
        ? rawPropertyId[0]
        : rawPropertyId || "";

    const rawBuildingId = resolved?.buildingId;
    const buildingId = Array.isArray(rawBuildingId)
        ? rawBuildingId[0]
        : rawBuildingId || "";

    let initialData = null;
    let isEditMode = false;

    const [unitResult, buildingsResult, propertyResult] = await Promise.allSettled([
        cleanUnitId ? getUnitById(cleanUnitId) : Promise.resolve(null),
        propertyId && typeof propertyId === "string" && propertyId.trim()
            ? getAllBuildings(propertyId.trim())
            : Promise.resolve([]),
        propertyId && typeof propertyId === "string" && propertyId.trim()
            ? getPropertyById(propertyId.trim())
            : Promise.resolve(null),
    ]);

    if (cleanUnitId) {
        isEditMode = true;
        const res = unitResult.status === "fulfilled" ? unitResult.value : null;
        initialData = res?.data ?? res?.unit ?? res ?? null;
    }

    const rawBuildings =
        buildingsResult.status === "fulfilled" ? buildingsResult.value : [];
    const buildings = Array.isArray(rawBuildings)
        ? rawBuildings
        : Array.isArray(rawBuildings?.data)
          ? rawBuildings.data
          : [];

    const rawProp =
        propertyResult.status === "fulfilled" ? propertyResult.value : null;
    const unwrappedProp = rawProp?.data ?? rawProp?.property ?? rawProp;
    const propertyName =
        unwrappedProp?.name ||
        unwrappedProp?.property_name ||
        unwrappedProp?.title ||
        "";
    const organizationId = String(
        unwrappedProp?.organizationId ||
            unwrappedProp?.organization_id ||
            unwrappedProp?.organization?.id ||
            ""
    ).trim();

    const resolvedPropertyId = String(
        propertyId ||
            initialData?.propertyId ||
            initialData?.property?.id ||
            initialData?.building?.propertyId ||
            ""
    ).trim();

    let existingMedia = [];
    if (isEditMode && cleanUnitId) {
        const fetchedPropertyMedia = resolvedPropertyId
            ? await getAllMedia(resolvedPropertyId).catch(() => [])
            : [];
        const safeFetched = Array.isArray(fetchedPropertyMedia)
            ? fetchedPropertyMedia
            : [];
        const unitEmbeddedMedia = Array.isArray(initialData?.media)
            ? initialData.media
            : [];

        existingMedia = dedupeMedia([
            ...safeFetched.filter((m) => getMediaUnitId(m) === cleanUnitId),
            ...unitEmbeddedMedia.filter((m) => {
                const uid = getMediaUnitId(m);
                return !uid || uid === cleanUnitId;
            }),
        ]);
    }

    return (
        <Suspense fallback={null}>
            <UnitForm
                initialData={initialData}
                isEditMode={isEditMode}
                buildings={buildings}
                defaultBuildingId={buildingId}
                propertyName={propertyName}
                existingMedia={existingMedia}
                organizationId={organizationId}
            />
        </Suspense>
    );
}


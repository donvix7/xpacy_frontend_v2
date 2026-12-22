import { Suspense } from "react";
import BuildingForm from "@/app/_components/BuildingForm";
import { getBuildingById, getPropertyById } from "@/app/_lib/data-services";

export async function generateMetadata({ searchParams }) {
    const resolved = await searchParams;
    const isEdit = Boolean(resolved?.buildingId || resolved?.id || resolved?.edit);
    return {
        title: isEdit ? "Edit Building | Xpacy" : "Add New Building | Xpacy",
        description: isEdit
            ? "Update building details."
            : "Create a new building under a property.",
    };
}

export default async function AddNewBuildingPage({ searchParams }) {
    const resolved = await searchParams;
    const rawId = resolved?.buildingId || resolved?.id || resolved?.edit;
    const buildingId = Array.isArray(rawId) ? rawId[0] : rawId;

    const rawPropertyId = resolved?.propertyId;
    const propertyId = Array.isArray(rawPropertyId)
        ? rawPropertyId[0]
        : rawPropertyId || "";

    let initialData = null;
    let isEditMode = false;

    if (buildingId && typeof buildingId === "string" && buildingId.trim()) {
        isEditMode = true;
        try {
            const res = await getBuildingById(buildingId.trim());
            initialData = res?.data ?? res?.building ?? res ?? null;
        } catch {
            initialData = null;
        }
    }

    const resolvedPropertyId = String(
        propertyId || initialData?.propertyId || ""
    ).trim();

    let propertyName = "";
    if (resolvedPropertyId) {
        try {
            const propRes = await getPropertyById(resolvedPropertyId);
            const unwrapped = propRes?.data ?? propRes?.property ?? propRes;
            propertyName =
                unwrapped?.name ||
                unwrapped?.property_name ||
                unwrapped?.title ||
                "";
        } catch {
            propertyName = "";
        }
    }

    return (
        <Suspense fallback={null}>
            <BuildingForm
                initialData={initialData}
                isEditMode={isEditMode}
                propertyName={propertyName}
            />
        </Suspense>
    );
}

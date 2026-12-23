"use client";

import FormInput from "@/app/_components/FormInput";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import SpinnerMini from "@/app/_components/SpinnerMini";
import { createBuilding, updateBuilding } from "@/app/_lib/action";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import AdminHeader from "@/app/_components/AdminHeader";

export default function BuildingForm({
    initialData = null,
    isEditMode = false,
    isReadOnly = false,
    propertyName = "",
}) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const effectiveData = initialData || {};
    const buildingId = effectiveData?.id || effectiveData?._id || null;
    const propertyId =
        searchParams?.get("propertyId") || effectiveData?.propertyId || null;
    const returnTo = searchParams?.get("returnTo") || null;
    const resolvedPropertyName = String(
        propertyName ||
            effectiveData?.property?.name ||
            effectiveData?.propertyName ||
            ""
    ).trim();

    const skipParams = new URLSearchParams();
    if (propertyId) skipParams.set("propertyId", String(propertyId).trim());
    if (returnTo) skipParams.set("returnTo", returnTo);
    const skipHref = skipParams.toString()
        ? `/admin/add-new-unit?${skipParams.toString()}`
        : "/admin/add-new-unit";

    const backHref =
        returnTo ||
        (isEditMode && propertyId && buildingId
            ? `/dashboard/property-owner/properties/${propertyId}/buildings/${buildingId}`
            : propertyId
              ? `/dashboard/property-owner/properties/${propertyId}/buildings`
              : "/dashboard/property-owner/properties");

    const [isPending, setIsPending] = useState(false);
    const submitModeRef = useRef("continue");
    const [submittingMode, setSubmittingMode] = useState("continue");

    const {
        register,
        handleSubmit,
        formState: { errors },
        reset,
    } = useForm({
        defaultValues: {
            name: effectiveData?.name || "",
        },
    });

    const onSubmit = (data) => {
        const mode = submitModeRef.current;
        submitModeRef.current = "continue";
        setSubmittingMode(mode);

        const payload = {
            name: (data.name || "").trim(),
        };

        const actionPromise =
            isEditMode && buildingId
                ? updateBuilding(buildingId, payload, propertyId)
                : createBuilding(payload, propertyId);

        setIsPending(true);
        toast.promise(actionPromise, {
            loading: isEditMode ? "Updating building..." : "Creating building...",
            success: (res) => {
                setIsPending(false);
                if (!res?.success) {
                    throw new Error(
                        res?.message ||
                            res?.errors?.[0]?.message ||
                            "Failed to save building."
                    );
                }
                let nextHref = backHref;
                if (!isEditMode) {
                    reset();
                    if (mode === "addAnother") {
                        setTimeout(() => {
                            window.location.reload();
                        }, 600);
                        return res?.message || "Building created successfully!";
                    }
                    const createdBuildingId = String(
                        res?.data?.id ||
                            res?.data?._id ||
                            res?.data?.building?.id ||
                            res?.data?.building?._id ||
                            res?.id ||
                            res?._id ||
                            ""
                    ).trim();
                    const targetPropId = String(
                        propertyId ||
                            res?.data?.propertyId ||
                            res?.data?.building?.propertyId ||
                            ""
                    ).trim();
                    const params = new URLSearchParams();
                    if (targetPropId) params.set("propertyId", targetPropId);
                    if (createdBuildingId) params.set("buildingId", createdBuildingId);
                    if (returnTo) params.set("returnTo", returnTo);
                    nextHref = params.toString()
                        ? `/admin/add-new-unit?${params.toString()}`
                        : "/admin/add-new-unit";
                }
                router.refresh();
                setTimeout(() => {
                    router.push(nextHref);
                }, 600);
                return (
                    res?.message ||
                    (isEditMode
                        ? "Building updated successfully!"
                        : "Building created successfully!")
                );
            },
            error: (error) => {
                setIsPending(false);
                return `${error?.message || "Failed to save building."}`;
            },
        });
    };

    return (
        <div className="flex-1 flex flex-col min-h-screen bg-canvas text-ink">
            <AdminHeader
                title={isEditMode ? "Edit Building" : "Add Building"}
                backHref={backHref}
            />

            <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-8 sm:px-6 sm:py-10 flex flex-col gap-6">
                <header className="flex flex-col items-center justify-center text-center gap-2">
                    <h1 className="text-2xl sm:text-3xl font-bold font-sans text-ink">
                        {isEditMode ? "Edit Building" : "Create Building"}
                    </h1>
                    <p className="font-mono text-sm text-mute">
                        {isEditMode
                            ? resolvedPropertyName
                                ? `Update the building name under "${resolvedPropertyName}".`
                                : "Update the building name."
                            : resolvedPropertyName
                              ? `Fill in the details for the building under "${resolvedPropertyName}".`
                              : "Fill in the details for the building under this property."}
                    </p>
                </header>

                <form
                    className="p-6 sm:p-8 flex flex-col gap-8 rounded-2xl border border-line bg-card shadow-sm"
                    onSubmit={handleSubmit(onSubmit)}
                >
                    <p className="text-base font-semibold text-ink border-b border-line pb-3">
                        Building Information
                    </p>
                    <div className="flex flex-col gap-6">
                        <FormInput label="Building Name" id="name">
                            <input
                                disabled={isReadOnly}
                                {...register("name", {
                                    required: "Building name is required",
                                })}
                                type="text"
                                id="name"
                                placeholder="e.g. Block A"
                                className={`rounded-lg border px-4 py-3 focus:outline-none bg-card text-ink ${
                                    errors.name ? "border-error" : "border-line"
                                }`}
                            />
                            {errors.name && (
                                <span className="-mt-2 text-xs text-error">
                                    {errors.name.message}
                                </span>
                            )}
                        </FormInput>
                    </div>

                    {!isReadOnly && (
                        <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-line">
                            <Link
                                href={backHref}
                                className="xp-btn px-4 py-2 font-mono text-sm"
                            >
                                Cancel
                            </Link>
                            {!isEditMode && (
                                <Link
                                    href={skipHref}
                                    className="xp-btn px-4 py-2 font-mono text-sm"
                                >
                                    Skip
                                </Link>
                            )}
                            {!isEditMode && (
                                <button
                                    disabled={isPending}
                                    type="submit"
                                    onClick={() => {
                                        submitModeRef.current = "addAnother";
                                    }}
                                    className="xp-btn px-4 py-2 font-mono text-sm disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    <span>Create &amp; Add Another</span>
                                    {isPending && submittingMode === "addAnother" && (
                                        <SpinnerMini />
                                    )}
                                </button>
                            )}
                            <button
                                disabled={isPending}
                                type="submit"
                                onClick={() => {
                                    submitModeRef.current = "continue";
                                }}
                                className="xp-btn xp-btn-fill inline-flex items-center gap-2 px-5 py-2 font-mono text-sm disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                <span>
                                    {isEditMode ? "Save Changes" : "Next"}
                                </span>
                                {isPending && submittingMode !== "addAnother" ? (
                                    <SpinnerMini />
                                ) : !isEditMode ? (
                                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                                ) : null}
                            </button>
                        </div>
                    )}
                </form>
            </main>
        </div>
    );
}


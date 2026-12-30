"use client";

import FormInput from "@/app/_components/FormInput";
import MediaAttachmentField from "@/app/_components/MediaAttachmentField";
import Modal from "@/app/_components/Modal";
import VideoLinkPreview from "@/app/_components/VideoLinkPreview";
import { parseVideoUrl } from "@/app/_lib/video-preview";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import SpinnerMini from "@/app/_components/SpinnerMini";
import {
    createMedia,
    createUnit,
    deleteMedia,
    updateUnit,
} from "@/app/_lib/action";
import {
    formatMediaFileSize,
    resolveMediaUrl,
    resolvePropertyImage,
} from "@/app/_lib/media-url";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
    AlertTriangle,
    ArrowRight,
    ExternalLink,
    Film,
    Layers,
    Loader2,
    Trash2,
    X,
} from "lucide-react";
import AdminHeader from "@/app/_components/AdminHeader";

const UNIT_TYPES = [ 
    {value:"APARTMENT", label:"Apartment"}, 
    {value:"ROOM", label: "Room"}, 
    {value:"OFFICE", label:"Office"}, 
    {value:"SHOP", label:"Shop"}, 
    {value:"VILLA", label:"Villa"}, 
    {value:"PARKING_SPACE", label:"Parking Space"}, 
    {value:"WAREHOUSE", label:"Warehouse"}, 
    {value:"OTHER", label:"Other"} ];

const UNIT_STATUSES = [
    { value: "AVAILABLE", label: "Available" },
    { value: "OCCUPIED", label: "Occupied" },
    { value: "MAINTENANCE", label: "Maintenance" },
    { value: "RESERVED", label: "Reserved" },
    { value: "INACTIVE", label: "Inactive" },
];

const inputClass = (hasError) =>
    `rounded-lg border px-4 py-3 focus:outline-none focus:border-primary bg-card text-ink ${
        hasError ? "border-error" : "border-line"
    }`;

const selectClass =
    "rounded-lg border px-4 py-3 focus:outline-none focus:border-primary bg-card text-ink border-line";

function getMediaItemUrl(item) {
    if (typeof item === "string") {
        const trimmed = item.trim();
        if (!trimmed) return "";
        return /\.(mp4|webm|mov|m4v|avi|mkv)(\?.*)?$/i.test(trimmed)
            ? resolveMediaUrl(trimmed)
            : resolvePropertyImage(trimmed, "") || resolveMediaUrl(trimmed);
    }
    const raw =
        item?.url || item?.media?.url || item?.image_url || item?.src || "";
    if (!raw) return "";
    const mime = String(item?.mimeType || item?.media?.mimeType || "").toLowerCase();
    const kind = String(item?.kind || item?.media?.kind || item?.type || "").toUpperCase();
    const isVideo =
        mime.startsWith("video/") ||
        kind === "VIDEO" ||
        /\.(mp4|webm|mov|m4v|avi|mkv)(\?.*)?$/i.test(String(raw));
    return isVideo
        ? resolveMediaUrl(raw)
        : resolvePropertyImage(raw, "") || resolveMediaUrl(raw);
}

function isVideoMediaItem(item) {
    const mime = String(item?.mimeType || item?.media?.mimeType || "").toLowerCase();
    const kind = String(item?.kind || item?.media?.kind || item?.type || "").toUpperCase();
    const url = getMediaItemUrl(item);
    return (
        mime.startsWith("video/") ||
        kind === "VIDEO" ||
        /\.(mp4|webm|mov|m4v|avi|mkv)(\?.*)?$/i.test(url)
    );
}

function isImageMediaItem(item) {
    if (isVideoMediaItem(item)) return false;
    const mime = String(item?.mimeType || item?.media?.mimeType || "").toLowerCase();
    const kind = String(item?.kind || item?.media?.kind || item?.type || "").toUpperCase();
    const url = getMediaItemUrl(item);
    return (
        mime.startsWith("image/") ||
        kind === "IMAGE" ||
        /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(url)
    );
}

function getMediaTitle(item, index = 0) {
    return (
        item?.caption ||
        item?.fileName ||
        item?.media?.fileName ||
        item?.title ||
        item?.name ||
        `Media ${index + 1}`
    );
}

function formatKindLabel(value) {
    if (!value) return "Media";
    return String(value)
        .replace(/[_-]+/g, " ")
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function UnitForm({
    initialData = null,
    isEditMode = false,
    isReadOnly = false,
    buildings = [],
    defaultBuildingId = "",
    propertyName = "",
    existingMedia = [],
    organizationId = "",
}) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const effectiveData = initialData || {};
    const unitId = effectiveData?.id || effectiveData?._id || null;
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
        ? `/admin/add-new-listing?${skipParams.toString()}`
        : "/admin/add-new-listing";

    const backHref =
        returnTo ||
        (isEditMode && propertyId && unitId
            ? `/dashboard/property-owner/properties/${propertyId}/units/${unitId}`
            : propertyId
              ? `/dashboard/property-owner/properties/${propertyId}/units`
              : "/dashboard/property-owner/properties");

    const [isPending, setIsPending] = useState(false);
    const submitModeRef = useRef("continue");
    const [submittingMode, setSubmittingMode] = useState("continue");
    const [mediaItems, setMediaItems] = useState([]);
    const [isUploadingMedia, setIsUploadingMedia] = useState(false);
    const [unitMedia, setUnitMedia] = useState(() =>
        Array.isArray(existingMedia) ? existingMedia : []
    );
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [isDeletingMedia, setIsDeletingMedia] = useState(false);
    const buildingsList = Array.isArray(buildings) ? buildings : [];

    useEffect(() => {
        setUnitMedia(Array.isArray(existingMedia) ? existingMedia : []);
    }, [existingMedia]);

    const handleConfirmDeleteMedia = () => {
        const recordId = String(deleteTarget?.id || deleteTarget?._id || "").trim();
        if (!recordId || isDeletingMedia) return;

        setIsDeletingMedia(true);
        toast.promise(deleteMedia(recordId, propertyId), {
            loading: "Deleting media...",
            success: (res) => {
                setIsDeletingMedia(false);
                if (!res?.success) {
                    throw new Error(res?.message || "Failed to delete media.");
                }
                setUnitMedia((prev) =>
                    prev.filter(
                        (item) =>
                            String(item?.id || item?._id || "").trim() !== recordId
                    )
                );
                setDeleteTarget(null);
                router.refresh();
                return res?.message || "Media deleted successfully!";
            },
            error: (err) => {
                setIsDeletingMedia(false);
                return err?.message || "Failed to delete media.";
            },
        });
    };

    const {
        register,
        handleSubmit,
        watch,
        formState: { errors },
        reset,
    } = useForm({
        defaultValues: {
            unitNumber: effectiveData?.unitNumber || "",
            buildingId:
                effectiveData?.buildingId ||
                effectiveData?.building?.id ||
                defaultBuildingId ||
                "",
            floor: effectiveData?.floor ?? "",
            unitType: effectiveData?.unitType || "APARTMENT",
            bedrooms: effectiveData?.bedrooms ?? "",
            bathrooms: effectiveData?.bathrooms ?? "",
            squareMeters: effectiveData?.squareMeters ?? "",
            furnished: Boolean(effectiveData?.furnished),
            status: (effectiveData?.status || "AVAILABLE").toUpperCase(),
            /*monthlyRent: effectiveData?.monthlyRent ?? "",
            securityDeposit: effectiveData?.securityDeposit ?? "",
            salePrice: effectiveData?.salePrice ?? "",
            shortletPrice: effectiveData?.shortletPrice ?? "",
            */description: effectiveData?.description || "",
            videoUrl: effectiveData?.videoUrl || "",
        },
    });
    const watchedVideoUrl = watch("videoUrl");

    const onSubmit = (data) => {
        if (isPending || isUploadingMedia) return;

        const mode = submitModeRef.current;
        submitModeRef.current = "continue";
        setSubmittingMode(mode);

        const trimmedVideoUrl = (data.videoUrl || "").trim();
        const payload = {
            unitNumber: (data.unitNumber || "").trim(),
            buildingId: (data.buildingId || "").trim(),
            floor: data.floor,
            unitType: data.unitType || "APARTMENT",
            bedrooms: data.bedrooms,
            bathrooms: data.bathrooms,
            squareMeters: data.squareMeters,
            furnished: Boolean(data.furnished),
            ...(isEditMode && data.status ? { status: data.status } : {}),
            monthlyRent: data.monthlyRent,
            securityDeposit: data.securityDeposit,
            salePrice: data.salePrice,
            shortletPrice: data.shortletPrice,
            description: (data.description || "").trim(),
            ...(trimmedVideoUrl
                ? { videoUrl: trimmedVideoUrl }
                : isEditMode && effectiveData?.videoUrl
                  ? { videoUrl: null }
                  : {}),
        };

        const runSave = async () => {
            const res =
                isEditMode && unitId
                    ? await updateUnit(unitId, payload, propertyId)
                    : await createUnit(payload, propertyId);

            if (!res?.success) {
                throw new Error(
                    res?.message ||
                        res?.errors?.[0]?.message ||
                        "Failed to save unit."
                );
            }

            const createdUnitId = String(
                res?.data?.id ||
                    res?.data?._id ||
                    res?.data?.unit?.id ||
                    res?.data?.unit?._id ||
                    ""
            ).trim();
            const targetUnitId = String(
                isEditMode ? unitId : createdUnitId
            ).trim();
            const targetPropId = String(
                propertyId ||
                    res?.data?.propertyId ||
                    effectiveData?.propertyId ||
                    ""
            ).trim();

            let failedMediaCount = 0;
            if (targetPropId && targetUnitId && mediaItems.length > 0) {
                const mediaRes = await createMedia({
                    propertyId: targetPropId,
                    unitId: targetUnitId,
                    items: mediaItems.map((item, idx) => ({
                        mediaId: item.mediaId,
                        ...(item.caption?.trim()
                            ? { caption: item.caption.trim() }
                            : {}),
                        sortOrder: idx,
                    })),
                });
                failedMediaCount = Array.isArray(mediaRes?.failed)
                    ? mediaRes.failed.length
                    : mediaRes?.success
                      ? 0
                      : mediaItems.length;
            }

            return { res, createdUnitId, targetPropId, failedMediaCount };
        };

        setIsPending(true);
        toast.promise(runSave(), {
            loading: isEditMode ? "Updating unit..." : "Creating unit...",
            success: ({ res, createdUnitId, targetPropId, failedMediaCount }) => {
                setIsPending(false);
                if (!isEditMode) {
                    reset();
                    setMediaItems([]);
                }
                if (failedMediaCount > 0) {
                    toast.error(
                        `${failedMediaCount} media attachment${failedMediaCount === 1 ? "" : "s"} could not be linked to this unit.`
                    );
                }
                if (!isEditMode && mode === "addAnother") {
                    setTimeout(() => {
                        window.location.reload();
                    }, 600);
                    return res?.message || "Unit created successfully!";
                }
                let nextHref = backHref;
                if (!isEditMode) {
                    const params = new URLSearchParams();
                    if (targetPropId) params.set("propertyId", targetPropId);
                    if (createdUnitId) params.set("unitId", createdUnitId);
                    if (returnTo) params.set("returnTo", returnTo);
                    nextHref = params.toString()
                        ? `/admin/add-new-listing?${params.toString()}`
                        : "/admin/add-new-listing";
                }
                router.refresh();
                setTimeout(() => {
                    router.push(nextHref);
                }, 600);
                return (
                    res?.message ||
                    (isEditMode
                        ? "Unit updated successfully!"
                        : "Unit created successfully!")
                );
            },
            error: (error) => {
                setIsPending(false);
                return `${error?.message || "Failed to save unit."}`;
            },
        });
    };

    return (
        <div className="flex-1 flex flex-col min-h-screen bg-canvas text-ink">
            <AdminHeader
                title={isEditMode ? "Edit Unit" : "Add Unit"}
                backHref={backHref}
            />

            <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-8 sm:px-6 sm:py-10 flex flex-col gap-6">
                <header className="flex flex-col items-center justify-center text-center gap-2">
                    <h1 className="text-2xl sm:text-3xl font-bold font-sans text-ink">
                        {isEditMode ? "Edit Unit" : "Create Unit"}
                    </h1>
                    <p className="font-mono text-sm text-mute">
                        {isEditMode
                            ? "Update unit specifications, pricing, or availability."
                            : resolvedPropertyName
                              ? `Fill in the details for the new unit under "${resolvedPropertyName}".`
                              : "Fill in the details for the new unit under this property."}
                    </p>
                </header>

                <form
                    className="p-6 sm:p-8 flex flex-col gap-8 rounded-2xl border border-line bg-card shadow-sm"
                    onSubmit={handleSubmit(onSubmit)}
                >
                    {/* Section 1: Basic Info */}
                    <div className="flex flex-col gap-6">
                        <p className="text-base font-semibold text-ink border-b border-line pb-3">
                            Unit Information
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                            <FormInput label="Unit Number *" id="unitNumber">
                                <input
                                    disabled={isReadOnly || isEditMode}
                                    {...register("unitNumber", {
                                        required: isEditMode
                                            ? false
                                            : "Unit number is required",
                                    })}
                                    type="text"
                                    id="unitNumber"
                                    placeholder="e.g. 101 or Flat 2B"
                                    className={`${inputClass(errors.unitNumber)} disabled:opacity-60`}
                                />
                                {errors.unitNumber && (
                                    <span className="-mt-2 text-xs text-error">
                                        {errors.unitNumber.message}
                                    </span>
                                )}
                            </FormInput>

                            <FormInput label="Unit Type *" id="unitType">
                                <select
                                    disabled={isReadOnly}
                                    {...register("unitType", {
                                        required: "Unit type is required",
                                    })}
                                    id="unitType"
                                    className={selectClass}
                                >
                                    {UNIT_TYPES.map((t) => (
                                        <option key={t.value} value={t.value}>
                                            {t.label}
                                        </option>
                                    ))}
                                </select>
                            </FormInput>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                            {buildingsList.length > 0 && (
                                <FormInput label="Building (optional)" id="buildingId">
                                    <select
                                        disabled={isReadOnly}
                                        {...register("buildingId")}
                                        id="buildingId"
                                        className={selectClass}
                                    >
                                        <option value="">No specific building</option>
                                        {buildingsList.map((b) => (
                                            <option key={b.id} value={b.id}>
                                                {b.name || "Unnamed Building"}
                                            </option>
                                        ))}
                                    </select>
                                </FormInput>
                            )}

                            <FormInput label="Floor" id="floor">
                                <input
                                    disabled={isReadOnly}
                                    {...register("floor", {
                                        min: { value: 0, message: "Must be 0 or greater" },
                                    })}
                                    type="number"
                                    min="0"
                                    id="floor"
                                    placeholder="e.g. 1"
                                    className={inputClass(errors.floor)}
                                />
                            </FormInput>

                            {isEditMode && (
                                <FormInput label="Status" id="status">
                                    <select
                                        disabled={isReadOnly}
                                        {...register("status")}
                                        id="status"
                                        className={selectClass}
                                    >
                                        {UNIT_STATUSES.map((s) => (
                                            <option key={s.value} value={s.value}>
                                                {s.label}
                                            </option>
                                        ))}
                                    </select>
                                </FormInput>
                            )}
                        </div>
                    </div>

                    {/* Section 2: Specifications */}
                    <div className="flex flex-col gap-6">
                        <p className="text-base font-semibold text-ink border-b border-line pb-3">
                            Specifications
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                            <FormInput label="Bedrooms" id="bedrooms">
                                <input
                                    disabled={isReadOnly}
                                    {...register("bedrooms", {
                                        min: { value: 0, message: "Must be 0 or greater" },
                                    })}
                                    type="number"
                                    min="0"
                                    id="bedrooms"
                                    placeholder="e.g. 2"
                                    className={inputClass(errors.bedrooms)}
                                />
                            </FormInput>

                            <FormInput label="Bathrooms" id="bathrooms">
                                <input
                                    disabled={isReadOnly}
                                    {...register("bathrooms", {
                                        min: { value: 0, message: "Must be 0 or greater" },
                                    })}
                                    type="number"
                                    min="0"
                                    id="bathrooms"
                                    placeholder="e.g. 2"
                                    className={inputClass(errors.bathrooms)}
                                />
                            </FormInput>

                            <FormInput label="Size (m²)" id="squareMeters">
                                <input
                                    disabled={isReadOnly}
                                    {...register("squareMeters", {
                                        min: { value: 0, message: "Must be 0 or greater" },
                                    })}
                                    type="number"
                                    min="0"
                                    step="any"
                                    id="squareMeters"
                                    placeholder="e.g. 85"
                                    className={inputClass(errors.squareMeters)}
                                />
                            </FormInput>
                        </div>

                        <label
                            htmlFor="furnished"
                            className="inline-flex items-center gap-2.5 text-sm font-medium text-ink cursor-pointer select-none"
                        >
                            <input
                                disabled={isReadOnly}
                                {...register("furnished")}
                                type="checkbox"
                                id="furnished"
                                className="h-4 w-4 rounded border-line text-primary focus:ring-primary"
                            />
                            <span>Unit is furnished</span>
                        </label>
                    </div>

                    {/* Section 3: Pricing & Description */}
                    <div className="flex flex-col gap-6">
                       
                        {/*
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                            <FormInput label="Monthly Rent (₦)" id="monthlyRent">
                                <input
                                    disabled={isReadOnly}
                                    {...register("monthlyRent", {
                                        min: { value: 0, message: "Must be 0 or greater" },
                                    })}
                                    type="number"
                                    min="0"
                                    id="monthlyRent"
                                    placeholder="e.g. 250000"
                                    className={inputClass(errors.monthlyRent)}
                                />
                            </FormInput>

                            <FormInput label="Security Deposit (₦)" id="securityDeposit">
                                <input
                                    disabled={isReadOnly}
                                    {...register("securityDeposit", {
                                        min: { value: 0, message: "Must be 0 or greater" },
                                    })}
                                    type="number"
                                    min="0"
                                    id="securityDeposit"
                                    placeholder="e.g. 100000"
                                    className={inputClass(errors.securityDeposit)}
                                />
                            </FormInput>

                            <FormInput label="Sale Price (₦, optional)" id="salePrice">
                                <input
                                    disabled={isReadOnly}
                                    {...register("salePrice", {
                                        min: { value: 0, message: "Must be 0 or greater" },
                                    })}
                                    type="number"
                                    min="0"
                                    id="salePrice"
                                    placeholder="e.g. 45000000"
                                    className={inputClass(errors.salePrice)}
                                />
                            </FormInput>

                            <FormInput label="Shortlet Price (₦, optional)" id="shortletPrice">
                                <input
                                    disabled={isReadOnly}
                                    {...register("shortletPrice", {
                                        min: { value: 0, message: "Must be 0 or greater" },
                                    })}
                                    type="number"
                                    min="0"
                                    id="shortletPrice"
                                    placeholder="e.g. 75000"
                                    className={inputClass(errors.shortletPrice)}
                                />
                            </FormInput>
                        </div>*/}

                        <div className="w-full flex flex-col space-y-2 font-mono">
                            <label
                                htmlFor="description"
                                className="text-sm font-medium text-ink"
                            >
                                Description
                            </label>
                            <textarea
                                disabled={isReadOnly}
                                {...register("description")}
                                id="description"
                                rows={4}
                                className="rounded-lg border px-4 py-3 resize-none focus:outline-none border-line bg-card text-ink"
                                placeholder="Enter a short description of the unit..."
                            />
                        </div>

                        <div className="space-y-3">
                            <FormInput label="Video URL (optional)" id="videoUrl">
                                <input
                                    disabled={isReadOnly}
                                    {...register("videoUrl", {
                                        validate: (value) => {
                                            const trimmed = String(value || "").trim();
                                            if (!trimmed) return true;
                                            return (
                                                parseVideoUrl(trimmed).isValid ||
                                                "Enter a valid http:// or https:// video URL"
                                            );
                                        },
                                    })}
                                    type="url"
                                    id="videoUrl"
                                    placeholder="https://www.youtube.com/watch?v=dQw4w9WgXcQ"
                                    className={inputClass(errors.videoUrl)}
                                />
                                {errors.videoUrl && (
                                    <span className="-mt-2 text-xs text-error">
                                        {errors.videoUrl.message}
                                    </span>
                                )}
                            </FormInput>

                            {watchedVideoUrl?.trim() &&
                                parseVideoUrl(watchedVideoUrl).isValid && (
                                    <div className="rounded-xl border border-line bg-canvas/50 p-3">
                                        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-mute">
                                            Video Preview
                                        </p>
                                        <VideoLinkPreview
                                            url={watchedVideoUrl}
                                            title="Unit video preview"
                                        />
                                    </div>
                                )}
                        </div>
                    </div>

                    {isEditMode && (
                        <div className="flex flex-col gap-4">
                            <div className="border-b border-line pb-3">
                                <p className="text-base font-semibold text-ink">
                                    Existing Unit Media ({unitMedia.length})
                                </p>
                                <p className="mt-0.5 text-xs text-mute">
                                    Photos and videos currently attached to this unit. Remove unwanted items or attach more below.
                                </p>
                            </div>

                            {unitMedia.length === 0 ? (
                                <div className="rounded-xl border border-dashed border-line bg-soft/40 px-4 py-6 text-center text-xs text-mute">
                                    No media is currently attached to this unit.
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                                    {unitMedia.map((item, idx) => {
                                        const recordId = String(
                                            item?.id || item?._id || ""
                                        ).trim();
                                        const mediaUrl = getMediaItemUrl(item);
                                        const isVid = isVideoMediaItem(item);
                                        const isImg = isImageMediaItem(item);
                                        const title = getMediaTitle(item, idx);
                                        const sizeText = formatMediaFileSize(
                                            item?.fileSize ?? item?.media?.fileSize
                                        );
                                        const kindLabel = formatKindLabel(
                                            item?.kind ||
                                                item?.media?.kind ||
                                                item?.type ||
                                                (isVid ? "VIDEO" : "IMAGE")
                                        );

                                        return (
                                            <div
                                                key={
                                                    recordId ||
                                                    item?.mediaId ||
                                                    mediaUrl ||
                                                    `unit-media-${idx}`
                                                }
                                                className="flex flex-col overflow-hidden rounded-xl border border-line bg-canvas"
                                            >
                                                <div className="relative aspect-16/10 w-full overflow-hidden bg-soft">
                                                    {isImg && mediaUrl ? (
                                                        /* eslint-disable-next-line @next/next/no-img-element */
                                                        <img
                                                            src={mediaUrl}
                                                            alt={title}
                                                            className="h-full w-full object-cover"
                                                        />
                                                    ) : isVid && mediaUrl ? (
                                                        <>
                                                            <video
                                                                src={mediaUrl}
                                                                muted
                                                                playsInline
                                                                preload="metadata"
                                                                className="h-full w-full object-cover"
                                                            />
                                                            <span className="pointer-events-none absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-xs">
                                                                <Film
                                                                    className="h-3.5 w-3.5"
                                                                    aria-hidden="true"
                                                                />
                                                            </span>
                                                        </>
                                                    ) : (
                                                        <div className="flex h-full w-full items-center justify-center text-mute">
                                                            {isVid ? (
                                                                <Film
                                                                    className="h-6 w-6"
                                                                    aria-hidden="true"
                                                                />
                                                            ) : (
                                                                <Layers
                                                                    className="h-6 w-6"
                                                                    aria-hidden="true"
                                                                />
                                                            )}
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="flex flex-1 flex-col gap-2 p-3">
                                                    <div className="min-w-0">
                                                        <p
                                                            className="truncate text-xs font-semibold text-ink"
                                                            title={title}
                                                        >
                                                            {title}
                                                        </p>
                                                        <p className="mt-0.5 text-[11px] text-mute">
                                                            {kindLabel}
                                                            {sizeText !== "—"
                                                                ? ` · ${sizeText}`
                                                                : ""}
                                                        </p>
                                                    </div>

                                                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-line/70 pt-2">
                                                        {mediaUrl ? (
                                                            <a
                                                                href={mediaUrl}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="inline-flex items-center gap-1 rounded-md border border-line bg-card px-2 py-1 text-[11px] font-semibold text-ink transition-colors hover:border-primary hover:text-primary"
                                                            >
                                                                <ExternalLink
                                                                    className="h-3 w-3"
                                                                    aria-hidden="true"
                                                                />
                                                                Open
                                                            </a>
                                                        ) : (
                                                            <span />
                                                        )}

                                                        {!isReadOnly && recordId ? (
                                                            <button
                                                                type="button"
                                                                disabled={isDeletingMedia}
                                                                onClick={() =>
                                                                    setDeleteTarget(item)
                                                                }
                                                                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-red-200 bg-red-50/70 px-2 py-1 text-[11px] font-semibold text-red-600 transition-colors hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400"
                                                            >
                                                                <Trash2
                                                                    className="h-3 w-3"
                                                                    aria-hidden="true"
                                                                />
                                                                Delete
                                                            </button>
                                                        ) : null}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {!isReadOnly && (
                        <MediaAttachmentField
                            items={mediaItems}
                            onChange={setMediaItems}
                            onUploadingChange={setIsUploadingMedia}
                            disabled={isPending}
                            organizationId={organizationId}
                            heading={
                                isEditMode
                                    ? "Add More Unit Media (Optional)"
                                    : "Unit Media (Optional)"
                            }
                            description="Upload photos or select from your Media Library to attach to this unit."
                        />
                    )}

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
                                    disabled={isPending || isUploadingMedia}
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
                                disabled={isPending || isUploadingMedia}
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

            <Modal.Window
                open={Boolean(deleteTarget)}
                onClose={() => !isDeletingMedia && setDeleteTarget(null)}
                hideCloseButton
                closeOnOverlayClick={!isDeletingMedia}
                closeOnEscape={!isDeletingMedia}
                className="max-w-md"
                ariaLabel="Delete unit media"
            >
                <div className="bg-card p-6 text-left text-ink">
                    <div className="flex items-start justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600 dark:bg-red-950/40 dark:text-red-400">
                                <AlertTriangle
                                    className="h-5 w-5"
                                    aria-hidden="true"
                                />
                            </div>
                            <div>
                                <h3 className="text-base font-semibold text-ink">
                                    Delete Unit Media
                                </h3>
                                <p className="text-xs text-mute">
                                    This action cannot be undone.
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            disabled={isDeletingMedia}
                            onClick={() => setDeleteTarget(null)}
                            aria-label="Close delete media modal"
                            className="cursor-pointer rounded-lg p-1.5 text-mute hover:bg-soft hover:text-ink disabled:opacity-50"
                        >
                            <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                    </div>

                    <p className="mt-4 rounded-xl border border-line bg-soft/60 p-3.5 text-xs text-ink">
                        Are you sure you want to permanently delete{" "}
                        <span className="font-semibold">
                            {deleteTarget
                                ? getMediaTitle(deleteTarget)
                                : "this media item"}
                        </span>{" "}
                        from this unit?
                    </p>

                    <div className="mt-5 flex items-center justify-end gap-2 border-t border-line pt-4">
                        <button
                            type="button"
                            disabled={isDeletingMedia}
                            onClick={() => setDeleteTarget(null)}
                            className="cursor-pointer rounded-lg border border-line bg-card px-4 py-2 text-xs font-semibold text-mute hover:bg-soft hover:text-ink disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={isDeletingMedia}
                            onClick={handleConfirmDeleteMedia}
                            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {isDeletingMedia ? (
                                <Loader2
                                    className="h-3.5 w-3.5 animate-spin"
                                    aria-hidden="true"
                                />
                            ) : (
                                <Trash2
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                />
                            )}
                            <span>
                                {isDeletingMedia ? "Deleting..." : "Delete Media"}
                            </span>
                        </button>
                    </div>
                </div>
            </Modal.Window>
        </div>
    );
}


"use client";

import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
    Building2,
    Film,
    Home,
    Image as ImageIcon,
    UploadCloud,
    X,
} from "lucide-react";
import AdminHeader from "@/app/_components/AdminHeader";
import FormInput from "@/app/_components/FormInput";
import MediaAttachmentField from "@/app/_components/MediaAttachmentField";
import MediaLibraryPickerModal from "@/app/_components/MediaLibraryPickerModal";
import SpinnerMini from "@/app/_components/SpinnerMini";
import { createMedia, updateMedia, uploadMediaFile } from "@/app/_lib/action";
import {
    compressMediaFile,
    formatCompressionSize,
} from "@/app/_lib/media-compression";
import { resolveMediaUrl } from "@/app/_lib/media-url";

const inputClass = (hasError) =>
    `rounded-lg border px-4 py-3 focus:outline-none focus:border-primary bg-card text-ink ${
        hasError ? "border-error" : "border-line"
    }`;

const readOnlyClass =
    "rounded-lg border border-line bg-soft/70 px-4 py-3 text-ink/80 cursor-not-allowed select-none";

function formatFileSize(bytes) {
    const num = Number(bytes);
    if (!Number.isFinite(num) || num <= 0) return "—";
    if (num < 1024) return `${num} B`;
    if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
    return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

export default function MediaForm({
    initialData = null,
    isEditMode = false,
    defaultPropertyId = "",
    propertyName = "",
    units = [],
    defaultUnitId = "",
    defaultReturnTo = "",
}) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const fileInputRef = useRef(null);

    const effectiveData = initialData || {};
    const recordId = effectiveData?.id || effectiveData?._id || null;
    const resolvedPropertyId =
        defaultPropertyId ||
        searchParams?.get("propertyId") ||
        effectiveData?.propertyId ||
        "";
    const resolvedUnitId =
        defaultUnitId ||
        searchParams?.get("unitId") ||
        effectiveData?.unitId ||
        "";
    const resolvedMediaId =
        effectiveData?.mediaId ||
        effectiveData?.media?.id ||
        effectiveData?.media?._id ||
        "";

    const rawReturnTo = defaultReturnTo || searchParams?.get("returnTo") || "";
    const backHref =
        rawReturnTo.startsWith("/") && !rawReturnTo.startsWith("//")
            ? rawReturnTo
            : isEditMode && resolvedPropertyId && recordId
              ? `/dashboard/property-owner/properties/${encodeURIComponent(resolvedPropertyId)}/media/${encodeURIComponent(recordId)}`
              : resolvedPropertyId
                ? `/dashboard/property-owner/properties/${encodeURIComponent(resolvedPropertyId)}/media`
                : "/dashboard/property-owner/properties";

    const [isPending, setIsPending] = useState(false);
    const [isUploadingFile, setIsUploadingFile] = useState(false);
    const [uploadStage, setUploadStage] = useState("");
    const [uploadProgress, setUploadProgress] = useState(0);
    const [isDragging, setIsDragging] = useState(false);
    const [pickerOpen, setPickerOpen] = useState(false);
    const [selectedFile, setSelectedFile] = useState(null);
    const [objectPreviewUrl, setObjectPreviewUrl] = useState("");
    const [mediaItems, setMediaItems] = useState([]);
    const [isUploadingBatch, setIsUploadingBatch] = useState(false);
    const [previewMeta, setPreviewMeta] = useState({
        url: resolveMediaUrl(effectiveData?.url || effectiveData?.media?.url || ""),
        fileName: effectiveData?.fileName || effectiveData?.media?.fileName || effectiveData?.name || "",
        fileSize: effectiveData?.fileSize ?? effectiveData?.media?.fileSize ?? "",
        mimeType: effectiveData?.mimeType || effectiveData?.media?.mimeType || "",
        kind: effectiveData?.kind || effectiveData?.media?.kind || effectiveData?.type || "IMAGE",
    });

    const {
        register,
        handleSubmit,
        setValue,
        watch,
        formState: { errors },
        reset,
    } = useForm({
        defaultValues: {
            propertyId: resolvedPropertyId || "",
            unitId: resolvedUnitId || "",
            mediaId: resolvedMediaId || "",
            caption: effectiveData?.caption || "",
            sortOrder: effectiveData?.sortOrder ?? 0,
        },
    });

    const watchedMediaId = watch("mediaId");

    useEffect(() => {
        return () => {
            if (objectPreviewUrl) {
                URL.revokeObjectURL(objectPreviewUrl);
            }
        };
    }, [objectPreviewUrl]);

    const applySelectedFile = async (file) => {
        if (!file) return;
        const mime = String(file.type || "").toLowerCase();
        const isImage = mime.startsWith("image/");

        if (!isImage) {
            toast.error("Please select an image file.");
            return;
        }

        if (objectPreviewUrl) {
            URL.revokeObjectURL(objectPreviewUrl);
        }

        const nextPreviewUrl = URL.createObjectURL(file);
        setSelectedFile(file);
        setObjectPreviewUrl(nextPreviewUrl);
        setPreviewMeta({
            url: nextPreviewUrl,
            fileName: file.name,
            fileSize: file.size,
            mimeType: file.type || "image/jpeg",
            kind: "IMAGE",
        });

        setIsUploadingFile(true);
        setUploadStage("processing");
        setUploadProgress(20);

        try {
            const {
                file: readyFile,
                originalSize,
                compressedSize,
                compressed,
            } = await compressMediaFile(file);

            setSelectedFile(readyFile);
            setPreviewMeta((prev) => ({
                ...prev,
                fileName: readyFile.name || prev.fileName,
                fileSize: readyFile.size ?? prev.fileSize,
                mimeType: readyFile.type || prev.mimeType,
            }));

            setUploadStage("uploading");
            setUploadProgress(50);

            const progressTimer = window.setInterval(() => {
                setUploadProgress((prev) => (prev < 90 ? Math.min(90, prev + 5) : prev));
            }, 250);

            const fd = new FormData();
            fd.append("file", readyFile);
            fd.append("kind", "IMAGE");

            let res;
            try {
                res = await uploadMediaFile(fd);
            } finally {
                window.clearInterval(progressTimer);
            }

            setUploadProgress(100);

            if (res?.success && res?.mediaId) {
                setValue("mediaId", res.mediaId, { shouldDirty: true, shouldValidate: true });
                setPreviewMeta((prev) => ({
                    ...prev,
                    url: res.url || prev.url,
                    fileName: res.fileName || prev.fileName,
                    fileSize: res.fileSize ?? prev.fileSize,
                    mimeType: res.mimeType || prev.mimeType,
                    kind: res.kind || prev.kind,
                }));
                toast.success(
                    compressed
                        ? `Uploaded (processed ${formatCompressionSize(originalSize)} → ${formatCompressionSize(compressedSize)})`
                        : "File uploaded and Media ID populated!"
                );
            } else {
                toast.error(
                    res?.message ||
                        "Upload failed. You can pick an existing asset from the Media Library or enter a Media ID."
                );
            }
        } catch (err) {
            toast.error(err?.message || "Failed to upload file.");
        } finally {
            setIsUploadingFile(false);
            setUploadStage("");
            setUploadProgress(0);
        }
    };

    const handleFileChange = (event) => {
        const file = event.target.files?.[0];
        if (file) void applySelectedFile(file);
    };

    const handleDragOver = (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!isDragging) setIsDragging(true);
    };

    const handleDragLeave = (event) => {
        event.preventDefault();
        event.stopPropagation();
        setIsDragging(false);
    };

    const handleDrop = (event) => {
        event.preventDefault();
        event.stopPropagation();
        setIsDragging(false);
        const file = event.dataTransfer?.files?.[0];
        if (file) void applySelectedFile(file);
    };

    const clearSelectedFile = () => {
        if (objectPreviewUrl) {
            URL.revokeObjectURL(objectPreviewUrl);
        }
        setSelectedFile(null);
        setObjectPreviewUrl("");
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
        if (!isEditMode) {
            setPreviewMeta({
                url: "",
                fileName: "",
                fileSize: "",
                mimeType: "",
                kind: "IMAGE",
            });
        }
    };

    const onSubmit = (data) => {
        if (isPending || isUploadingFile || isUploadingBatch) return;

        const targetPropertyId = String(
            resolvedPropertyId || data.propertyId || ""
        ).trim();
        const targetUnitId = String(data.unitId || "").trim();
        const defaultCaption = String(data.caption || "").trim();
        const baseSortOrder =
            data.sortOrder !== "" && data.sortOrder != null
                ? Number(data.sortOrder)
                : 0;

        if (!targetPropertyId) {
            toast.error("No property is linked to this media upload.");
            return;
        }

        if (isEditMode && recordId) {
            const targetMediaId = String(data.mediaId || "").trim();
            if (!targetMediaId) {
                toast.error("Select from Media Library, upload a local file, or enter a Media ID.");
                return;
            }

            const payload = {
                propertyId: targetPropertyId,
                ...(targetUnitId ? { unitId: targetUnitId } : {}),
                mediaId: targetMediaId,
                ...(defaultCaption ? { caption: defaultCaption } : {}),
                sortOrder: baseSortOrder,
            };

            setIsPending(true);
            toast.promise(updateMedia(recordId, payload, targetPropertyId), {
                loading: "Updating media...",
                success: (res) => {
                    setIsPending(false);
                    if (!res?.success) {
                        throw new Error(res?.message || "Failed to update media.");
                    }
                    router.refresh();
                    setTimeout(() => {
                        router.push(backHref);
                    }, 600);
                    return res?.message || "Media updated successfully!";
                },
                error: (err) => {
                    setIsPending(false);
                    return err?.message || "Failed to update media.";
                },
            });
            return;
        }

        // Create mode: support multiple queued items + optional comma-separated Media IDs
        const combinedItems = [];
        const seenIds = new Set();

        for (const item of mediaItems) {
            const mid = String(item?.mediaId || "").trim();
            if (!mid || seenIds.has(mid)) continue;
            seenIds.add(mid);
            combinedItems.push({
                mediaId: mid,
                caption: item.caption?.trim() || defaultCaption,
            });
        }

        const manualIds = String(data.mediaId || "")
            .split(/[\s,]+/)
            .map((v) => v.trim())
            .filter(Boolean);
        for (const mid of manualIds) {
            if (seenIds.has(mid)) continue;
            seenIds.add(mid);
            combinedItems.push({
                mediaId: mid,
                caption: defaultCaption,
            });
        }

        if (combinedItems.length === 0) {
            toast.error("Upload files, select from Media Library, or enter at least one Media ID.");
            return;
        }

        const batchPayload = {
            propertyId: targetPropertyId,
            ...(targetUnitId ? { unitId: targetUnitId } : {}),
            items: combinedItems.map((item, idx) => ({
                mediaId: item.mediaId,
                ...(item.caption ? { caption: item.caption } : {}),
                sortOrder: baseSortOrder + idx,
            })),
        };

        setIsPending(true);
        toast.promise(createMedia(batchPayload), {
            loading:
                combinedItems.length > 1
                    ? `Saving ${combinedItems.length} media items...`
                    : "Saving media...",
            success: (res) => {
                setIsPending(false);
                if (!res?.success) {
                    throw new Error(res?.message || "Failed to save media.");
                }
                setMediaItems([]);
                clearSelectedFile();
                reset();
                router.refresh();
                setTimeout(() => {
                    router.push(backHref);
                }, 600);
                return res?.message || "Media saved successfully!";
            },
            error: (err) => {
                setIsPending(false);
                return err?.message || "Failed to save media.";
            },
        });
    };

    const activePreviewUrl = objectPreviewUrl || previewMeta.url || "";
    const activeCaption = watch("caption") || "";
    const isPreviewVideo =
        String(previewMeta.mimeType || "").startsWith("video/") ||
        previewMeta.kind === "VIDEO" ||
        /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(String(activePreviewUrl));
    const isPreviewImage =
        !isPreviewVideo &&
        Boolean(activePreviewUrl) &&
        (Boolean(objectPreviewUrl) ||
            String(previewMeta.mimeType || "").startsWith("image/") ||
            previewMeta.kind === "IMAGE" ||
            previewMeta.kind === "FLOOR_PLAN" ||
            /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(String(activePreviewUrl)));

    const propertyDisplayLabel =
        propertyName || (resolvedPropertyId ? "Selected Property" : "No property selected");

    const unitsList = Array.isArray(units) ? units : [];

    return (
        <div className="flex-1 flex flex-col min-h-screen bg-canvas text-ink">
            <AdminHeader
                title={isEditMode ? "Edit Media" : "Add Media"}
                backHref={backHref}
            />

            <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-8 sm:px-6 sm:py-10 flex flex-col gap-6">
                <header className="flex flex-col items-center justify-center text-center gap-2">
                    <h1 className="text-2xl sm:text-3xl font-bold font-sans text-ink">
                        {isEditMode ? "Edit Property Media" : "Add Property Media"}
                    </h1>
                    <p className="font-mono text-sm text-mute">
                        {isEditMode
                            ? "Update the linked unit, media asset, caption, or display order."
                            : "Choose from the Media Library or upload a local file to attach it to this property or unit."}
                    </p>
                </header>

                <form
                    onSubmit={handleSubmit(onSubmit)}
                    className="p-6 sm:p-8 flex flex-col gap-8 rounded-2xl border border-line bg-card shadow-sm"
                >
                    <input
                        type="hidden"
                        {...register("propertyId")}
                        value={resolvedPropertyId}
                    />

                    {/* Media Source & Preview */}
                    <div className="flex flex-col gap-6">
                        <p className="text-base font-semibold text-ink border-b border-line pb-3">
                            Property, Unit &amp; Media Source
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                            <FormInput label="Property (Locked)" id="propertyDisplay">
                                <div
                                    id="propertyDisplay"
                                    aria-readonly="true"
                                    className={`${readOnlyClass} flex items-center gap-2.5 text-sm font-medium`}
                                >
                                    <Building2
                                        className="h-4 w-4 shrink-0 text-primary"
                                        aria-hidden="true"
                                    />
                                    <span className="truncate">{propertyDisplayLabel}</span>
                                </div>
                            </FormInput>

                            <FormInput label="Unit (Optional)" id="unitId">
                                <div className="relative">
                                    <select
                                        {...register("unitId")}
                                        id="unitId"
                                        className={`w-full ${inputClass(false)}`}
                                    >
                                        <option value="">Property-wide (No specific unit)</option>
                                        {unitsList.map((u) => {
                                            const uid = String(u?.id || u?._id || "");
                                            if (!uid) return null;
                                            const label =
                                                u?.name ||
                                                u?.unitNumber ||
                                                u?.code ||
                                                "Unit";
                                            return (
                                                <option key={uid} value={uid}>
                                                    {label}
                                                </option>
                                            );
                                        })}
                                    </select>
                                </div>
                            </FormInput>
                        </div>

                        {isEditMode ? (
                            <>
                                {/* Drag and Drop File Input OR Media Library Picker */}
                                <div className="flex flex-col gap-2">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="text-sm font-medium text-ink">
                                            Select from Uploaded Media or Upload Local File
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setPickerOpen(true)}
                                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/5 px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
                                        >
                                            <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                                            Choose from Media Library
                                        </button>
                                    </div>
                                    <div
                                        role="button"
                                        tabIndex={0}
                                        onClick={() => fileInputRef.current?.click()}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter" || e.key === " ") {
                                                e.preventDefault();
                                                fileInputRef.current?.click();
                                            }
                                        }}
                                        onDragOver={handleDragOver}
                                        onDragLeave={handleDragLeave}
                                        onDrop={handleDrop}
                                        className={`flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-6 text-center transition-colors cursor-pointer ${
                                            isDragging
                                                ? "border-primary bg-primary/10"
                                                : "border-line bg-soft/40 hover:border-primary/60 hover:bg-soft/70"
                                        }`}
                                    >
                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept="image/*"
                                            onChange={handleFileChange}
                                            className="hidden"
                                        />
                                        {isUploadingFile ? (
                                            <div className="w-full max-w-sm space-y-2 py-2">
                                                <div className="flex items-center justify-between gap-2 text-xs">
                                                    <span className="font-semibold text-ink">
                                                        {uploadStage === "processing"
                                                            ? "Processing image…"
                                                            : "Uploading file to Media Library…"}
                                                    </span>
                                                    <span className="font-mono font-semibold tabular-nums text-primary">
                                                        {uploadProgress}%
                                                    </span>
                                                </div>
                                                <div
                                                    role="progressbar"
                                                    aria-valuenow={uploadProgress}
                                                    aria-valuemin={0}
                                                    aria-valuemax={100}
                                                    aria-label={
                                                        uploadStage === "processing"
                                                            ? "Processing image"
                                                            : "Uploading file"
                                                    }
                                                    className="h-2 w-full overflow-hidden rounded-full bg-line"
                                                >
                                                    <div
                                                        className="h-full rounded-full bg-primary transition-all duration-300 ease-out"
                                                        style={{ width: `${uploadProgress}%` }}
                                                    />
                                                </div>
                                            </div>
                                        ) : (
                                            <>
                                                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                                                    <UploadCloud className="h-6 w-6" aria-hidden="true" />
                                                </div>
                                                <div>
                                                    <p className="text-sm font-semibold text-ink">
                                                        {selectedFile
                                                            ? selectedFile.name
                                                            : "Drag & drop an image here, or click to upload from device"}
                                                    </p>
                                                    <p className="mt-1 text-xs text-mute">
                                                        Uploads the file and fills its Media ID automatically — or pick an existing file from your Media Library above.
                                                    </p>
                                                </div>
                                            </>
                                        )}
                                        {selectedFile && !isUploadingFile && (
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    clearSelectedFile();
                                                }}
                                                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-card px-3 py-1.5 text-xs font-medium text-mute hover:text-error transition-colors cursor-pointer"
                                            >
                                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                                                Remove file
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {(activePreviewUrl ||
                                    previewMeta.fileName ||
                                    previewMeta.mimeType ||
                                    previewMeta.fileSize) && (
                                    <div className="overflow-hidden rounded-xl border border-line bg-soft/30">
                                        {(isPreviewVideo || isPreviewImage) && activePreviewUrl && (
                                            <div className="flex items-center justify-center bg-black/5 p-4 dark:bg-black/25">
                                                {isPreviewVideo ? (
                                                    <video
                                                        key={activePreviewUrl}
                                                        src={activePreviewUrl}
                                                        controls
                                                        className="max-h-72 w-full rounded-lg"
                                                    />
                                                ) : (
                                                    /* eslint-disable-next-line @next/next/no-img-element */
                                                    <img
                                                        src={activePreviewUrl}
                                                        alt={previewMeta.fileName || "Media preview"}
                                                        className="max-h-72 w-auto rounded-lg object-contain"
                                                    />
                                                )}
                                            </div>
                                        )}

                                        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-line p-4 text-xs">
                                            <div className="min-w-0">
                                                <dt className="font-semibold uppercase tracking-wider text-mute text-[10.5px]">
                                                    File Name
                                                </dt>
                                                <dd className="mt-1 truncate font-mono font-medium text-ink">
                                                    {previewMeta.fileName || "—"}
                                                </dd>
                                            </div>
                                            <div className="min-w-0">
                                                <dt className="font-semibold uppercase tracking-wider text-mute text-[10.5px]">
                                                    MIME Type
                                                </dt>
                                                <dd className="mt-1 truncate font-mono font-medium text-ink">
                                                    {previewMeta.mimeType || "—"}
                                                </dd>
                                            </div>
                                            <div className="min-w-0">
                                                <dt className="font-semibold uppercase tracking-wider text-mute text-[10.5px]">
                                                    File Size
                                                </dt>
                                                <dd className="mt-1 truncate font-mono font-medium text-ink">
                                                    {previewMeta.fileSize
                                                        ? `${formatFileSize(previewMeta.fileSize)} (${Number(previewMeta.fileSize).toLocaleString()} B)`
                                                        : "—"}
                                                </dd>
                                            </div>
                                        </dl>
                                    </div>
                                )}
                            </>
                        ) : (
                            <MediaAttachmentField
                                items={mediaItems}
                                onChange={setMediaItems}
                                onUploadingChange={setIsUploadingBatch}
                                disabled={isPending}
                                heading="Upload or Select Multiple Media Assets"
                                description="Drag & drop images, floor plans, or documents, or open the Media Selection Modal to queue multiple assets."
                            />
                        )}
                    </div>

                    {/* Attachment Payload Details */}
                    <div className="flex flex-col gap-6">
                        <p className="text-base font-semibold text-ink border-b border-line pb-3">
                            Attachment Details
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                            <FormInput
                                label={isEditMode ? "Media ID *" : "Additional Media IDs (Optional)"}
                                id="mediaId"
                            >
                                <input
                                    {...register("mediaId", {
                                        required: isEditMode ? "Media ID is required" : false,
                                    })}
                                    type="text"
                                    id="mediaId"
                                    placeholder={
                                        isEditMode
                                            ? "Auto-filled from Media Library or upload"
                                            : "Optional comma-separated Media IDs"
                                    }
                                    className={`font-mono ${inputClass(errors.mediaId)}`}
                                />
                                {errors.mediaId && (
                                    <span className="-mt-2 text-xs text-error">
                                        {errors.mediaId.message}
                                    </span>
                                )}
                            </FormInput>

                            <FormInput
                                label={isEditMode ? "Sort Order" : "Starting Sort Order"}
                                id="sortOrder"
                            >
                                <input
                                    {...register("sortOrder", {
                                        min: { value: 0, message: "Must be 0 or greater" },
                                    })}
                                    type="number"
                                    min="0"
                                    step="1"
                                    id="sortOrder"
                                    placeholder="0"
                                    className={inputClass(errors.sortOrder)}
                                />
                            </FormInput>
                        </div>

                        <FormInput
                            label={isEditMode ? "Caption" : "Default Caption (Optional)"}
                            id="caption"
                        >
                            <textarea
                                {...register("caption")}
                                id="caption"
                                rows={3}
                                placeholder={
                                    isEditMode
                                        ? "Optional caption describing this picture or video"
                                        : "Applied to queued items without their own caption"
                                }
                                className={`${inputClass(false)} resize-y`}
                            />
                        </FormInput>
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 border-t border-line pt-6">
                        <Link
                            href={backHref}
                            className="w-full sm:w-auto text-center rounded-lg border border-line px-6 py-3 font-mono text-sm font-medium text-ink hover:bg-canvas transition-colors"
                        >
                            Cancel
                        </Link>
                        <button
                            type="submit"
                            disabled={
                                isPending ||
                                isUploadingFile ||
                                isUploadingBatch ||
                                (isEditMode
                                    ? !watchedMediaId
                                    : mediaItems.length === 0 && !String(watchedMediaId || "").trim())
                            }
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-8 py-3 font-mono text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60 transition-colors cursor-pointer"
                        >
                            {isPending ? (
                                <SpinnerMini />
                            ) : (
                                <Home className="h-4 w-4" aria-hidden="true" />
                            )}
                            <span>
                                {isPending
                                    ? isEditMode
                                        ? "Updating..."
                                        : "Saving..."
                                    : isEditMode
                                      ? "Save Changes"
                                      : mediaItems.length > 1
                                        ? `Save ${mediaItems.length} Media Items`
                                        : "Save Media"}
                            </span>
                        </button>
                    </div>
                </form>
            </main>

            <MediaLibraryPickerModal
                open={pickerOpen}
                onClose={() => setPickerOpen(false)}
                accept="all"
                title="Choose from Uploaded Media"
                onSelect={(item) => {
                    clearSelectedFile();
                    const pickedMediaId = String(item?.mediaId || item?.id || "").trim();
                    setValue("mediaId", pickedMediaId, { shouldDirty: true, shouldValidate: true });
                    setPreviewMeta({
                        url: item?.url || "",
                        fileName: item?.fileName || "",
                        fileSize: item?.fileSize ?? "",
                        mimeType: item?.mimeType || "",
                        kind: item?.kind || "IMAGE",
                    });
                    if (item?.caption && !watch("caption")) {
                        setValue("caption", item.caption, { shouldDirty: true });
                    }
                    toast.success("Selected from Media Library");
                }}
            />
        </div>
    );
}

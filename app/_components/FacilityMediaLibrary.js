"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  Building2,
  Copy,
  Check,
  Film,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Link2,
  List,
  Pencil,
  Plus,
  Search,
  UploadCloud,
  X,
} from "lucide-react";
import HeroBand from "@/app/_components/HeroBand";
import DashboardGridItem from "@/app/_components/DashboardGridItems";
import EmptyState from "@/app/_components/EmptyState";
import MediaPreviewModalButton from "@/app/_components/MediaPreviewModalButton";
import DeleteMediaButton from "@/app/_components/DeleteMediaButton";
import MediaLibraryPickerModal from "@/app/_components/MediaLibraryPickerModal";
import SpinnerMini from "@/app/_components/SpinnerMini";
import {
  createMedia,
  getPropertyUnitsAction,
  uploadMediaFile,
} from "@/app/_lib/action";
import {
  compressMediaFile,
  formatCompressionSize,
} from "@/app/_lib/media-compression";
import {
  formatMediaDate,
  formatMediaFileSize,
  resolveMediaUrl,
} from "@/app/_lib/media-url";

function getMediaUrl(item) {
  return resolveMediaUrl(item?.url || item?.media?.url || "");
}

function getMediaMime(item) {
  return String(item?.mimeType || item?.media?.mimeType || "").toLowerCase();
}

function getMediaKind(item) {
  return String(
    item?.kind || item?.media?.kind || item?.type || ""
  ).toUpperCase();
}

function isImageMedia(item) {
  const mime = getMediaMime(item);
  const kind = getMediaKind(item);
  const url = getMediaUrl(item);
  return (
    mime.startsWith("image/") ||
    kind === "IMAGE" ||
    /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(url)
  );
}

function isVideoMedia(item) {
  const mime = getMediaMime(item);
  const kind = getMediaKind(item);
  const url = getMediaUrl(item);
  return (
    mime.startsWith("video/") ||
    kind === "VIDEO" ||
    /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url)
  );
}

function formatFileSize(bytes) {
  return formatMediaFileSize(bytes);
}

function formatDate(value) {
  return formatMediaDate(value);
}

function titleCase(value) {
  if (!value) return "Media";
  return String(value)
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function FacilityMediaLibrary({
  initialMedia = [],
  properties = [],
  today = "",
  basePath = "/dashboard/facility-manager",
  roleLabel = "Facility manager",
}) {
  const router = useRouter();
  const fileInputRef = useRef(null);

  const [viewMode, setViewMode] = useState("grid");
  const [kindFilter, setKindFilter] = useState("ALL");
  const [propertyFilter, setPropertyFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedId, setCopiedId] = useState(null);

  // Upload & Attach panel state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [uploadStage, setUploadStage] = useState("");
  const [compressionProgress, setCompressionProgress] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [objectPreviewUrl, setObjectPreviewUrl] = useState("");

  const defaultPropId = String(properties[0]?.id || properties[0]?._id || "");
  const [propertyId, setPropertyId] = useState(defaultPropId);
  const [units, setUnits] = useState([]);
  const [unitId, setUnitId] = useState("");
  const [mediaId, setMediaId] = useState("");
  const [caption, setCaption] = useState("");
  const [sortOrder, setSortOrder] = useState(0);
  const [previewUrl, setPreviewUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileSize, setFileSize] = useState("");
  const [mimeType, setMimeType] = useState("");
  const [kind, setKind] = useState("IMAGE");

  useEffect(() => {
    return () => {
      if (objectPreviewUrl) URL.revokeObjectURL(objectPreviewUrl);
    };
  }, [objectPreviewUrl]);

  useEffect(() => {
    let cancelled = false;
    const pid = String(propertyId || defaultPropId).trim();
    if (!pid) {
      setUnits([]);
      setUnitId("");
      return;
    }
    setUnitId("");
    getPropertyUnitsAction(pid)
      .then((res) => {
        if (!cancelled && res?.success) {
          setUnits(Array.isArray(res.units) ? res.units : []);
        }
      })
      .catch(() => {
        if (!cancelled) setUnits([]);
      });
    return () => {
      cancelled = true;
    };
  }, [propertyId, defaultPropId]);

  const applyLocalFile = async (file) => {
    if (!file) return;
    const mime = String(file.type || "").toLowerCase();
    const isImg = mime.startsWith("image/");
    const isVid = mime.startsWith("video/");
    if (!isImg && !isVid) {
      toast.error("Please select an image or video file.");
      return;
    }
    if (objectPreviewUrl) URL.revokeObjectURL(objectPreviewUrl);
    const localBlobUrl = URL.createObjectURL(file);
    setSelectedFile(file);
    setObjectPreviewUrl(localBlobUrl);
    setPreviewUrl(localBlobUrl);
    setFileName(file.name);
    setFileSize(String(file.size));
    setMimeType(file.type || (isVid ? "video/mp4" : "image/jpeg"));
    setKind(isVid ? "VIDEO" : "IMAGE");

    setIsUploadingFile(true);
    setUploadStage("compressing");
    setCompressionProgress(isVid ? 0 : null);

    try {
      const {
        file: readyFile,
        originalSize,
        compressedSize,
        compressed,
      } = await compressMediaFile(file, {
        onProgress: (pct) => setCompressionProgress(pct),
      });

      setSelectedFile(readyFile);
      setFileName(readyFile.name);
      setFileSize(String(readyFile.size));
      setMimeType(readyFile.type || (isVid ? "video/mp4" : "image/jpeg"));

      setUploadStage("uploading");
      setCompressionProgress(null);

      const fd = new FormData();
      fd.append("file", readyFile);
      fd.append("kind", isVid ? "VIDEO" : "IMAGE");
      const res = await uploadMediaFile(fd);
      if (res?.success && res?.mediaId) {
        setMediaId(res.mediaId);
        if (res.url) setPreviewUrl(res.url);
        if (res.fileName) setFileName(res.fileName);
        if (res.fileSize != null) setFileSize(String(res.fileSize));
        if (res.mimeType) setMimeType(res.mimeType);
        if (res.kind) setKind(res.kind);
        toast.success(
          compressed
            ? `Uploaded (compressed ${formatCompressionSize(originalSize)} → ${formatCompressionSize(compressedSize)})`
            : "File uploaded and ready to attach!"
        );
      } else {
        toast.error(
          res?.message ||
            "File upload failed. You can pick from Media Library or enter a Media ID."
        );
      }
    } catch (err) {
      toast.error(err?.message || "Failed to upload file.");
    } finally {
      setIsUploadingFile(false);
      setUploadStage("");
      setCompressionProgress(null);
    }
  };

  const resetUploadForm = () => {
    if (objectPreviewUrl) URL.revokeObjectURL(objectPreviewUrl);
    setSelectedFile(null);
    setObjectPreviewUrl("");
    setPreviewUrl("");
    setUnitId("");
    setMediaId("");
    setCaption("");
    setFileName("");
    setFileSize("");
    setMimeType("");
    setKind("IMAGE");
    setSortOrder(0);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleUploadSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || isUploadingFile) return;

    const targetPropId = String(propertyId || defaultPropId).trim();
    if (!targetPropId) {
      toast.error("Select a property to attach this media to.");
      return;
    }
    if (!mediaId.trim()) {
      toast.error("Upload a file, choose from Media Library, or enter a Media ID.");
      return;
    }

    const payload = {
      propertyId: targetPropId,
      ...(unitId.trim() ? { unitId: unitId.trim() } : {}),
      mediaId: mediaId.trim(),
      ...(caption.trim() ? { caption: caption.trim() } : {}),
      sortOrder: Number(sortOrder) || 0,
    };

    setIsSubmitting(true);
    try {
      const res = await createMedia(payload);
      if (!res?.success) {
        toast.error(res?.message || "Failed to attach media.");
        return;
      }
      toast.success(res?.message || "Media attached successfully!");
      resetUploadForm();
      setUploadOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err?.message || "Failed to attach media.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyUrl = async (mediaItem) => {
    const link = getMediaUrl(mediaItem);
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      const id = mediaItem?.id || mediaItem?._id || link;
      setCopiedId(id);
      toast.success("Media URL copied");
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      toast.error("Could not copy URL");
    }
  };

  const handleCopyMediaId = async (mediaItem) => {
    const assetId = String(mediaItem?.mediaId || mediaItem?.id || mediaItem?._id || "").trim();
    if (!assetId) return;
    try {
      await navigator.clipboard.writeText(assetId);
      setCopiedId(`id:${assetId}`);
      toast.success("Media ID copied");
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      toast.error("Could not copy Media ID");
    }
  };

  const handleAttachExisting = (mediaItem) => {
    if (objectPreviewUrl) URL.revokeObjectURL(objectPreviewUrl);
    const assetId = String(mediaItem?.mediaId || mediaItem?.id || mediaItem?._id || "").trim();
    const resolvedUrl = getMediaUrl(mediaItem);
    const itemFileName = mediaItem?.fileName || mediaItem?.media?.fileName || "";
    const itemFileSize = mediaItem?.fileSize ?? mediaItem?.media?.fileSize;
    const itemMime = mediaItem?.mimeType || mediaItem?.media?.mimeType || "";
    const itemKind = getMediaKind(mediaItem) || "IMAGE";

    setSelectedFile(null);
    setObjectPreviewUrl("");
    setMediaId(assetId);
    setPreviewUrl(resolvedUrl);
    setFileName(itemFileName);
    setFileSize(itemFileSize != null ? String(itemFileSize) : "");
    setMimeType(itemMime);
    setKind(itemKind);
    if (mediaItem?.caption) setCaption(mediaItem.caption);
    setUploadOpen(true);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const imageCount = initialMedia.filter(isImageMedia).length;
  const videoCount = initialMedia.filter(isVideoMedia).length;
  const otherCount = Math.max(0, initialMedia.length - imageCount - videoCount);

  const filteredMedia = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return initialMedia.filter((item) => {
      if (kindFilter === "IMAGE" && !isImageMedia(item)) return false;
      if (kindFilter === "VIDEO" && !isVideoMedia(item)) return false;
      if (kindFilter === "OTHER" && (isImageMedia(item) || isVideoMedia(item))) {
        return false;
      }
      if (propertyFilter !== "ALL") {
        const pid = String(item?.propertyId || item?.property?.id || "");
        if (pid !== propertyFilter) return false;
      }
      if (q) {
        const hay = [
          item?.id,
          item?.mediaId,
          item?.uploadedById,
          item?.mimeType,
          item?.media?.mimeType,
          item?.fileName,
          item?.media?.fileName,
          item?.caption,
          item?.title,
          item?.propertyName,
          item?.unitName,
          item?.kind,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [initialMedia, kindFilter, propertyFilter, searchQuery]);

  const activePreviewUrl = objectPreviewUrl || previewUrl;
  const isPreviewVideo =
    String(mimeType).startsWith("video/") ||
    kind === "VIDEO" ||
    /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(activePreviewUrl);

  return (
    <div className="space-y-6 p-2 sm:p-4">
      <HeroBand
        tagline={`${roleLabel} · ${today}`}
        title="Media Library"
        description="Upload, organize, and attach property or unit photos, walkthrough videos, and floor plans across your forms."
        stats={[
          { label: "Total Media", value: initialMedia.length, hint: "All uploaded assets" },
          { label: "Images", value: imageCount, hint: "Photos & gallery" },
          { label: "Videos", value: videoCount, hint: "Walkthroughs" },
          { label: "Properties", value: properties.length, hint: "Linked properties" },
        ]}
        actions={
          <button
            type="button"
            onClick={() => setUploadOpen((prev) => !prev)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-white/95 px-4 py-2.5 text-[13px] font-semibold text-side transition-colors hover:bg-white"
          >
            {uploadOpen ? (
              <>
                <X className="h-4 w-4" aria-hidden="true" />
                Close uploader
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Upload media
              </>
            )}
          </button>
        }
      />

      {/* Inline Upload & Attach Panel */}
      {uploadOpen && (
        <form
          onSubmit={handleUploadSubmit}
          className="rounded-2xl border border-line bg-card p-5 shadow-sm sm:p-7 space-y-6"
        >
          <div className="flex items-center justify-between gap-4 border-b border-line pb-4">
            <div>
              <h2 className="text-lg font-semibold text-ink">
                Upload or attach property media
              </h2>
              <p className="mt-0.5 text-xs text-mute">
                Upload a local file or select from already uploaded media, then attach it to a property and optional unit.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                resetUploadForm();
                setUploadOpen(false);
              }}
              aria-label="Close upload form"
              className="rounded-lg p-1.5 text-mute hover:bg-soft hover:text-ink cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm font-medium text-ink">
              Property *
              <select
                value={propertyId}
                onChange={(e) => setPropertyId(e.target.value)}
                required
                className="w-full rounded-lg border border-line bg-card px-3.5 py-2.5 text-sm text-ink outline-none focus:border-primary"
              >
                <option value="" disabled>
                  Select a property…
                </option>
                {properties.map((prop) => {
                  const pid = String(prop?.id || prop?._id || "");
                  return (
                    <option key={pid} value={pid}>
                      {prop?.name || prop?.property_name || "Untitled Property"}
                    </option>
                  );
                })}
              </select>
            </label>

            <label className="space-y-1.5 text-sm font-medium text-ink">
              Unit <span className="font-normal text-mute">(Optional)</span>
              <select
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
                className="w-full rounded-lg border border-line bg-card px-3.5 py-2.5 text-sm text-ink outline-none focus:border-primary"
              >
                <option value="">Property-wide (No specific unit)</option>
                {units.map((u) => {
                  const uid = String(u?.id || u?._id || "");
                  if (!uid) return null;
                  return (
                    <option key={uid} value={uid}>
                      {u?.name || u?.unitNumber || u?.code || "Unit"}
                    </option>
                  );
                })}
              </select>
            </label>
          </div>

          {/* Local drag & drop OR Media Library Picker */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-ink">
                Upload File or Choose Existing Media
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
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setIsDragging(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer?.files?.[0];
                if (file) void applyLocalFile(file);
              }}
              className={`flex cursor-pointer flex-col items-center justify-center gap-2.5 rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
                isDragging
                  ? "border-primary bg-primary/10"
                  : "border-line bg-soft/40 hover:border-primary/60 hover:bg-soft/70"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void applyLocalFile(f);
                }}
                className="hidden"
              />
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
                {isUploadingFile ? (
                  <SpinnerMini />
                ) : (
                  <UploadCloud className="h-5 w-5" aria-hidden="true" />
                )}
              </div>
              <div>
                <p className="text-sm font-semibold text-ink">
                  {uploadStage === "compressing"
                    ? compressionProgress !== null
                      ? `Compressing video (${compressionProgress}%)…`
                      : "Compressing image…"
                    : isUploadingFile
                      ? "Uploading file to Media Library…"
                      : selectedFile
                        ? selectedFile.name
                        : "Drag & drop an image or video here, or click to upload"}
                </p>
                <p className="mt-1 text-xs text-mute">
                  Uploads the file and auto-populates the Media ID below.
                </p>
              </div>
            </div>
          </div>

          {activePreviewUrl && (
            <div className="overflow-hidden rounded-xl border border-line bg-soft/40 p-3">
              <div className="flex justify-center">
                {isPreviewVideo ? (
                  <video
                    key={activePreviewUrl}
                    src={activePreviewUrl}
                    controls
                    className="max-h-60 rounded-lg"
                  />
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={activePreviewUrl}
                    alt={fileName || "Media preview"}
                    className="max-h-60 rounded-lg object-contain"
                  />
                )}
              </div>
              {(fileName || mimeType || fileSize) && (
                <div className="mt-3 flex flex-wrap items-center justify-center gap-4 border-t border-line pt-2.5 font-mono text-xs text-mute">
                  <span>{fileName || "—"}</span>
                  <span>·</span>
                  <span>{mimeType || "—"}</span>
                  <span>·</span>
                  <span>{formatFileSize(fileSize)}</span>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm font-medium text-ink">
              Media ID *
              <input
                type="text"
                required
                value={mediaId}
                onChange={(e) => setMediaId(e.target.value)}
                placeholder="Auto-filled from upload or Media Library"
                className="w-full rounded-lg border border-line bg-card px-3.5 py-2.5 font-mono text-sm text-ink outline-none focus:border-primary"
              />
            </label>

            <label className="space-y-1.5 text-sm font-medium text-ink">
              Sort Order
              <input
                type="number"
                min="0"
                step="1"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="w-full rounded-lg border border-line bg-card px-3.5 py-2.5 text-sm text-ink outline-none focus:border-primary"
              />
            </label>

            <label className="space-y-1.5 text-sm font-medium text-ink sm:col-span-2">
              Caption
              <input
                type="text"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Optional caption"
                className="w-full rounded-lg border border-line bg-card px-3.5 py-2.5 text-sm text-ink outline-none focus:border-primary"
              />
            </label>
          </div>

          <div className="flex justify-end gap-3 border-t border-line pt-4">
            <button
              type="button"
              onClick={() => {
                resetUploadForm();
                setUploadOpen(false);
              }}
              className="rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-soft cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isUploadingFile}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60"
            >
              {isSubmitting ? <SpinnerMini /> : <UploadCloud className="h-4 w-4" />}
              <span>{isSubmitting ? "Saving…" : "Save Media"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Filter & View Bar */}
      <DashboardGridItem title={`All Media (${filteredMedia.length})`}>
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: "ALL", label: `All (${initialMedia.length})` },
              { id: "IMAGE", label: `Images (${imageCount})` },
              { id: "VIDEO", label: `Videos (${videoCount})` },
              ...(otherCount > 0
                ? [{ id: "OTHER", label: `Other (${otherCount})` }]
                : []),
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setKindFilter(tab.id)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  kindFilter === tab.id
                    ? "bg-primary text-white"
                    : "border border-line bg-soft/60 text-mute hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {properties.length > 1 && (
              <select
                value={propertyFilter}
                onChange={(e) => setPropertyFilter(e.target.value)}
                aria-label="Filter by property"
                className="rounded-lg border border-line bg-card px-3 py-2 text-xs font-medium text-ink outline-none focus:border-primary"
              >
                <option value="ALL">All properties</option>
                {properties.map((p) => {
                  const pid = String(p?.id || p?._id || "");
                  return (
                    <option key={pid} value={pid}>
                      {p?.name || p?.property_name || "Property"}
                    </option>
                  );
                })}
              </select>
            )}

            <div className="relative flex-1 sm:w-52 sm:flex-initial">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-mute" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search media…"
                className="w-full rounded-lg border border-line bg-card py-2 pl-8 pr-3 text-xs text-ink outline-none focus:border-primary"
              />
            </div>

            <div className="inline-flex rounded-lg border border-line bg-soft p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                aria-label="Grid view"
                className={`cursor-pointer rounded-md p-1.5 transition-colors ${
                  viewMode === "grid"
                    ? "bg-card text-primary shadow-sm"
                    : "text-mute hover:text-ink"
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-label="Table view"
                className={`cursor-pointer rounded-md p-1.5 transition-colors ${
                  viewMode === "table"
                    ? "bg-card text-primary shadow-sm"
                    : "text-mute hover:text-ink"
                }`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {filteredMedia.length === 0 ? (
          <EmptyState
            message={
              initialMedia.length === 0
                ? "No media uploaded yet"
                : "No media matches your filters"
            }
            description={
              initialMedia.length === 0
                ? "Upload property images, walkthrough videos, or floor plans to build your reusable media library."
                : "Try clearing your search or switching the media filter."
            }
            cta={initialMedia.length === 0 ? "Upload media" : undefined}
            onAction={
              initialMedia.length === 0 ? () => setUploadOpen(true) : undefined
            }
          />
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredMedia.map((item, idx) => {
              const id = item?.id || item?._id || `media-${idx}`;
              const assetMediaId = String(item?.mediaId || item?.id || item?._id || "").trim();
              const itemUrl = getMediaUrl(item);
              const itemKind = getMediaKind(item);
              const itemMime = getMediaMime(item);
              const itemFileName = item?.fileName || item?.media?.fileName || "";
              const itemFileSize = item?.fileSize ?? item?.media?.fileSize;
              const createdAt = item?.createdAt || item?.created_at || "";
              const updatedAt = item?.updatedAt || item?.updated_at || "";
              const uploadedById = item?.uploadedById || "";
              const title =
                itemFileName ||
                item?.caption ||
                item?.title ||
                "Untitled Media";
              const isImg = isImageMedia(item);
              const isVid = isVideoMedia(item);
              const itemPropId = item?.propertyId || item?.property?.id || "";
              const isAttached = Boolean(itemPropId);
              const editHref =
                isAttached && (item?.id || item?._id)
                  ? `/admin/add-new-media?mediaId=${encodeURIComponent(item.id || item._id)}&propertyId=${encodeURIComponent(itemPropId)}&returnTo=${encodeURIComponent(`${basePath}/media`)}`
                  : null;

              return (
                <article
                  key={id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-card transition-all duration-200 hover:border-primary/35 hover:shadow-md"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-soft">
                    {isImg && itemUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={itemUrl}
                        alt={title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : isVid && itemUrl ? (
                      <>
                        <video
                          src={itemUrl}
                          preload="metadata"
                          className="h-full w-full object-cover"
                          muted
                          playsInline
                        />
                        <span className="pointer-events-none absolute bottom-2.5 left-3 inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                          <Film className="h-3 w-3" aria-hidden="true" />
                          Video
                        </span>
                      </>
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-mute">
                        {isVid ? (
                          <Film className="h-10 w-10" />
                        ) : (
                          <Layers className="h-10 w-10" />
                        )}
                      </div>
                    )}

                    <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-primary shadow-sm">
                      {titleCase(itemKind)}
                    </span>
                    {item?.unitName ? (
                      <span className="absolute right-3 top-3 rounded-full bg-slate-900/80 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                        {item.unitName}
                      </span>
                    ) : itemMime ? (
                      <span className="absolute right-3 top-3 rounded-full bg-slate-900/75 px-2.5 py-0.5 font-mono text-[10px] font-medium text-white">
                        {itemMime}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-1 flex-col gap-2 p-4">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink" title={title}>
                        {title}
                      </p>
                      {item?.caption && item.caption !== title && (
                        <p className="mt-0.5 line-clamp-1 text-xs text-mute">
                          {item.caption}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-mute">
                      <span className="inline-flex items-center gap-1 truncate">
                        <Building2 className="h-3 w-3 shrink-0" />
                        {item?.propertyName || "Media Library · Unattached"}
                      </span>
                      <span>·</span>
                      <span>{formatDate(createdAt)}</span>
                      {itemFileSize ? (
                        <>
                          <span>·</span>
                          <span className="font-mono">{formatFileSize(itemFileSize)}</span>
                        </>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-mute">
                      {itemMime ? (
                        <span className="rounded bg-soft px-1.5 py-0.5 font-mono text-[10.5px] text-ink/80">
                          {itemMime}
                        </span>
                      ) : (
                        <span />
                      )}
                      {assetMediaId && (
                        <button
                          type="button"
                          onClick={() => handleCopyMediaId(item)}
                          title={`Copy Media ID: ${assetMediaId}`}
                          className="inline-flex cursor-pointer items-center gap-1 font-mono text-[10.5px] text-mute hover:text-primary"
                        >
                          {copiedId === `id:${assetMediaId}` ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-600" />
                              ID copied
                            </>
                          ) : (
                            <>ID: {assetMediaId.slice(0, 8)}…</>
                          )}
                        </button>
                      )}
                    </div>

                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                      <div className="flex items-center gap-1.5">
                        {itemUrl && (
                          <MediaPreviewModalButton
                            url={itemUrl}
                            title={title}
                            caption={item?.caption || ""}
                            kind={itemKind || "IMAGE"}
                            mimeType={itemMime}
                            fileName={itemFileName}
                            fileSize={itemFileSize}
                            createdAt={createdAt}
                            updatedAt={updatedAt}
                            mediaId={assetMediaId}
                            uploadedById={uploadedById}
                            variant="compact"
                            label="Preview"
                          />
                        )}
                        {itemUrl && (
                          <button
                            type="button"
                            onClick={() => handleCopyUrl(item)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-card px-2.5 py-1 text-xs font-semibold text-ink transition-colors hover:border-primary hover:text-primary"
                          >
                            {copiedId === id ? (
                              <Check className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            {copiedId === id ? "Copied" : "Copy URL"}
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {!isAttached && assetMediaId && properties.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => handleAttachExisting(item)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-primary/30 bg-primary/5 px-2.5 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
                          >
                            <Link2 className="h-3 w-3" />
                            Attach
                          </button>
                        ) : null}
                        {editHref && (
                          <Link
                            href={editHref}
                            className="inline-flex items-center gap-1 rounded-lg border border-line bg-card px-2 py-1 text-xs font-semibold text-ink hover:border-primary hover:text-primary"
                          >
                            <Pencil className="h-3 w-3" />
                          </Link>
                        )}
                        {isAttached && (item?.id || item?._id) && (
                          <DeleteMediaButton
                            mediaId={item.id || item._id}
                            mediaTitle={title}
                            propertyId={itemPropId || null}
                            variant="compact"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-mute">
                  <th className="p-3">Media</th>
                  <th className="p-3">Kind &amp; MIME</th>
                  <th className="p-3">Size</th>
                  <th className="p-3">Property / Status</th>
                  <th className="p-3">Uploaded / Updated</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredMedia.map((item, idx) => {
                  const id = item?.id || item?._id || `row-${idx}`;
                  const assetMediaId = String(item?.mediaId || item?.id || item?._id || "").trim();
                  const itemUrl = getMediaUrl(item);
                  const itemKind = getMediaKind(item);
                  const itemMime = getMediaMime(item);
                  const itemFileName = item?.fileName || item?.media?.fileName || "";
                  const itemFileSize = item?.fileSize ?? item?.media?.fileSize;
                  const createdAt = item?.createdAt || item?.created_at || "";
                  const updatedAt = item?.updatedAt || item?.updated_at || "";
                  const uploadedById = item?.uploadedById || "";
                  const title =
                    itemFileName ||
                    item?.caption ||
                    item?.title ||
                    "Untitled Media";
                  const isImg = isImageMedia(item);
                  const isVid = isVideoMedia(item);
                  const itemPropId = item?.propertyId || item?.property?.id || "";
                  const isAttached = Boolean(itemPropId);

                  return (
                    <tr key={id} className="transition-colors hover:bg-soft/50">
                      <td className="p-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-soft">
                            {isImg && itemUrl ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={itemUrl}
                                alt={title}
                                className="h-full w-full object-cover"
                              />
                            ) : isVid && itemUrl ? (
                              <video
                                src={itemUrl}
                                preload="metadata"
                                muted
                                playsInline
                                className="h-full w-full object-cover"
                              />
                            ) : isVid ? (
                              <Film className="h-4 w-4 text-primary" />
                            ) : (
                              <ImageIcon className="h-4 w-4 text-primary" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="max-w-[220px] truncate font-semibold text-ink" title={title}>
                              {title}
                            </p>
                            {assetMediaId ? (
                              <button
                                type="button"
                                onClick={() => handleCopyMediaId(item)}
                                title={`Copy Media ID: ${assetMediaId}`}
                                className="cursor-pointer font-mono text-[11px] text-mute hover:text-primary"
                              >
                                {copiedId === `id:${assetMediaId}`
                                  ? "Copied ID"
                                  : `ID: ${assetMediaId.slice(0, 8)}…`}
                              </button>
                            ) : item?.caption && item.caption !== title ? (
                              <p className="max-w-[220px] truncate text-xs text-mute">
                                {item.caption}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="flex flex-col items-start gap-1">
                          <span className="inline-flex rounded-full border border-line bg-soft px-2.5 py-0.5 text-[11px] font-semibold text-ink">
                            {titleCase(itemKind)}
                          </span>
                          {itemMime && (
                            <span className="font-mono text-[11px] text-mute">
                              {itemMime}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3 font-mono text-xs text-ink">
                        {formatFileSize(itemFileSize)}
                      </td>
                      <td className="p-3 text-xs text-mute">
                        <p className="text-ink">
                          {item?.propertyName || "Unattached (Media Library)"}
                        </p>
                        {item?.unitName && (
                          <p className="text-[11px] text-mute">{item.unitName}</p>
                        )}
                      </td>
                      <td className="p-3 text-xs text-mute">
                        <p className="font-medium text-ink">
                          {formatDate(createdAt)}
                        </p>
                        {updatedAt && updatedAt !== createdAt && (
                          <p className="text-[11px] text-mute">
                            Upd: {formatDate(updatedAt)}
                          </p>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {itemUrl && (
                            <MediaPreviewModalButton
                              url={itemUrl}
                              title={title}
                              caption={item?.caption || ""}
                              kind={itemKind || "IMAGE"}
                              mimeType={itemMime}
                              fileName={itemFileName}
                              fileSize={itemFileSize}
                              createdAt={createdAt}
                              updatedAt={updatedAt}
                              mediaId={assetMediaId}
                              uploadedById={uploadedById}
                              variant="compact"
                              label="Open"
                            />
                          )}
                          {itemUrl && (
                            <button
                              type="button"
                              onClick={() => handleCopyUrl(item)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-card px-2.5 py-1 text-xs font-semibold text-ink hover:border-primary hover:text-primary"
                            >
                              {copiedId === id ? "Copied" : "Copy URL"}
                            </button>
                          )}
                          {!isAttached && assetMediaId && properties.length > 0 ? (
                            <button
                              type="button"
                              onClick={() => handleAttachExisting(item)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-primary/30 bg-primary/5 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/10"
                            >
                              <Link2 className="h-3 w-3" />
                              Attach
                            </button>
                          ) : null}
                          {isAttached && (item?.id || item?._id) && (
                            <DeleteMediaButton
                              mediaId={item.id || item._id}
                              mediaTitle={title}
                              propertyId={itemPropId || null}
                              variant="compact"
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </DashboardGridItem>

      <MediaLibraryPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        accept="all"
        title="Choose from Uploaded Media"
        onSelect={(item) => {
          if (objectPreviewUrl) URL.revokeObjectURL(objectPreviewUrl);
          setSelectedFile(null);
          setObjectPreviewUrl("");
          setMediaId(String(item?.mediaId || item?.id || "").trim());
          setPreviewUrl(item?.url || "");
          setFileName(item?.fileName || "");
          setFileSize(item?.fileSize != null ? String(item.fileSize) : "");
          setMimeType(item?.mimeType || "");
          setKind(item?.kind || "IMAGE");
          if (item?.caption && !caption) setCaption(item.caption);
          toast.success("Selected from Media Library");
        }}
      />
    </div>
  );
}

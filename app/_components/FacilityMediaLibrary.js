"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  Building2,
  ChevronLeft,
  Copy,
  Check,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Layers,
  Pencil,
  Plus,
  Search,
  UploadCloud,
  X,
} from "lucide-react";
import HeroBand from "@/app/_components/HeroBand";
import DashboardGridItem from "@/app/_components/DashboardGridItems";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import EmptyState from "@/app/_components/EmptyState";
import Modal from "@/app/_components/Modal";
import DeleteMediaButton from "@/app/_components/DeleteMediaButton";
import MediaAttachmentField from "@/app/_components/MediaAttachmentField";
import SpinnerMini from "@/app/_components/SpinnerMini";
import { createMedia, getPropertyUnitsAction } from "@/app/_lib/action";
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
  if (isVideoMedia(item)) return false;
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
  canManage = true,
  lockedPropertyId = null,
  propertyName = null,
  organizationId = "",
  dataErrorMessages = [],
}) {
  const router = useRouter();

  const normalizedLockedPropertyId = String(lockedPropertyId || "").trim();
  const isPropertyScoped = Boolean(normalizedLockedPropertyId);
  const resolvedPropertyName =
    propertyName || properties[0]?.name || properties[0]?.property_name || null;
  const returnToHref = isPropertyScoped
    ? `${basePath}/properties/${encodeURIComponent(normalizedLockedPropertyId)}/media`
    : `${basePath}/media`;

  const [previewItem, setPreviewItem] = useState(null);
  const [kindFilter, setKindFilter] = useState("ALL");
  const [propertyFilter, setPropertyFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedId, setCopiedId] = useState(null);

  // Upload & Attach panel state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [isUploadingBatch, setIsUploadingBatch] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const defaultPropId =
    normalizedLockedPropertyId ||
    String(properties[0]?.id || properties[0]?._id || "");
  const [propertyId, setPropertyId] = useState(defaultPropId);
  const [units, setUnits] = useState([]);
  const [unitId, setUnitId] = useState("");
  const [mediaItems, setMediaItems] = useState([]);
  const [mediaId, setMediaId] = useState("");
  const [caption, setCaption] = useState("");
  const [sortOrder, setSortOrder] = useState(0);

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

  const resetUploadForm = () => {
    setUnitId("");
    setMediaItems([]);
    setMediaId("");
    setCaption("");
    setSortOrder(0);
  };

  const handleCloseUploadModal = () => {
    if (isSubmitting || isUploadingBatch) return;
    resetUploadForm();
    setUploadOpen(false);
  };

  const handleUploadSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || isUploadingBatch) return;

    const targetPropId = String(propertyId || defaultPropId).trim();
    if (!targetPropId) {
      toast.error("Select a property to attach this media to.");
      return;
    }

    const defaultCaption = caption.trim();
    const baseSortOrder = Number(sortOrder) || 0;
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

    const manualIds = String(mediaId || "")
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
      toast.error("Upload files, choose from the Media Selection Modal, or enter a Media ID.");
      return;
    }

    const batchPayload = {
      propertyId: targetPropId,
      ...(unitId.trim() ? { unitId: unitId.trim() } : {}),
      items: combinedItems.map((item, idx) => ({
        mediaId: item.mediaId,
        ...(item.caption ? { caption: item.caption } : {}),
        sortOrder: baseSortOrder + idx,
      })),
    };

    setIsSubmitting(true);
    try {
      const res = await createMedia(batchPayload);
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

  useEffect(() => {
    if (!previewItem) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e) => {
      if (e.key === "Escape") setPreviewItem(null);
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [previewItem]);

  useEffect(() => {
    if (!previewItem) return;
    const currentId = String(
      previewItem?.id || previewItem?._id || previewItem?.mediaId || ""
    );
    if (
      currentId &&
      !initialMedia.some(
        (item) =>
          String(item?.id || item?._id || item?.mediaId || "") === currentId
      )
    ) {
      setPreviewItem(null);
    }
  }, [initialMedia, previewItem]);

  const activePropOrgId = useMemo(() => {
    const match = properties.find(
      (p) => String(p?.id || p?._id || "") === String(propertyId || defaultPropId)
    );
    return String(
      match?.organizationId ||
        match?.organization_id ||
        match?.organization?.id ||
        organizationId ||
        ""
    ).trim();
  }, [properties, propertyId, defaultPropId, organizationId]);

  return (
    <div className="space-y-6 p-2 sm:p-4">
      {dataErrorMessages.length > 0 ? (
        <DataErrorNotice messages={dataErrorMessages} />
      ) : null}

      {isPropertyScoped ? (
        <Link
          href={`${basePath}/properties/${encodeURIComponent(normalizedLockedPropertyId)}`}
          className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-mute transition-colors hover:text-primary"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to {resolvedPropertyName || "property"}
        </Link>
      ) : null}

      <HeroBand
        tagline={`${roleLabel} · ${today}`}
        title={
          isPropertyScoped
            ? resolvedPropertyName
              ? `${resolvedPropertyName} — Media`
              : "Property Media"
            : "Media Library"
        }
        description={
          isPropertyScoped
            ? canManage
              ? `Upload, organize, and preview photos, walkthrough videos, and floor plans for ${resolvedPropertyName || "this property"}.`
              : `Browse and preview photos, walkthrough videos, and floor plans for ${resolvedPropertyName || "this property"}.`
            : canManage
              ? "Upload, organize, and attach property or unit photos, walkthrough videos, and floor plans across your forms."
              : "Browse and preview property or unit photos, walkthrough videos, and floor plans across your portfolio."
        }
        stats={[
          { label: "Total Media", value: initialMedia.length, hint: "All uploaded assets" },
          { label: "Images", value: imageCount, hint: "Photos & gallery" },
          { label: "Videos", value: videoCount, hint: "Walkthroughs" },
          isPropertyScoped
            ? { label: "Plans & Docs", value: otherCount, hint: "Floor plans & docs" }
            : { label: "Properties", value: properties.length, hint: "Linked properties" },
        ]}
        actions={
          canManage ? (
            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-white/95 px-4 py-2.5 text-[13px] font-semibold text-side transition-colors hover:bg-white"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Upload media
            </button>
          ) : null
        }
      />

      {/* Upload & Attach Media Modal */}
      {canManage && (
        <Modal.Window
          open={uploadOpen}
          onClose={handleCloseUploadModal}
          hideCloseButton
          closeOnOverlayClick={!isSubmitting && !isUploadingBatch}
          closeOnEscape={!isSubmitting && !isUploadingBatch}
          className="max-w-2xl"
          ariaLabel="Upload or attach property media"
        >
          <form
            onSubmit={handleUploadSubmit}
            className="flex max-h-[88vh] flex-col bg-card text-left text-ink"
          >
            <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-base font-semibold text-ink sm:text-lg">
                  Upload or attach property media
                </h2>
                <p className="mt-0.5 text-xs text-mute">
                  Upload a local file or select from already uploaded media, then attach it to a property and optional unit.
                </p>
              </div>
              <button
                type="button"
                disabled={isSubmitting || isUploadingBatch}
                onClick={handleCloseUploadModal}
                aria-label="Close upload modal"
                className="cursor-pointer rounded-lg p-1.5 text-mute transition-colors hover:bg-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="space-y-1.5 text-sm font-medium text-ink">
                  Property *
                  <select
                    value={isPropertyScoped ? normalizedLockedPropertyId : propertyId}
                    onChange={(e) => setPropertyId(e.target.value)}
                    disabled={isPropertyScoped}
                    required
                    className="w-full rounded-lg border border-line bg-card px-3.5 py-2.5 text-sm text-ink outline-none focus:border-primary disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    <option value="" disabled>
                      Select a property…
                    </option>
                    {isPropertyScoped &&
                    !properties.some(
                      (prop) =>
                        String(prop?.id || prop?._id || "") ===
                        normalizedLockedPropertyId
                    ) ? (
                      <option value={normalizedLockedPropertyId}>
                        {resolvedPropertyName || "Selected Property"}
                      </option>
                    ) : null}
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

              <MediaAttachmentField
                items={mediaItems}
                onChange={setMediaItems}
                onUploadingChange={setIsUploadingBatch}
                disabled={isSubmitting}
                organizationId={activePropOrgId}
                heading="Upload or Select Multiple Media Assets"
                description="Drag & drop images, floor plans, or documents, or open the Media Selection Modal."
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="space-y-1.5 text-sm font-medium text-ink">
                  Additional Media IDs <span className="font-normal text-mute">(Optional)</span>
                  <input
                    type="text"
                    value={mediaId}
                    onChange={(e) => setMediaId(e.target.value)}
                    placeholder="Optional comma-separated Media IDs"
                    className="w-full rounded-lg border border-line bg-card px-3.5 py-2.5 font-mono text-sm text-ink outline-none focus:border-primary"
                  />
                </label>

                <label className="space-y-1.5 text-sm font-medium text-ink">
                  Starting Sort Order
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
                  Default Caption <span className="font-normal text-mute">(Optional)</span>
                  <input
                    type="text"
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Applied to queued items without their own caption"
                    className="w-full rounded-lg border border-line bg-card px-3.5 py-2.5 text-sm text-ink outline-none focus:border-primary"
                  />
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-line bg-soft/30 px-5 py-4 sm:px-6">
              <button
                type="button"
                disabled={isSubmitting || isUploadingBatch}
                onClick={handleCloseUploadModal}
                className="cursor-pointer rounded-lg border border-line bg-card px-4 py-2 text-sm font-semibold text-ink hover:bg-soft disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  isSubmitting ||
                  isUploadingBatch ||
                  (mediaItems.length === 0 && !mediaId.trim())
                }
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60"
              >
                {isSubmitting ? <SpinnerMini /> : <UploadCloud className="h-4 w-4" />}
                <span>
                  {isSubmitting
                    ? "Saving…"
                    : mediaItems.length > 1
                      ? `Save ${mediaItems.length} Media Items`
                      : "Save Media"}
                </span>
              </button>
            </div>
          </form>
        </Modal.Window>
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
            {!isPropertyScoped && properties.length > 1 && (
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
                ? canManage
                  ? "Upload property images, walkthrough videos, or floor plans to build your reusable media library."
                  : "No property images, walkthrough videos, or floor plans have been uploaded yet."
                : "Try clearing your search or switching the media filter."
            }
            cta={canManage && initialMedia.length === 0 ? "Upload media" : undefined}
            onAction={
              canManage && initialMedia.length === 0
                ? () => setUploadOpen(true)
                : undefined
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {filteredMedia.map((item, idx) => {
              const id = item?.id || item?._id || `media-${idx}`;
              const itemUrl = getMediaUrl(item);
              const itemFileName = item?.fileName || item?.media?.fileName || "";
              const title =
                itemFileName ||
                item?.caption ||
                item?.title ||
                "Untitled Media";
              const isImg = isImageMedia(item);
              const isVid = isVideoMedia(item);

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPreviewItem(item)}
                  aria-label={`Preview ${title}`}
                  className="group relative aspect-square w-full cursor-pointer overflow-hidden rounded-xl border border-line bg-soft transition-colors hover:border-primary/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  {isImg && itemUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={itemUrl}
                      alt={title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : isVid && itemUrl ? (
                    <>
                      <video
                        src={itemUrl}
                        muted
                        playsInline
                        preload="metadata"
                        className="h-full w-full object-cover"
                      />
                      <span className="pointer-events-none absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-xs">
                        <Film className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </>
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-mute">
                      {isVid ? (
                        <Film className="h-8 w-8" aria-hidden="true" />
                      ) : (
                        <Layers className="h-8 w-8" aria-hidden="true" />
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </DashboardGridItem>

      {/* Media Preview Modal */}
      {previewItem &&
        (() => {
          const item = previewItem;
          const id = item?.id || item?._id || "";
          const assetMediaId = String(
            item?.mediaId || item?.id || item?._id || ""
          ).trim();
          const itemUrl = getMediaUrl(item);
          const itemKind = getMediaKind(item) || "IMAGE";
          const itemMime = getMediaMime(item);
          const itemFileName = item?.fileName || item?.media?.fileName || "";
          const itemFileSize = item?.fileSize ?? item?.media?.fileSize ?? null;
          const createdAt = item?.createdAt || item?.created_at || "";
          const updatedAt = item?.updatedAt || item?.updated_at || "";
          const uploadedById = item?.uploadedById || "";
          const captionText = item?.caption || "";
          const title =
            itemFileName || captionText || item?.title || "Untitled Media";
          const isImg = isImageMedia(item);
          const isVid = isVideoMedia(item);
          const itemPropId =
            item?.propertyId ||
            item?.property?.id ||
            normalizedLockedPropertyId ||
            "";
          const isAttached = Boolean(itemPropId);
          const editHref =
            isAttached && (item?.id || item?._id)
              ? `/admin/add-new-media?mediaId=${encodeURIComponent(
                  item.id || item._id
                )}&propertyId=${encodeURIComponent(
                  itemPropId
                )}&returnTo=${encodeURIComponent(returnToHref)}`
              : null;
          const formattedSize = formatFileSize(itemFileSize);
          const formattedCreated = formatMediaDate(createdAt, { withTime: true });
          const formattedUpdated = formatMediaDate(updatedAt, { withTime: true });
          const copyKey = id || itemUrl;

          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
              role="dialog"
              aria-modal="true"
              aria-label={title}
              onClick={() => setPreviewItem(null)}
            >
              <div
                className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-line bg-card text-left text-ink shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Header */}
                <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-3.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      {isVid ? (
                        <Film className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <ImageIcon className="h-4 w-4" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-ink">
                        {title}
                      </h3>
                      {captionText && captionText !== title ? (
                        <p className="truncate text-xs text-mute">
                          {captionText}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {itemUrl && (
                      <a
                        href={itemUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-card px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-primary hover:text-primary"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="hidden sm:inline">Open in new tab</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setPreviewItem(null)}
                      aria-label="Close preview"
                      className="cursor-pointer rounded-lg p-1.5 text-mute transition-colors hover:bg-soft hover:text-ink"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Body */}
                <div className="flex flex-1 items-center justify-center overflow-auto bg-black/90 p-4">
                  {isVid && itemUrl ? (
                    <video
                      src={itemUrl}
                      controls
                      playsInline
                      className="max-h-[68vh] w-full rounded-lg"
                    />
                  ) : isImg && itemUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={itemUrl}
                      alt={title}
                      className="max-h-[68vh] w-auto max-w-full rounded-lg object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-3 py-10 text-center text-white">
                      <p className="text-sm font-medium">
                        Preview is not available for this file type.
                      </p>
                      {itemUrl && (
                        <a
                          href={itemUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-side hover:bg-white/90"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          Open file in new tab
                        </a>
                      )}
                    </div>
                  )}
                </div>

                {/* Metadata & Actions Footer */}
                <div className="space-y-3 border-t border-line bg-soft/40 px-5 py-3.5 text-xs text-mute">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                    <span>
                      <strong className="font-semibold text-ink">Kind:</strong>{" "}
                      {titleCase(itemKind)}
                    </span>
                    {itemMime ? (
                      <span className="font-mono">
                        <strong className="font-sans font-semibold text-ink">
                          MIME:
                        </strong>{" "}
                        {itemMime}
                      </span>
                    ) : null}
                    {formattedSize !== "—" ? (
                      <span className="font-mono">
                        <strong className="font-sans font-semibold text-ink">
                          Size:
                        </strong>{" "}
                        {formattedSize}
                      </span>
                    ) : null}
                    <span className="inline-flex items-center gap-1">
                      <Building2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      <strong className="font-semibold text-ink">Property:</strong>{" "}
                      {item?.propertyName ||
                        item?.property?.name ||
                        resolvedPropertyName ||
                        "Media Library · Unattached"}
                      {item?.unitName || item?.unit?.name || item?.unit?.unitNumber
                        ? ` · ${item?.unitName || item?.unit?.name || item?.unit?.unitNumber}`
                        : ""}
                    </span>
                    {formattedCreated !== "—" ? (
                      <span>
                        <strong className="font-semibold text-ink">Uploaded:</strong>{" "}
                        {formattedCreated}
                      </span>
                    ) : null}
                    {formattedUpdated !== "—" &&
                    formattedUpdated !== formattedCreated ? (
                      <span>
                        <strong className="font-semibold text-ink">Updated:</strong>{" "}
                        {formattedUpdated}
                      </span>
                    ) : null}
                    {uploadedById ? (
                      <span className="font-mono" title={uploadedById}>
                        <strong className="font-sans font-semibold text-ink">
                          Uploader:
                        </strong>{" "}
                        {String(uploadedById).slice(0, 8)}…
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {itemUrl && (
                        <button
                          type="button"
                          onClick={() => handleCopyUrl(item)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-card px-2.5 py-1 text-xs font-semibold text-ink transition-colors hover:border-primary hover:text-primary"
                        >
                          {copiedId === copyKey ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {copiedId === copyKey ? "Copied URL" : "Copy URL"}
                          </span>
                        </button>
                      )}
                      {assetMediaId && (
                        <button
                          type="button"
                          onClick={() => handleCopyMediaId(item)}
                          title={`Copy Media ID: ${assetMediaId}`}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-card px-2.5 py-1 font-mono text-[11px] font-medium text-ink transition-colors hover:border-primary hover:text-primary"
                        >
                          {copiedId === `id:${assetMediaId}` ? (
                            <Check className="h-3 w-3 text-emerald-600" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>
                            {copiedId === `id:${assetMediaId}`
                              ? "Copied ID"
                              : `ID: ${assetMediaId.slice(0, 8)}…`}
                          </span>
                        </button>
                      )}
                    </div>

                    {canManage && (
                      <div className="flex items-center gap-2">
                        {editHref && (
                          <Link
                            href={editHref}
                            className="inline-flex items-center gap-1 rounded-lg border border-line bg-card px-2.5 py-1 text-xs font-semibold text-ink transition-colors hover:border-primary hover:text-primary"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            <span>Edit</span>
                          </Link>
                        )}
                        {(isAttached ? item?.id || item?._id : assetMediaId) && (
                          <DeleteMediaButton
                            mediaId={
                              isAttached ? item.id || item._id : assetMediaId
                            }
                            mediaTitle={title}
                            propertyId={isAttached ? itemPropId || null : null}
                            scope={isAttached ? "property" : "library"}
                            variant="compact"
                          />
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
}

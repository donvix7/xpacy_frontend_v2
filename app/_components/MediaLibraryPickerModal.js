"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  Film,
  Image as ImageIcon,
  Layers,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { getUploadedMediaAction } from "@/app/_lib/action";
import {
  formatMediaDate,
  formatMediaFileSize,
  resolveMediaUrl,
} from "@/app/_lib/media-url";

function isImageMedia(item) {
  const mime = String(item?.mimeType || item?.media?.mimeType || "").toLowerCase();
  const kind = String(item?.kind || item?.media?.kind || item?.type || "").toUpperCase();
  const url = String(item?.url || item?.media?.url || "");
  return (
    mime.startsWith("image/") ||
    kind === "IMAGE" ||
    /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(url)
  );
}

function isVideoMedia(item) {
  const mime = String(item?.mimeType || item?.media?.mimeType || "").toLowerCase();
  const kind = String(item?.kind || item?.media?.kind || item?.type || "").toUpperCase();
  const url = String(item?.url || item?.media?.url || "");
  return (
    mime.startsWith("video/") ||
    kind === "VIDEO" ||
    /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url)
  );
}

function normalizePickedItem(item) {
  const url = resolveMediaUrl(item?.url || item?.media?.url || "");
  const mediaId = String(
    item?.mediaId || item?.media?.id || item?.media?._id || item?.id || item?._id || ""
  ).trim();
  return {
    ...item,
    mediaId,
    url,
    fileName: item?.fileName || item?.media?.fileName || "",
    fileSize: item?.fileSize ?? item?.media?.fileSize ?? null,
    mimeType: item?.mimeType || item?.media?.mimeType || "",
    kind: item?.kind || item?.media?.kind || item?.type || "IMAGE",
  };
}

export default function MediaLibraryPickerModal({
  open = false,
  onClose,
  onSelect,
  accept = "all", // "all" | "image" | "video"
  title = "Select from Media Library",
  propertyId = "",
  unitId = "",
}) {
  const [media, setMedia] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState(
    accept === "image" ? "IMAGE" : accept === "video" ? "VIDEO" : "ALL"
  );
  const [selectedId, setSelectedId] = useState(null);

  const loadMedia = async () => {
    setIsLoading(true);
    setError("");
    try {
      const res = await getUploadedMediaAction(
        propertyId ? { propertyId, unitId } : undefined
      );
      if (res?.success) {
        setMedia(Array.isArray(res.media) ? res.media : []);
      } else {
        setError(res?.message || "Could not load media library.");
      }
    } catch (err) {
      setError(err?.message || "Could not load media library.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      setFilter(
        accept === "image" ? "IMAGE" : accept === "video" ? "VIDEO" : "ALL"
      );
      setSelectedId(null);
      void loadMedia();
    }
  }, [open, accept, propertyId, unitId]);

  const filteredMedia = useMemo(() => {
    const q = search.trim().toLowerCase();
    return media.filter((item) => {
      const hasUrlOrMediaId = Boolean(
        item?.url || item?.media?.url || item?.mediaId || item?.media?.id || item?.id || item?._id
      );
      if (!hasUrlOrMediaId) return false;
      if (accept === "image" && !isImageMedia(item)) return false;
      if (accept === "video" && !isVideoMedia(item)) return false;
      if (filter === "IMAGE" && !isImageMedia(item)) return false;
      if (filter === "VIDEO" && !isVideoMedia(item)) return false;
      if (q) {
        const hay = [
          item?.id,
          item?.mediaId,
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
  }, [media, accept, filter, search]);

  const selectedItem = useMemo(
    () =>
      filteredMedia.find(
        (m, idx) => String(m?.id || m?._id || `m-${idx}`) === String(selectedId)
      ) || null,
    [filteredMedia, selectedId]
  );

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-ink">{title}</h2>
            <p className="mt-0.5 text-xs text-mute">
              Pick an image or video previously uploaded to your Media Library.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadMedia}
              disabled={isLoading}
              title="Refresh media library"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-soft/60 px-2.5 py-1.5 text-xs font-medium text-ink hover:border-primary hover:text-primary disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close media picker"
              className="cursor-pointer rounded-lg p-1.5 text-mute hover:bg-soft hover:text-ink"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Search & filter bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-soft/30 px-5 py-3">
          {accept === "all" ? (
            <div className="flex items-center gap-1.5">
              {[
                { id: "ALL", label: "All" },
                { id: "IMAGE", label: "Images" },
                { id: "VIDEO", label: "Videos" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    filter === tab.id
                      ? "bg-primary text-white"
                      : "border border-line bg-card text-mute hover:text-ink"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          ) : (
            <span className="text-xs font-semibold uppercase tracking-wider text-mute">
              Showing {accept === "image" ? "Images" : "Videos"}
            </span>
          )}

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-mute" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by file name, caption, property…"
              className="w-full rounded-lg border border-line bg-card py-1.5 pl-8 pr-3 text-xs text-ink outline-none focus:border-primary"
            />
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {isLoading ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="aspect-[16/11] animate-pulse rounded-xl bg-soft"
                />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-center text-sm text-red-700">
              {error}
            </div>
          ) : filteredMedia.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-soft text-mute">
                <ImageIcon className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-semibold text-ink">
                No uploaded media found
              </p>
              <p className="mt-1 max-w-sm text-xs text-mute">
                Upload images or videos in the Facility Manager Media Library, or choose a file from your device instead.
              </p>
              <Link
                href="/dashboard/facility-manager/media"
                onClick={onClose}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary/90"
              >
                Go to Media Library
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
              {filteredMedia.map((item, idx) => {
                const key = String(item?.id || item?._id || item?.mediaId || `m-${idx}`);
                const isSelected = String(selectedId) === key;
                const isImg = isImageMedia(item);
                const isVid = isVideoMedia(item);
                const itemUrl = resolveMediaUrl(item?.url || item?.media?.url || "");
                const itemMime = item?.mimeType || item?.media?.mimeType || "";
                const itemSize = formatMediaFileSize(item?.fileSize ?? item?.media?.fileSize);
                const itemDate = formatMediaDate(item?.createdAt || item?.created_at);
                const label =
                  item?.fileName || item?.media?.fileName || item?.caption || item?.title || "Media";

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedId(key)}
                    onDoubleClick={() => {
                      onSelect?.(normalizePickedItem(item));
                      onClose?.();
                    }}
                    className={`group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border text-left transition-all ${
                      isSelected
                        ? "border-primary ring-2 ring-primary/30"
                        : "border-line hover:border-primary/50"
                    }`}
                  >
                    <div className="relative aspect-[16/11] w-full overflow-hidden bg-soft">
                      {isImg && itemUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={itemUrl}
                          alt={label}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : isVid && itemUrl ? (
                        <video
                          src={itemUrl}
                          preload="metadata"
                          muted
                          playsInline
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-mute">
                          <Layers className="h-6 w-6" />
                        </div>
                      )}

                      {isVid && (
                        <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white">
                          <Film className="h-3 w-3" />
                          Video
                        </span>
                      )}

                      {isSelected && (
                        <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-white shadow">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </div>

                    <div className="p-2.5">
                      <p className="truncate text-xs font-semibold text-ink" title={label}>
                        {label}
                      </p>
                      <p className="mt-0.5 truncate text-[10.5px] text-mute">
                        {item?.propertyName || "Media Library"}
                        {itemSize !== "—" ? ` · ${itemSize}` : ""}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[10px] text-mute/80">
                        {itemMime || (itemDate !== "—" ? itemDate : "")}
                        {itemMime && itemDate !== "—" ? ` · ${itemDate}` : ""}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-line bg-soft/30 px-5 py-3.5">
          <p className="truncate text-xs text-mute">
            {selectedItem
              ? `Selected: ${selectedItem.fileName || selectedItem.caption || selectedItem.url}`
              : "Click a media item to select it"}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg border border-line bg-card px-4 py-2 text-xs font-semibold text-ink hover:bg-soft"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!selectedItem}
              onClick={() => {
                if (selectedItem) {
                  onSelect?.(normalizePickedItem(selectedItem));
                  onClose?.();
                }
              }}
              className="cursor-pointer rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Use selected media
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

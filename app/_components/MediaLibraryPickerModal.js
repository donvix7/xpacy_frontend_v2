"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  Check,
  Film,
  Image as ImageIcon,
  Layers,
  RefreshCw,
  Search,
  UploadCloud,
  X,
} from "lucide-react";
import { getUploadedMediaAction, uploadMediaFile } from "@/app/_lib/action";
import { compressMediaFile } from "@/app/_lib/media-compression";
import {
  formatMediaDate,
  formatMediaFileSize,
  isVideoLinkAsset,
  resolveMediaUrl,
} from "@/app/_lib/media-url";
import SmartVideoPreview from "@/app/_components/SmartVideoPreview";
import SpinnerMini from "@/app/_components/SpinnerMini";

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
    /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url) ||
    isVideoLinkAsset(item)
  );
}

function getItemAssetId(item) {
  return String(
    item?.mediaId || item?.media?.id || item?.media?._id || item?.id || item?._id || ""
  ).trim();
}

function getItemKey(item, idx = 0) {
  return String(item?.id || item?._id || item?.mediaId || `m-${idx}`);
}

function normalizePickedItem(item) {
  const url = resolveMediaUrl(item?.url || item?.media?.url || "");
  const mediaId = getItemAssetId(item);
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
  onSelectMany,
  multiple = false,
  initialSelectedIds = [],
  allowUpload = true,
  organizationId = "",
  accept = "all", // "all" | "image" | "video"
  title = "Select from Media Library",
  propertyId = "",
  unitId = "",
}) {
  const fileInputRef = useRef(null);
  const [media, setMedia] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState(
    accept === "image" ? "IMAGE" : accept === "video" ? "VIDEO" : "ALL"
  );
  const [selectedId, setSelectedId] = useState(null);
  const [selectedKeys, setSelectedKeys] = useState([]);

  const loadMedia = async (preselectIds = initialSelectedIds) => {
    setIsLoading(true);
    setError("");
    try {
      const res = await getUploadedMediaAction(
        propertyId ? { propertyId, unitId } : undefined
      );
      if (res?.success) {
        const list = Array.isArray(res.media) ? res.media : [];
        setMedia(list);
        if (multiple && Array.isArray(preselectIds) && preselectIds.length > 0) {
          const wanted = new Set(preselectIds.map((id) => String(id).trim()).filter(Boolean));
          const matchingKeys = list
            .map((item, idx) => ({
              key: getItemKey(item, idx),
              assetId: getItemAssetId(item),
              recordId: String(item?.id || item?._id || "").trim(),
            }))
            .filter((entry) => wanted.has(entry.assetId) || wanted.has(entry.recordId))
            .map((entry) => entry.key);
          setSelectedKeys(matchingKeys);
        }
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
      setSelectedKeys([]);
      void loadMedia(initialSelectedIds);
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
        (m, idx) => getItemKey(m, idx) === String(selectedId)
      ) || null,
    [filteredMedia, selectedId]
  );

  const selectedKeySet = useMemo(
    () => new Set(selectedKeys.map(String)),
    [selectedKeys]
  );

  const selectedItemsList = useMemo(
    () =>
      media.filter((m, idx) => selectedKeySet.has(getItemKey(m, idx))),
    [media, selectedKeySet]
  );

  const handleToggleKey = (key) => {
    if (!multiple) {
      setSelectedId(key);
      return;
    }
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleModalUpload = async (fileList) => {
    const rawList = Array.from(fileList || []);
    const hasVideoFiles = rawList.some((file) =>
      String(file?.type || "").toLowerCase().startsWith("video/")
    );
    const files = rawList.filter((file) => {
      const mime = String(file?.type || "").toLowerCase();
      return mime.startsWith("image/");
    });

    if (files.length === 0) {
      toast.error(
        hasVideoFiles
          ? "Video file uploads are disabled. Please add videos using a URL link instead."
          : "Please select image files."
      );
      return;
    }
    if (hasVideoFiles) {
      toast.error("Skipped video files. Please add videos using a URL link instead.");
    }

    setIsUploading(true);
    setUploadProgress(5);
    const uploadedRecords = [];

    try {
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        setUploadStatus(`Processing ${i + 1}/${files.length}…`);
        setUploadProgress(Math.round(((i + 0.15) / files.length) * 100));
        try {
          const { file: readyFile } = await compressMediaFile(file);
          setUploadStatus(`Uploading ${i + 1}/${files.length}…`);
          const uploadStartPct = Math.round(((i + 0.45) / files.length) * 100);
          const uploadCapPct = Math.round(((i + 0.88) / files.length) * 100);
          setUploadProgress(uploadStartPct);

          const progressTimer = window.setInterval(() => {
            setUploadProgress((prev) =>
              prev < uploadCapPct ? Math.min(uploadCapPct, prev + 4) : prev
            );
          }, 250);

          const fd = new FormData();
          fd.append("kind", "IMAGE");
          if (organizationId) fd.append("organizationId", String(organizationId).trim());
          fd.append("file", readyFile);

          let res;
          try {
            res = await uploadMediaFile(fd);
          } finally {
            window.clearInterval(progressTimer);
          }

          setUploadProgress(Math.round(((i + 1) / files.length) * 100));
          if (res?.success && res?.mediaId) {
            uploadedRecords.push({
              id: res.mediaId,
              mediaId: res.mediaId,
              url: res.url,
              fileName: res.fileName,
              fileSize: res.fileSize,
              mimeType: res.mimeType,
              kind: res.kind,
              createdAt: res.createdAt || new Date().toISOString(),
            });
          } else {
            toast.error(res?.message || `Failed to upload ${file.name}`);
          }
        } catch (err) {
          toast.error(err?.message || `Failed to upload ${file.name}`);
        }
      }

      if (uploadedRecords.length > 0) {
        setMedia((prev) => {
          const existingIds = new Set(prev.map((m) => getItemAssetId(m)));
          const fresh = uploadedRecords.filter((u) => !existingIds.has(u.mediaId));
          return [...fresh, ...prev];
        });

        if (multiple) {
          setSelectedKeys((prev) => {
            const next = new Set(prev);
            for (const rec of uploadedRecords) next.add(rec.mediaId);
            return Array.from(next);
          });
        } else {
          setSelectedId(uploadedRecords[0].mediaId);
        }

        toast.success(
          uploadedRecords.length === 1
            ? "Uploaded and selected!"
            : `${uploadedRecords.length} files uploaded and selected!`
        );
      }
    } finally {
      setIsUploading(false);
      setUploadStatus("");
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleConfirmSelection = () => {
    if (multiple) {
      if (selectedItemsList.length === 0) return;
      const normalized = selectedItemsList.map(normalizePickedItem);
      if (onSelectMany) {
        onSelectMany(normalized);
      } else {
        onSelect?.(normalized);
      }
      onClose?.();
      return;
    }

    if (selectedItem) {
      onSelect?.(normalizePickedItem(selectedItem));
      onClose?.();
    }
  };

  if (!open) return null;

  const canConfirm = multiple
    ? selectedItemsList.length > 0
    : Boolean(selectedItem);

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
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-ink">{title}</h2>
            <p className="mt-0.5 text-xs text-mute">
              {multiple
                ? "Select one or more existing assets or upload new files directly."
                : "Pick an image or video previously uploaded to your Media Library."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {allowUpload && accept !== "video" && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple={multiple}
                  accept="image/*"
                  disabled={isUploading}
                  onChange={(e) => void handleModalUpload(e.target.files)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-primary/90 disabled:opacity-60"
                >
                  {isUploading ? (
                    <UploadCloud className="h-3.5 w-3.5 opacity-80" />
                  ) : (
                    <UploadCloud className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {isUploading
                      ? `${uploadProgress}%`
                      : multiple
                        ? "Upload files"
                        : "Upload file"}
                  </span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => void loadMedia(initialSelectedIds)}
              disabled={isLoading || isUploading}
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

        {isUploading && (
          <div className="border-b border-line bg-soft/40 px-5 py-2.5">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-ink">
                {uploadStatus || "Uploading…"}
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
              aria-label={uploadStatus || "Uploading"}
              className="h-1.5 w-full overflow-hidden rounded-full bg-line"
            >
              <div
                className="h-full rounded-full bg-primary transition-all duration-300 ease-out"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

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
                Upload images or videos directly using the button above, or visit the Media Library.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {allowUpload && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary/90"
                  >
                    <UploadCloud className="h-3.5 w-3.5" />
                    {multiple ? "Upload files" : "Upload file"}
                  </button>
                )}
                <Link
                  href="/dashboard/facility-manager/media"
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-card px-4 py-2 text-xs font-semibold text-ink hover:border-primary hover:text-primary"
                >
                  Go to Media Library
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
              {filteredMedia.map((item, idx) => {
                const key = getItemKey(item, idx);
                const isSelected = multiple
                  ? selectedKeySet.has(key)
                  : String(selectedId) === key;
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
                    onClick={() => handleToggleKey(key)}
                    onDoubleClick={() => {
                      if (!multiple) {
                        onSelect?.(normalizePickedItem(item));
                        onClose?.();
                      }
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
                        <SmartVideoPreview
                          url={itemUrl}
                          caption={item?.caption || ""}
                          fileName={item?.fileName || item?.media?.fileName || ""}
                          fileSize={item?.fileSize ?? item?.media?.fileSize ?? null}
                          title={label}
                          compact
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
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-soft/30 px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2">
            <p className="truncate text-xs text-mute">
              {multiple
                ? selectedItemsList.length > 0
                  ? `${selectedItemsList.length} media item${selectedItemsList.length === 1 ? "" : "s"} selected`
                  : "Click media items to select multiple"
                : selectedItem
                  ? `Selected: ${selectedItem.fileName || selectedItem.caption || selectedItem.url}`
                  : "Click a media item to select it"}
            </p>
            {multiple && selectedItemsList.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedKeys([])}
                className="cursor-pointer text-xs font-semibold text-primary hover:underline"
              >
                Clear
              </button>
            )}
          </div>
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
              disabled={!canConfirm}
              onClick={handleConfirmSelection}
              className="cursor-pointer rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {multiple
                ? `Use selected media (${selectedItemsList.length})`
                : "Use selected media"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

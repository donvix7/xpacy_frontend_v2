"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Film, Image as ImageIcon, Layers, UploadCloud, X } from "lucide-react";
import MediaLibraryPickerModal from "@/app/_components/MediaLibraryPickerModal";
import SpinnerMini from "@/app/_components/SpinnerMini";
import { uploadMediaFile, createVideoLinkMedia } from "@/app/_lib/action";
import {
  compressMediaFile,
  formatCompressionSize,
} from "@/app/_lib/media-compression";
import { formatMediaFileSize, resolveMediaUrl } from "@/app/_lib/media-url";

function isVideoItem(item) {
  const mime = String(item?.mimeType || "").toLowerCase();
  const kind = String(item?.kind || "").toUpperCase();
  const url = String(item?.url || "");
  return (
    mime.startsWith("video/") ||
    kind === "VIDEO" ||
    /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url)
  );
}

function isImageItem(item) {
  if (isVideoItem(item)) return false;
  const mime = String(item?.mimeType || "").toLowerCase();
  const kind = String(item?.kind || "").toUpperCase();
  const url = String(item?.url || "");
  return (
    mime.startsWith("image/") ||
    kind === "IMAGE" ||
    /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(url)
  );
}

export default function MediaAttachmentField({
  items = [],
  onChange,
  onUploadingChange,
  disabled = false,
  organizationId = "",
  allowVideoLink = false,
  heading = "Media (Optional)",
  description = "Upload photos or walkthrough videos, or choose existing assets from your Media Library.",
}) {
  const fileInputRef = useRef(null);
  const itemsRef = useRef(Array.isArray(items) ? items : []);
  useEffect(() => {
    itemsRef.current = Array.isArray(items) ? items : [];
  }, [items]);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStage, setUploadStage] = useState("");
  const [uploadIndex, setUploadIndex] = useState(0);
  const [uploadTotal, setUploadTotal] = useState(0);
  const [compressionProgress, setCompressionProgress] = useState(null);
  const [videoUrl, setVideoUrl] = useState("");

  const addVideoLink = async () => {
    if (disabled || isUploading || !videoUrl.trim()) return;
    setUploadingState(true);
    try {
      const result = await createVideoLinkMedia(videoUrl, organizationId);
      if (!result?.success || !result.mediaId) {
        toast.error(result?.message || "Could not save video link.");
        return;
      }
      const next = [...itemsRef.current, {
        mediaId: result.mediaId, url: result.url, kind: "VIDEO",
        fileName: "Video link", caption: "",
      }];
      itemsRef.current = next;
      onChange?.(next);
      setVideoUrl("");
      toast.success("Video link added.");
    } finally {
      setUploadingState(false);
    }
  };

  const setUploadingState = (val) => {
    setIsUploading(val);
    onUploadingChange?.(val);
  };

  const handleFilesSelected = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length || disabled || isUploading) return;

    const validFiles = files.filter((file) => {
      const mime = String(file?.type || "").toLowerCase();
      return mime.startsWith("image/") || mime.startsWith("video/");
    });

    if (validFiles.length === 0) {
      toast.error("Please select image or video files.");
      return;
    }
    if (validFiles.length < files.length) {
      toast.error("Skipped unsupported files. Only images and videos are supported.");
    }

    setUploadingState(true);
    setUploadTotal(validFiles.length);

    let nextList = [...itemsRef.current];
    let addedCount = 0;

    try {
      for (let i = 0; i < validFiles.length; i += 1) {
        const file = validFiles[i];
        const mime = String(file.type || "").toLowerCase();
        const isVid = mime.startsWith("video/");

        setUploadIndex(i + 1);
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

          setUploadStage("uploading");
          setCompressionProgress(null);

          const fd = new FormData();
          fd.append("kind", isVid ? "VIDEO" : "IMAGE");
          if (organizationId) {
            fd.append("organizationId", String(organizationId).trim());
          }
          fd.append("file", readyFile);

          const res = await uploadMediaFile(fd);
          if (res?.success && res?.mediaId) {
            const cleanId = String(res.mediaId).trim();
            if (!nextList.some((existing) => existing.mediaId === cleanId)) {
              nextList = [
                ...nextList,
                {
                  mediaId: cleanId,
                  url: resolveMediaUrl(res.url || ""),
                  fileName: res.fileName || readyFile.name || "",
                  fileSize: res.fileSize ?? readyFile.size ?? null,
                  mimeType: res.mimeType || readyFile.type || "",
                  kind: res.kind || (isVid ? "VIDEO" : "IMAGE"),
                  caption: "",
                },
              ];
              itemsRef.current = nextList;
              onChange?.(nextList);
              addedCount += 1;
            }
            if (validFiles.length === 1) {
              toast.success(
                compressed
                  ? `Uploaded (compressed ${formatCompressionSize(originalSize)} → ${formatCompressionSize(compressedSize)})`
                  : "Media uploaded and queued!"
              );
            }
          } else {
            toast.error(
              res?.message || `Failed to upload ${file.name || "file"}.`
            );
          }
        } catch (err) {
          toast.error(err?.message || `Failed to upload ${file.name || "file"}.`);
        }
      }

      if (validFiles.length > 1 && addedCount > 0) {
        toast.success(`${addedCount} media file${addedCount === 1 ? "" : "s"} uploaded and queued!`);
      }
    } finally {
      setUploadingState(false);
      setUploadStage("");
      setUploadIndex(0);
      setUploadTotal(0);
      setCompressionProgress(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handlePickerSelectMany = (pickedItems) => {
    const pickedList = Array.isArray(pickedItems) ? pickedItems : [pickedItems];
    if (pickedList.length === 0) return;

    let nextList = [...itemsRef.current];
    let addedCount = 0;

    for (const picked of pickedList) {
      const cleanId = String(picked?.mediaId || picked?.id || "").trim();
      if (!cleanId) continue;
      if (nextList.some((existing) => existing.mediaId === cleanId)) continue;
      nextList = [
        ...nextList,
        {
          mediaId: cleanId,
          url: resolveMediaUrl(picked?.url || ""),
          fileName: picked?.fileName || "",
          fileSize: picked?.fileSize ?? null,
          mimeType: picked?.mimeType || "",
          kind: picked?.kind || "IMAGE",
          caption: picked?.caption || "",
        },
      ];
      addedCount += 1;
    }

    if (addedCount > 0) {
      itemsRef.current = nextList;
      onChange?.(nextList);
      toast.success(
        addedCount === 1
          ? "1 media item added"
          : `${addedCount} media items added`
      );
    } else {
      toast("Selected media items are already added.");
    }
  };

  const handleCaptionChange = (mediaId, value) => {
    const nextList = itemsRef.current.map((item) =>
      item.mediaId === mediaId ? { ...item, caption: value } : item
    );
    itemsRef.current = nextList;
    onChange?.(nextList);
  };

  const handleRemove = (mediaId) => {
    const nextList = itemsRef.current.filter((item) => item.mediaId !== mediaId);
    itemsRef.current = nextList;
    onChange?.(nextList);
  };

  const statusText =
    uploadStage === "compressing"
      ? compressionProgress !== null
        ? `Compressing video ${uploadIndex}/${uploadTotal} (${compressionProgress}%)…`
        : `Compressing image ${uploadIndex}/${uploadTotal}…`
      : isUploading
        ? `Uploading file ${uploadIndex} of ${uploadTotal}…`
        : "Drag & drop images or videos here, or click to select";

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div>
          <p className="text-base font-semibold text-ink">{heading}</p>
          <p className="mt-0.5 text-xs text-mute">{description}</p>
        </div>
        {!disabled && (
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/5 px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
          >
            <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
            Open Media Selection Modal
          </button>
        )}
      </div>

      {!disabled && (
        allowVideoLink && (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <label className="flex flex-1 flex-col gap-1.5 text-sm font-medium text-ink">
              Video link
              <input
                type="url"
                value={videoUrl}
                onChange={(event) => setVideoUrl(event.target.value)}
                placeholder="https://..."
                className="rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink"
              />
            </label>
            <button
              type="button"
              disabled={isUploading || !videoUrl.trim()}
              onClick={addVideoLink}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              Add video link
            </button>
          </div>
        )
      )}

      {!disabled && (
        <div
          role="button"
          tabIndex={0}
          onClick={() => !isUploading && fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !isUploading) {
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
            if (!isUploading) void handleFilesSelected(e.dataTransfer?.files);
          }}
          className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
            isDragging
              ? "border-primary bg-primary/10"
              : "border-line bg-soft/40 hover:border-primary/60 hover:bg-soft/70"
          } ${isUploading ? "pointer-events-none opacity-80" : ""}`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,video/*"
            disabled={isUploading || disabled}
            onChange={(e) => void handleFilesSelected(e.target.files)}
            className="hidden"
          />
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
            {isUploading ? (
              <SpinnerMini />
            ) : (
              <UploadCloud className="h-5 w-5" aria-hidden="true" />
            )}
          </div>
          <div>
            <p className="text-sm font-semibold text-ink">{statusText}</p>
            <p className="mt-0.5 text-xs text-mute">
              Files are compressed, uploaded, and attached automatically when you save.
            </p>
          </div>
          {!isUploading && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPickerOpen(true);
              }}
              className="mt-1 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-primary/30 bg-card px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
            >
              <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Open Media Selection Modal
            </button>
          )}
        </div>
      )}

      {items.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {items.map((item, idx) => {
            const isImg = isImageItem(item);
            const isVid = isVideoItem(item);
            const title = item.fileName || `Media ${idx + 1}`;
            const sizeText = formatMediaFileSize(item.fileSize);

            return (
              <div
                key={item.mediaId || idx}
                className="flex flex-col overflow-hidden rounded-xl border border-line bg-soft/30"
              >
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-soft">
                  {isImg && item.url ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={item.url}
                      alt={title}
                      className="h-full w-full object-cover"
                    />
                  ) : isVid && item.url ? (
                    <video
                      src={item.url}
                      preload="metadata"
                      controls
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-mute">
                      {isVid ? (
                        <Film className="h-8 w-8" />
                      ) : (
                        <Layers className="h-8 w-8" />
                      )}
                    </div>
                  )}

                  <span className="absolute left-2.5 top-2.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary shadow-xs">
                    #{idx + 1} · {String(item.kind || "IMAGE").toUpperCase()}
                  </span>

                  {!disabled && (
                    <button
                      type="button"
                      onClick={() => handleRemove(item.mediaId)}
                      aria-label={`Remove ${title}`}
                      className="absolute right-2.5 top-2.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-red-600"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div className="flex flex-col gap-2 p-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-ink" title={title}>
                      {title}
                    </span>
                    {sizeText !== "—" && (
                      <span className="shrink-0 font-mono text-[11px] text-mute">
                        {sizeText}
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    disabled={disabled}
                    value={item.caption || ""}
                    onChange={(e) => handleCaptionChange(item.mediaId, e.target.value)}
                    placeholder="Optional caption"
                    className="w-full rounded-lg border border-line bg-card px-3 py-1.5 text-xs text-ink outline-none focus:border-primary"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <MediaLibraryPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        multiple
        allowUpload
        organizationId={organizationId}
        initialSelectedIds={items.map((item) => item.mediaId).filter(Boolean)}
        accept="all"
        title="Select or Upload Media"
        onSelectMany={handlePickerSelectMany}
      />
    </div>
  );
}

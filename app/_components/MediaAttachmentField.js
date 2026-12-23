"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Image as ImageIcon, UploadCloud } from "lucide-react";
import MediaLibraryPickerModal from "@/app/_components/MediaLibraryPickerModal";
import SpinnerMini from "@/app/_components/SpinnerMini";
import UrlLinkPreviewModal, {
  extractCleanHttpUrl,
} from "@/app/_components/UrlLinkPreviewModal";
import { uploadMediaFile } from "@/app/_lib/action";
import {
  compressMediaFile,
  formatCompressionSize,
} from "@/app/_lib/media-compression";
import { resolveMediaUrl } from "@/app/_lib/media-url";

const MEDIA_KIND_OPTIONS = [
  { value: "AUTO", label: "Auto-detect" },
  { value: "IMAGE", label: "Image" },
  { value: "VIDEO", label: "Video" },
  { value: "FLOOR_PLAN", label: "Floor Plan" },
  { value: "DOCUMENT", label: "Document" },
];

const DOCUMENT_MIME_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
]);

function isDocumentFile(file) {
  const mime = String(file?.type || "").toLowerCase();
  const name = String(file?.name || "").toLowerCase();
  return (
    DOCUMENT_MIME_TYPES.has(mime) ||
    /\.(pdf|doc|docx|txt)$/i.test(name)
  );
}

function getAcceptForKind(kind) {
  switch (kind) {
    case "IMAGE":
      return "image/*";
    case "FLOOR_PLAN":
      return "image/*,application/pdf";
    case "DOCUMENT":
      return "application/pdf,.doc,.docx,.txt";
    default:
      return "image/*,application/pdf,.doc,.docx,.txt";
  }
}

export default function MediaAttachmentField({
  items = [],
  onChange,
  onUploadingChange,
  disabled = false,
  organizationId = "",
  allowVideoLink = false,
  heading = "Media (Optional)",
  description = "Upload photos, floor plans, or documents, or choose existing assets from your Media Library.",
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
  const [uploadProgress, setUploadProgress] = useState(0);
  const [videoUrl, setVideoUrl] = useState("");
  const [pendingVideoUrl, setPendingVideoUrl] = useState("");
  const [selectedKind, setSelectedKind] = useState("AUTO");
  const kindOptions = allowVideoLink
    ? MEDIA_KIND_OPTIONS
    : MEDIA_KIND_OPTIONS.filter((opt) => opt.value !== "VIDEO");
  const isVideoKindSelected = allowVideoLink && selectedKind === "VIDEO";

  const openVideoLinkPreview = () => {
    if (disabled || isUploading || !videoUrl.trim()) return;
    const cleanUrl = extractCleanHttpUrl(videoUrl);
    if (!cleanUrl) {
      toast.error("Enter a valid HTTP or HTTPS video link.");
      return;
    }
    setPendingVideoUrl(cleanUrl);
  };

  const confirmAddVideoLink = () => {
    if (disabled || isUploading || !pendingVideoUrl) return;
    const cleanUrl = String(pendingVideoUrl).trim();
    const alreadyQueued = itemsRef.current.some(
      (existing) => !existing?.mediaId && String(existing?.url || "").trim() === cleanUrl
    );
    if (alreadyQueued) {
      setVideoUrl("");
      setPendingVideoUrl("");
      toast("This video link is already queued.");
      return;
    }
    const next = [
      ...itemsRef.current,
      {
        mediaId: "",
        url: cleanUrl,
        kind: "VIDEO",
        fileName: "",
        caption: "",
      },
    ];
    itemsRef.current = next;
    onChange?.(next);
    setVideoUrl("");
    setPendingVideoUrl("");
    toast.success("Video link added. Click Save Media to attach it.");
  };

  const setUploadingState = (val) => {
    setIsUploading(val);
    onUploadingChange?.(val);
  };

  const handleFilesSelected = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length || disabled || isUploading) return;

    const hasVideoFiles = files.some((file) =>
      String(file?.type || "").toLowerCase().startsWith("video/")
    );
    const validFiles = files.filter((file) => {
      const mime = String(file?.type || "").toLowerCase();
      if (mime.startsWith("video/")) return false;
      return mime.startsWith("image/") || isDocumentFile(file);
    });

    if (validFiles.length === 0) {
      toast.error(
        hasVideoFiles
          ? "Video file uploads are disabled. Please add videos using a URL link instead."
          : "Please select image or document files."
      );
      return;
    }
    if (validFiles.length < files.length) {
      toast.error(
        hasVideoFiles
          ? "Skipped video files. Please add videos using a URL link instead."
          : "Skipped unsupported files. Only images and documents are supported."
      );
    }

    setUploadingState(true);
    setUploadTotal(validFiles.length);
    setUploadProgress(5);

    let nextList = [...itemsRef.current];
    let addedCount = 0;

    try {
      for (let i = 0; i < validFiles.length; i += 1) {
        const file = validFiles[i];
        const mime = String(file.type || "").toLowerCase();
        const isImg = mime.startsWith("image/");
        const isDoc = isDocumentFile(file);
        const resolvedKind =
          selectedKind !== "AUTO"
            ? selectedKind
            : isDoc
              ? "DOCUMENT"
              : "IMAGE";

        setUploadIndex(i + 1);
        let readyFile = file;
        let originalSize = file.size;
        let compressedSize = file.size;
        let compressed = false;

        try {
          if (isImg) {
            setUploadStage("processing");
            setUploadProgress(Math.round(((i + 0.15) / validFiles.length) * 100));
            const result = await compressMediaFile(file);
            readyFile = result.file;
            originalSize = result.originalSize;
            compressedSize = result.compressedSize;
            compressed = result.compressed;
          }

          setUploadStage("uploading");
          const uploadStartPct = Math.round(((i + 0.45) / validFiles.length) * 100);
          const uploadCapPct = Math.round(((i + 0.88) / validFiles.length) * 100);
          setUploadProgress(uploadStartPct);

          const progressTimer = window.setInterval(() => {
            setUploadProgress((prev) =>
              prev < uploadCapPct ? Math.min(uploadCapPct, prev + 4) : prev
            );
          }, 250);

          const fd = new FormData();
          fd.append("kind", resolvedKind);
          if (organizationId) {
            fd.append("organizationId", String(organizationId).trim());
          }
          fd.append("file", readyFile);

          let res;
          try {
            res = await uploadMediaFile(fd);
          } finally {
            window.clearInterval(progressTimer);
          }

          setUploadProgress(Math.round(((i + 1) / validFiles.length) * 100));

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
                  kind: res.kind || resolvedKind,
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
                  ? `Uploaded (processed ${formatCompressionSize(originalSize)} → ${formatCompressionSize(compressedSize)})`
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
      setUploadProgress(0);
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

  const statusText =
    uploadStage === "processing"
      ? `Processing image ${uploadIndex}/${uploadTotal}…`
      : isUploading
        ? `Uploading file ${uploadIndex} of ${uploadTotal}…`
        : "Drag & drop images, floor plans, or documents here, or click to select";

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
        <div className="flex flex-col gap-3">
          <label className="flex max-w-xs flex-col gap-1.5 text-sm font-medium text-ink">
            Media Kind
            <select
              value={selectedKind}
              disabled={isUploading}
              onChange={(event) => setSelectedKind(event.target.value)}
              className="rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink outline-none focus:border-primary disabled:opacity-50"
            >
              {kindOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          {isVideoKindSelected && (
            <div className="flex flex-col gap-2 rounded-xl border border-line bg-soft/30 p-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <label className="flex flex-1 flex-col gap-1.5 text-sm font-medium text-ink">
                  Video link
                  <input
                    type="text"
                    inputMode="url"
                    value={videoUrl}
                    onChange={(event) => setVideoUrl(event.target.value)}
                    placeholder="https://youtube.com/..., https://instagram.com/reel/..., https://tiktok.com/..."
                    className="rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink outline-none focus:border-primary"
                  />
                </label>
                <button
                  type="button"
                  disabled={isUploading || !videoUrl.trim()}
                  onClick={openVideoLinkPreview}
                  className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  Add video link
                </button>
              </div>
              <p className="text-xs text-mute">
                Videos are added via URL link (YouTube, Instagram, TikTok, Facebook, Vimeo, X, or direct video URL). You&apos;ll preview it before saving.
              </p>
            </div>
          )}
        </div>
      )}

      {!disabled && !isVideoKindSelected && (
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
            accept={getAcceptForKind(selectedKind)}
            disabled={isUploading || disabled}
            onChange={(e) => void handleFilesSelected(e.target.files)}
            className="hidden"
          />
          {isUploading ? (
            <div className="w-full max-w-sm space-y-2 py-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-ink">{statusText}</span>
                <span className="font-mono font-semibold tabular-nums text-primary">
                  {uploadProgress}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={uploadProgress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={statusText}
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
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                <UploadCloud className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-ink">{statusText}</p>
                <p className="mt-0.5 text-xs text-mute">
                  Files are processed, uploaded, and attached automatically when you save.
                </p>
              </div>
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
            </>
          )}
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

      <UrlLinkPreviewModal
        open={Boolean(pendingVideoUrl)}
        onClose={() => {
          if (!isUploading) setPendingVideoUrl("");
        }}
        onContinue={confirmAddVideoLink}
        url={pendingVideoUrl}
        title="Preview Video Link"
        subtitle="Confirm this is the right video before adding the link."
        isSubmitting={isUploading}
        continueLabel="Continue"
        submittingLabel="Adding..."
      />
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, Eye, Film, Image as ImageIcon, X } from "lucide-react";
import toast from "react-hot-toast";
import SmartVideoPreview from "@/app/_components/SmartVideoPreview";
import {
    formatMediaDate,
    formatMediaFileSize,
    isVideoLinkAsset,
    resolveMediaUrl,
} from "@/app/_lib/media-url";

function detectVideo(url, kind, mimeType, caption, fileName, fileSize) {
    const mime = String(mimeType || "").toLowerCase();
    const k = String(kind || "").toUpperCase();
    return (
        mime.startsWith("video/") ||
        k === "VIDEO" ||
        /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(String(url || "")) ||
        isVideoLinkAsset({ url, caption, fileName, mimeType, kind, fileSize })
    );
}

function detectImage(url, kind, mimeType) {
    if (detectVideo(url, kind, mimeType)) return false;
    const mime = String(mimeType || "").toLowerCase();
    const k = String(kind || "").toUpperCase();
    return (
        mime.startsWith("image/") ||
        k === "IMAGE" ||
        k === "FLOOR_PLAN" ||
        /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(String(url || ""))
    );
}

export default function MediaPreviewModalButton({
    url,
    title = "Media Preview",
    caption = "",
    kind = "IMAGE",
    mimeType = "",
    fileName = "",
    fileSize = null,
    createdAt = "",
    updatedAt = "",
    mediaId = "",
    uploadedById = "",
    rawUrl = "",
    variant = "compact", // "compact" | "hero"
    label = "Open",
}) {
    const [open, setOpen] = useState(false);
    const [copiedField, setCopiedField] = useState("");
    const [resolvedLinkUrl, setResolvedLinkUrl] = useState("");

    const resolvedUrl = resolveMediaUrl(url || rawUrl);

    useEffect(() => {
        setResolvedLinkUrl("");
    }, [open, resolvedUrl]);

    useEffect(() => {
        if (!open) return;
        const originalOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const onKeyDown = (e) => {
            if (e.key === "Escape") setOpen(false);
        };
        window.addEventListener("keydown", onKeyDown);

        return () => {
            document.body.style.overflow = originalOverflow;
            window.removeEventListener("keydown", onKeyDown);
        };
    }, [open]);

    if (!resolvedUrl) return null;

    const isVideo = detectVideo(resolvedUrl, kind, mimeType, caption, fileName, fileSize);
    const isImage = !isVideo && detectImage(resolvedUrl, kind, mimeType);
    const displayTitle = fileName || title || "Media Preview";
    const formattedSize = formatMediaFileSize(fileSize);
    const formattedCreated = formatMediaDate(createdAt, { withTime: true });
    const formattedUpdated = formatMediaDate(updatedAt, { withTime: true });
    const hasMetadata = Boolean(
        kind ||
            mimeType ||
            formattedSize !== "—" ||
            formattedCreated !== "—" ||
            formattedUpdated !== "—" ||
            mediaId ||
            uploadedById
    );

    const handleCopy = async (text, field) => {
        if (!text) return;
        try {
            await navigator.clipboard.writeText(String(text));
            setCopiedField(field);
            toast.success(`${field === "id" ? "Media ID" : "Media URL"} copied`);
            setTimeout(() => setCopiedField(""), 1800);
        } catch {
            toast.error("Failed to copy to clipboard");
        }
    };

    const buttonClass =
        variant === "hero"
            ? "inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 py-2.5 text-[13px] font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/20 cursor-pointer"
            : "inline-flex items-center gap-1 rounded-lg border border-line bg-card px-2.5 py-1 text-xs font-semibold text-ink transition-colors hover:border-primary hover:text-primary cursor-pointer";

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                className={buttonClass}
            >
                <Eye
                    className={variant === "hero" ? "h-4 w-4" : "h-3 w-3"}
                    aria-hidden="true"
                />
                <span>{label}</span>
            </button>

            {open && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
                    role="dialog"
                    aria-modal="true"
                    aria-label={displayTitle}
                    onClick={() => setOpen(false)}
                >
                    <div
                        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-line bg-card text-left text-ink shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-3.5">
                            <div className="flex min-w-0 items-center gap-2.5">
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                    {isVideo ? (
                                        <Film className="h-4 w-4" aria-hidden="true" />
                                    ) : (
                                        <ImageIcon className="h-4 w-4" aria-hidden="true" />
                                    )}
                                </span>
                                <div className="min-w-0">
                                    <h3 className="truncate text-sm font-semibold text-ink">
                                        {displayTitle}
                                    </h3>
                                    {caption && caption !== displayTitle ? (
                                        <p className="truncate text-xs text-mute">
                                            {caption}
                                        </p>
                                    ) : null}
                                </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                                <a
                                    href={resolvedLinkUrl || resolvedUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-card px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-primary hover:text-primary"
                                >
                                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span className="hidden sm:inline">Open in new tab</span>
                                </a>
                                <button
                                    type="button"
                                    onClick={() => setOpen(false)}
                                    aria-label="Close preview"
                                    className="rounded-lg p-1.5 text-mute transition-colors hover:bg-soft hover:text-ink cursor-pointer"
                                >
                                    <X className="h-4 w-4" aria-hidden="true" />
                                </button>
                            </div>
                        </div>

                        {/* Body */}
                        <div className="flex flex-1 items-center justify-center overflow-auto bg-black/90 p-4">
                            {isVideo ? (
                                <SmartVideoPreview
                                    url={resolvedUrl}
                                    caption={caption}
                                    fileName={fileName}
                                    fileSize={fileSize}
                                    title={displayTitle}
                                    className="max-h-[70vh] w-full rounded-lg"
                                    onResolvedUrl={setResolvedLinkUrl}
                                />
                            ) : isImage ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                    src={resolvedUrl}
                                    alt={displayTitle}
                                    className="max-h-[70vh] w-auto max-w-full rounded-lg object-contain"
                                />
                            ) : (
                                <div className="flex flex-col items-center gap-3 py-10 text-center text-white">
                                    <p className="text-sm font-medium">
                                        Preview is not available for this file type.
                                    </p>
                                    <a
                                        href={resolvedUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-side hover:bg-white/90"
                                    >
                                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                        Open file in new tab
                                    </a>
                                </div>
                            )}
                        </div>

                        {/* Metadata Footer */}
                        {hasMetadata && (
                            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line bg-soft/40 px-5 py-3 text-xs text-mute">
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                                    {kind && (
                                        <span>
                                            <strong className="font-semibold text-ink">Kind:</strong>{" "}
                                            {String(kind).toUpperCase()}
                                        </span>
                                    )}
                                    {mimeType && (
                                        <span className="font-mono">
                                            <strong className="font-sans font-semibold text-ink">MIME:</strong>{" "}
                                            {mimeType}
                                        </span>
                                    )}
                                    {formattedSize !== "—" && (
                                        <span className="font-mono">
                                            <strong className="font-sans font-semibold text-ink">Size:</strong>{" "}
                                            {formattedSize}
                                        </span>
                                    )}
                                    {formattedCreated !== "—" && (
                                        <span>
                                            <strong className="font-semibold text-ink">Uploaded:</strong>{" "}
                                            {formattedCreated}
                                        </span>
                                    )}
                                    {formattedUpdated !== "—" && formattedUpdated !== formattedCreated && (
                                        <span>
                                            <strong className="font-semibold text-ink">Updated:</strong>{" "}
                                            {formattedUpdated}
                                        </span>
                                    )}
                                    {uploadedById && (
                                        <span className="font-mono" title={uploadedById}>
                                            <strong className="font-sans font-semibold text-ink">Uploader:</strong>{" "}
                                            {String(uploadedById).slice(0, 8)}…
                                        </span>
                                    )}
                                </div>

                                {mediaId && (
                                    <button
                                        type="button"
                                        onClick={() => handleCopy(mediaId, "id")}
                                        title={`Copy Media ID: ${mediaId}`}
                                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-line bg-card px-2.5 py-1 font-mono text-[11px] font-medium text-ink transition-colors hover:border-primary hover:text-primary"
                                    >
                                        {copiedField === "id" ? (
                                            <Check className="h-3 w-3 text-emerald-600" />
                                        ) : (
                                            <Copy className="h-3 w-3" />
                                        )}
                                        <span>
                                            {copiedField === "id"
                                                ? "Copied ID"
                                                : `ID: ${String(mediaId).slice(0, 8)}…`}
                                        </span>
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </>
    );
}

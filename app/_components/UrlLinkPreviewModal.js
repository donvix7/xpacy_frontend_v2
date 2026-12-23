"use client";

import { ExternalLink, Link2, X } from "lucide-react";
import Modal from "@/app/_components/Modal";
import SpinnerMini from "@/app/_components/SpinnerMini";

export function extractCleanHttpUrl(rawInput) {
  const text = String(rawInput || "").trim();
  if (!text) return null;
  const urlMatch = text.match(/https?:\/\/[^\s]+/i);
  const candidate = urlMatch ? urlMatch[0] : text;

  try {
    const parsed = new URL(candidate);
    if (!["https:", "http:"].includes(parsed.protocol)) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

export function getUrlPreviewInfo(rawUrl) {
  const cleanUrl = extractCleanHttpUrl(rawUrl);
  if (!cleanUrl) return { type: "none", src: "" };

  let parsed;
  try {
    parsed = new URL(cleanUrl);
  } catch {
    return { type: "none", src: "" };
  }

  const host = parsed.hostname.toLowerCase();
  const pathParts = parsed.pathname.split("/").filter(Boolean);

  // YouTube (watch, shorts, embed, youtu.be)
  if (host === "youtu.be" && pathParts[0]) {
    return {
      type: "youtube",
      src: `https://www.youtube.com/embed/${encodeURIComponent(pathParts[0])}`,
    };
  }
  if (
    host === "youtube.com" ||
    host === "www.youtube.com" ||
    host === "m.youtube.com" ||
    host === "youtube-nocookie.com" ||
    host === "www.youtube-nocookie.com"
  ) {
    const watchId = parsed.searchParams.get("v");
    if (watchId) {
      return {
        type: "youtube",
        src: `https://www.youtube.com/embed/${encodeURIComponent(watchId)}`,
      };
    }
    if ((pathParts[0] === "shorts" || pathParts[0] === "embed") && pathParts[1]) {
      return {
        type: "youtube",
        src: `https://www.youtube.com/embed/${encodeURIComponent(pathParts[1])}`,
      };
    }
  }

  // Vimeo
  if (host === "vimeo.com" || host === "www.vimeo.com") {
    const vimeoId = pathParts.find((part) => /^\d+$/.test(part));
    if (vimeoId) {
      return {
        type: "vimeo",
        src: `https://player.vimeo.com/video/${vimeoId}`,
      };
    }
  }

  // Google Drive file links
  if (host === "drive.google.com") {
    const dIndex = pathParts.indexOf("d");
    if (dIndex !== -1 && pathParts[dIndex + 1]) {
      return {
        type: "gdrive",
        src: `https://drive.google.com/file/d/${encodeURIComponent(pathParts[dIndex + 1])}/preview`,
      };
    }
  }

  // Direct video files
  if (/\.(mp4|webm|mov|m4v|ogg)(\?.*)?$/i.test(parsed.pathname)) {
    return { type: "video", src: cleanUrl };
  }

  // Direct images
  if (/\.(png|jpe?g|webp|gif|svg|avif)(\?.*)?$/i.test(parsed.pathname)) {
    return { type: "image", src: cleanUrl };
  }

  // PDF / generic web page
  return { type: "iframe", src: cleanUrl };
}

export default function UrlLinkPreviewModal({
  open = false,
  onClose,
  onContinue,
  url = "",
  title = "Preview Link",
  subtitle = "Verify the link preview below before continuing.",
  metadata = [],
  isSubmitting = false,
  continueLabel = "Continue",
  submittingLabel = "Uploading...",
}) {
  const cleanUrl = extractCleanHttpUrl(url) || String(url || "").trim();
  const preview = getUrlPreviewInfo(cleanUrl);
  const metadataItems = Array.isArray(metadata)
    ? metadata.filter((item) => item && item.label && item.value)
    : [];

  return (
    <Modal.Window
      open={open}
      onClose={() => {
        if (!isSubmitting) onClose?.();
      }}
      closeOnOverlayClick={!isSubmitting}
      closeOnEscape={!isSubmitting}
      hideCloseButton
      className="max-w-2xl p-6"
      ariaLabel={title}
    >
      <div className="flex flex-col gap-5 text-ink">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
          <div className="flex items-start gap-3 min-w-0">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <Link2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="font-sans text-lg font-bold text-ink">{title}</h2>
              <p className="mt-0.5 text-xs text-mute">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => onClose?.()}
            aria-label="Close preview modal"
            className="rounded-lg p-1.5 text-mute transition-colors hover:bg-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Metadata summary */}
        {metadataItems.length > 0 && (
          <dl className="grid grid-cols-1 gap-3 rounded-xl border border-line bg-soft/40 p-4 sm:grid-cols-2">
            {metadataItems.map((item) => (
              <div key={item.label} className="min-w-0">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-mute">
                  {item.label}
                </dt>
                <dd className="mt-0.5 truncate text-sm font-medium text-ink">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        )}

        {/* Preview viewport */}
        <div className="overflow-hidden rounded-xl border border-line bg-soft/30">
          {preview.type === "youtube" || preview.type === "vimeo" ? (
            <div className="aspect-video w-full bg-black">
              <iframe
                src={preview.src}
                title={title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full border-0"
              />
            </div>
          ) : preview.type === "gdrive" ? (
            <iframe
              src={preview.src}
              title={title}
              className="h-72 w-full border-0 bg-card"
            />
          ) : preview.type === "video" ? (
            <video
              controls
              playsInline
              src={preview.src}
              className="max-h-80 w-full bg-black"
            />
          ) : preview.type === "image" ? (
            <div className="flex max-h-80 items-center justify-center bg-soft p-2">
              <img
                src={preview.src}
                alt="Link preview"
                className="max-h-72 w-full rounded-lg object-contain"
              />
            </div>
          ) : preview.type === "iframe" ? (
            <div className="flex flex-col">
              <iframe
                src={preview.src}
                title={title}
                sandbox="allow-same-origin allow-scripts allow-popups"
                className="h-72 w-full border-0 bg-card"
              />
              <p className="border-t border-line bg-soft/50 px-3 py-2 text-[11.5px] text-mute">
                Some websites restrict embedded previews. Use{" "}
                <a
                  href={cleanUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-primary hover:underline"
                >
                  Open in new tab
                </a>{" "}
                if the preview appears blank.
              </p>
            </div>
          ) : (
            <div className="flex h-40 items-center justify-center px-4 text-center text-sm text-mute">
              No preview available for this URL.
            </div>
          )}
        </div>

        {/* URL Bar */}
        {cleanUrl && (
          <div className="flex items-center gap-3 rounded-lg border border-line bg-soft/50 px-3 py-2">
            <span className="min-w-0 flex-1 truncate font-mono text-xs text-ink">
              {cleanUrl}
            </span>
            <a
              href={cleanUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-line bg-card px-2.5 py-1 text-xs font-semibold text-primary transition-colors hover:border-primary/40 hover:bg-primary/5"
            >
              <span>Open</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        )}

        {/* Footer actions */}
        <div className="flex flex-col-reverse gap-2.5 border-t border-line pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => onClose?.()}
            className={
              typeof onContinue === "function"
                ? "xp-btn px-4 py-2 font-mono text-sm disabled:cursor-not-allowed disabled:opacity-50"
                : "xp-btn xp-btn-fill px-5 py-2 font-mono text-sm disabled:cursor-not-allowed disabled:opacity-50"
            }
          >
            {typeof onContinue === "function" ? "Cancel" : "Close"}
          </button>
          {typeof onContinue === "function" && (
            <button
              type="button"
              disabled={isSubmitting || !cleanUrl}
              onClick={() => onContinue?.()}
              className="xp-btn xp-btn-fill inline-flex items-center justify-center gap-2 px-5 py-2 font-mono text-sm disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting && <SpinnerMini />}
              <span>{isSubmitting ? submittingLabel : continueLabel}</span>
            </button>
          )}
        </div>
      </div>
    </Modal.Window>
  );
}

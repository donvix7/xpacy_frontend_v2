"use client";

import { ExternalLink, Link2, X } from "lucide-react";
import Modal from "@/app/_components/Modal";
import SpinnerMini from "@/app/_components/SpinnerMini";

export function extractCleanHttpUrl(rawInput) {
  const text = String(rawInput || "").trim();
  if (!text) return null;
  const urlMatch = text.match(/https?:\/\/[^\s]+/i);
  const candidate = (urlMatch ? urlMatch[0] : text).replace(/[.,;!?)\]]+$/, "");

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
  const baseHost = host.replace(/^(?:www|m)\./, "");
  const pathParts = parsed.pathname.split("/").filter(Boolean);

  // YouTube (watch, shorts, embed, live, youtu.be)
  if (baseHost === "youtu.be" && pathParts[0]) {
    return {
      type: "youtube",
      platform: "YouTube",
      src: `https://www.youtube.com/embed/${encodeURIComponent(pathParts[0])}`,
    };
  }
  if (
    baseHost === "youtube.com" ||
    baseHost === "youtube-nocookie.com"
  ) {
    const watchId = parsed.searchParams.get("v");
    if (watchId) {
      return {
        type: "youtube",
        platform: "YouTube",
        src: `https://www.youtube.com/embed/${encodeURIComponent(watchId)}`,
      };
    }
    if (
      (pathParts[0] === "shorts" ||
        pathParts[0] === "embed" ||
        pathParts[0] === "live") &&
      pathParts[1]
    ) {
      return {
        type: "youtube",
        platform: "YouTube",
        src: `https://www.youtube.com/embed/${encodeURIComponent(pathParts[1])}`,
      };
    }
  }

  // Vimeo
  if (baseHost === "vimeo.com" || host === "player.vimeo.com") {
    const vimeoId = pathParts.find((part) => /^\d+$/.test(part));
    if (vimeoId) {
      return {
        type: "vimeo",
        platform: "Vimeo",
        src: `https://player.vimeo.com/video/${vimeoId}`,
      };
    }
  }

  // Instagram (reel, reels, p, tv)
  if (baseHost === "instagram.com" || baseHost === "instagr.am") {
    const kind = (pathParts[0] || "").toLowerCase();
    const shortcode = pathParts[1] || "";
    if (["reel", "reels", "p", "tv"].includes(kind) && shortcode) {
      const normalizedKind = kind === "reels" ? "reel" : kind;
      return {
        type: "instagram",
        platform: "Instagram",
        portrait: true,
        src: `https://www.instagram.com/${normalizedKind}/${encodeURIComponent(shortcode)}/embed/`,
      };
    }
    return { type: "social", platform: "Instagram", src: cleanUrl };
  }

  // TikTok (full video URLs + short share links)
  if (baseHost === "tiktok.com" || host.endsWith(".tiktok.com")) {
    const videoIdx = pathParts.findIndex((part) => part === "video" || part === "v");
    const videoId =
      videoIdx !== -1 && /^\d+$/.test(pathParts[videoIdx + 1] || "")
        ? pathParts[videoIdx + 1]
        : "";
    if (videoId) {
      return {
        type: "tiktok",
        platform: "TikTok",
        portrait: true,
        src: `https://www.tiktok.com/embed/v2/${encodeURIComponent(videoId)}`,
      };
    }
    return { type: "social", platform: "TikTok", src: cleanUrl };
  }

  // Facebook (reels, watch, videos, fb.watch)
  if (
    baseHost === "facebook.com" ||
    host.endsWith(".facebook.com") ||
    baseHost === "fb.watch"
  ) {
    return {
      type: "facebook",
      platform: "Facebook",
      src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(cleanUrl)}&show_text=false`,
    };
  }

  // Dailymotion
  if (baseHost === "dailymotion.com" && pathParts[0] === "video" && pathParts[1]) {
    return {
      type: "dailymotion",
      platform: "Dailymotion",
      src: `https://www.dailymotion.com/embed/video/${encodeURIComponent(pathParts[1])}`,
    };
  }
  if (baseHost === "dai.ly" && pathParts[0]) {
    return {
      type: "dailymotion",
      platform: "Dailymotion",
      src: `https://www.dailymotion.com/embed/video/${encodeURIComponent(pathParts[0])}`,
    };
  }

  // Loom
  if (
    baseHost === "loom.com" &&
    (pathParts[0] === "share" || pathParts[0] === "embed") &&
    pathParts[1]
  ) {
    return {
      type: "loom",
      platform: "Loom",
      src: `https://www.loom.com/embed/${encodeURIComponent(pathParts[1])}`,
    };
  }

  // Streamable
  if (baseHost === "streamable.com" && pathParts[0]) {
    return {
      type: "streamable",
      platform: "Streamable",
      src: `https://streamable.com/e/${encodeURIComponent(pathParts[0])}`,
    };
  }

  // Google Drive file links
  if (host === "drive.google.com") {
    const dIndex = pathParts.indexOf("d");
    if (dIndex !== -1 && pathParts[dIndex + 1]) {
      return {
        type: "gdrive",
        platform: "Google Drive",
        src: `https://drive.google.com/file/d/${encodeURIComponent(pathParts[dIndex + 1])}/preview`,
      };
    }
  }

  // Other social video platforms (non-embeddable or auth-walled; open directly)
  if (baseHost === "x.com" || baseHost === "twitter.com") {
    return { type: "social", platform: "X (Twitter)", src: cleanUrl };
  }
  if (baseHost === "snapchat.com" || host.endsWith(".snapchat.com")) {
    return { type: "social", platform: "Snapchat", src: cleanUrl };
  }
  if (baseHost === "threads.net" || baseHost === "threads.com") {
    return { type: "social", platform: "Threads", src: cleanUrl };
  }
  if (baseHost === "linkedin.com" || host.endsWith(".linkedin.com")) {
    return { type: "social", platform: "LinkedIn", src: cleanUrl };
  }
  if (baseHost === "twitch.tv" || host.endsWith(".twitch.tv")) {
    return { type: "social", platform: "Twitch", src: cleanUrl };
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
          {preview.type === "youtube" ||
          preview.type === "vimeo" ||
          preview.type === "facebook" ||
          preview.type === "dailymotion" ||
          preview.type === "loom" ||
          preview.type === "streamable" ? (
            <div className="flex flex-col">
              <div className="aspect-video w-full bg-black">
                <iframe
                  src={preview.src}
                  title={title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              </div>
              {preview.type === "facebook" && (
                <p className="border-t border-line bg-soft/50 px-3 py-2 text-[11.5px] text-mute">
                  Some Facebook videos restrict embedded previews. Use{" "}
                  <a
                    href={cleanUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-primary hover:underline"
                  >
                    Open on Facebook
                  </a>{" "}
                  if the player appears blank.
                </p>
              )}
            </div>
          ) : preview.portrait ? (
            <div className="flex flex-col">
              <div className="flex justify-center bg-black/5 p-3">
                <iframe
                  src={preview.src}
                  title={title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="mx-auto h-[440px] w-full max-w-[360px] rounded-lg border-0 bg-card"
                />
              </div>
              <p className="border-t border-line bg-soft/50 px-3 py-2 text-[11.5px] text-mute">
                Some {preview.platform || "social media"} posts restrict embedded previews. Use{" "}
                <a
                  href={cleanUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-primary hover:underline"
                >
                  Open on {preview.platform || "source"}
                </a>{" "}
                if the preview appears blank.
              </p>
            </div>
          ) : preview.type === "social" ? (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary">
                <Link2 className="h-6 w-6" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <span className="inline-flex rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                  {preview.platform || "Social Video"}
                </span>
                <p className="text-sm font-medium text-ink">
                  This {preview.platform || "social media"} link doesn&apos;t support inline embeds here.
                </p>
                <p className="text-xs text-mute">
                  You can still save it and open the video directly.
                </p>
              </div>
              <a
                href={cleanUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary/90"
              >
                <span>Open on {preview.platform || "source"}</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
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

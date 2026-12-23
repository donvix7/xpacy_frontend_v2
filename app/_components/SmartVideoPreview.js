"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, Film, Play } from "lucide-react";
import {
  extractCleanHttpUrl,
  getUrlPreviewInfo,
} from "@/app/_components/UrlLinkPreviewModal";
import { resolveStoredVideoLinkAction } from "@/app/_lib/action";

const resolvedLinkCache = new Map();

function getYouTubeVideoId(rawUrl) {
  const cleanUrl = extractCleanHttpUrl(rawUrl);
  if (!cleanUrl) return "";
  try {
    const parsed = new URL(cleanUrl);
    const host = parsed.hostname.toLowerCase();
    const parts = parsed.pathname.split("/").filter(Boolean);
    if (host === "youtu.be" && parts[0]) return parts[0];
    if (
      host === "youtube.com" ||
      host === "www.youtube.com" ||
      host === "m.youtube.com" ||
      host === "youtube-nocookie.com" ||
      host === "www.youtube-nocookie.com"
    ) {
      const v = parsed.searchParams.get("v");
      if (v) return v;
      if ((parts[0] === "shorts" || parts[0] === "embed") && parts[1]) {
        return parts[1];
      }
    }
  } catch {
    return "";
  }
  return "";
}

const EMBED_PREVIEW_TYPES = new Set([
  "youtube",
  "vimeo",
  "instagram",
  "tiktok",
  "facebook",
  "dailymotion",
  "loom",
  "streamable",
  "gdrive",
]);

function isEmbedPreview(info) {
  return EMBED_PREVIEW_TYPES.has(info?.type);
}

function isSocialPreview(info) {
  return info?.type === "social";
}

function isSupportedExternalVideoPreview(info) {
  return isEmbedPreview(info) || isSocialPreview(info);
}

function isLikelyStoredLink(url, fileName, fileSize) {
  const lowerName = String(fileName || "").toLowerCase();
  const lowerUrl = String(url || "").toLowerCase();
  const sizeNum = Number(fileSize);
  return (
    lowerName.startsWith("video-link.") ||
    lowerUrl.endsWith(".txt") ||
    (Number.isFinite(sizeNum) && sizeNum > 0 && sizeNum <= 4096)
  );
}

export default function SmartVideoPreview({
  url = "",
  caption = "",
  fileName = "",
  fileSize = null,
  title = "Video preview",
  className = "",
  compact = false,
  controls = true,
  onResolvedUrl,
}) {
  const directMatch = useMemo(() => {
    const fromUrl = getUrlPreviewInfo(url);
    if (isSupportedExternalVideoPreview(fromUrl)) {
      return { raw: extractCleanHttpUrl(url) || url, preview: fromUrl };
    }
    const captionUrl = extractCleanHttpUrl(caption);
    const fromCaption = captionUrl ? getUrlPreviewInfo(captionUrl) : null;
    if (fromCaption && isSupportedExternalVideoPreview(fromCaption)) {
      return { raw: captionUrl, preview: fromCaption };
    }
    return null;
  }, [url, caption]);

  const captionVideoUrl = useMemo(() => {
    const captionUrl = extractCleanHttpUrl(caption);
    if (!captionUrl) return "";
    const fromCaption = getUrlPreviewInfo(captionUrl);
    if (
      fromCaption?.type === "video" ||
      isLikelyStoredLink(url, fileName, fileSize)
    ) {
      return captionUrl;
    }
    return "";
  }, [caption, url, fileName, fileSize]);

  const [fetchedUrl, setFetchedUrl] = useState(() => {
    if (!url) return "";
    return resolvedLinkCache.get(url) || "";
  });
  const attemptedRef = useRef(false);

  useEffect(() => {
    attemptedRef.current = false;
    if (!url) {
      setFetchedUrl("");
      return;
    }
    const cached = resolvedLinkCache.get(url);
    if (cached !== undefined) {
      setFetchedUrl(cached);
      if (cached) onResolvedUrl?.(cached);
      return;
    }
    setFetchedUrl("");
  }, [url, onResolvedUrl]);

  useEffect(() => {
    if (directMatch) {
      onResolvedUrl?.(directMatch.raw);
      return;
    }
    if (captionVideoUrl) {
      onResolvedUrl?.(captionVideoUrl);
      return;
    }
    if (!url || !isLikelyStoredLink(url, fileName, fileSize)) return;
    if (resolvedLinkCache.has(url)) return;

    let active = true;
    attemptedRef.current = true;
    resolveStoredVideoLinkAction(url)
      .then((res) => {
        if (!active) return;
        const resolved = res?.success && res?.url ? res.url : "";
        resolvedLinkCache.set(url, resolved);
        setFetchedUrl(resolved);
        if (resolved) onResolvedUrl?.(resolved);
      })
      .catch(() => {
        if (!active) return;
        resolvedLinkCache.set(url, "");
      });

    return () => {
      active = false;
    };
  }, [directMatch, captionVideoUrl, url, fileName, fileSize, onResolvedUrl]);

  const handleVideoError = () => {
    if (directMatch || captionVideoUrl || attemptedRef.current || !url) return;
    if (resolvedLinkCache.has(url)) return;
    attemptedRef.current = true;

    resolveStoredVideoLinkAction(url)
      .then((res) => {
        const resolved = res?.success && res?.url ? res.url : "";
        resolvedLinkCache.set(url, resolved);
        setFetchedUrl(resolved);
        if (resolved) onResolvedUrl?.(resolved);
      })
      .catch(() => {
        resolvedLinkCache.set(url, "");
      });
  };

  const activeEmbed = useMemo(() => {
    if (directMatch) return directMatch;
    if (!fetchedUrl) return null;
    const info = getUrlPreviewInfo(fetchedUrl);
    if (isSupportedExternalVideoPreview(info)) {
      return { raw: fetchedUrl, preview: info };
    }
    return null;
  }, [directMatch, fetchedUrl]);

  if (activeEmbed) {
    const platformLabel = activeEmbed.preview.platform || "Video";

    if (compact) {
      const ytId =
        activeEmbed.preview.type === "youtube"
          ? getYouTubeVideoId(activeEmbed.raw)
          : "";
      if (ytId) {
        return (
          <div className="relative h-full w-full overflow-hidden bg-black">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`https://img.youtube.com/vi/${encodeURIComponent(ytId)}/hqdefault.jpg`}
              alt={title}
              className="h-full w-full object-cover"
            />
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/75 text-white shadow-sm">
                <Play className="h-4 w-4 fill-current pl-0.5" aria-hidden="true" />
              </span>
            </span>
          </div>
        );
      }

      return (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-side/90 px-2 text-center text-white">
          <Film className="h-7 w-7 opacity-90" aria-hidden="true" />
          <span className="text-[10px] font-semibold uppercase tracking-wider opacity-85">
            {activeEmbed.preview.platform ? `${platformLabel} Video` : "Video Link"}
          </span>
        </div>
      );
    }

    if (activeEmbed.preview.type === "social") {
      return (
        <div className="flex h-full min-h-[200px] w-full flex-col items-center justify-center gap-3 rounded-lg bg-side/95 p-5 text-center text-white">
          <Film className="h-8 w-8 opacity-90" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-sm font-semibold">{platformLabel} Video</p>
            <p className="text-xs text-white/70">
              Inline embed isn&apos;t available for this link.
            </p>
          </div>
          <a
            href={activeEmbed.raw}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-side transition-colors hover:bg-white/90"
          >
            <span>Watch on {platformLabel}</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      );
    }

    return (
      <div className="aspect-video h-full min-h-[200px] w-full overflow-hidden rounded-lg bg-black">
        <iframe
          src={activeEmbed.preview.src}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="h-full w-full border-0"
        />
      </div>
    );
  }

  const effectiveUrl = captionVideoUrl || fetchedUrl || url;

  return (
    <video
      src={effectiveUrl}
      controls={compact ? false : controls}
      muted={compact}
      playsInline
      preload="metadata"
      onError={handleVideoError}
      className={className}
    />
  );
}

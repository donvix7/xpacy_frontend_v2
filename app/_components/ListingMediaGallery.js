"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Film, Images, Play, X } from "lucide-react";
import {
  DEFAULT_UNIT_IMAGE,
  resolveMediaUrl,
  resolvePropertyImage,
} from "@/app/_lib/media-url";

function resolveItemUrl(item) {
  if (typeof item === "string") {
    const trimmed = item.trim();
    if (!trimmed) return "";
    return /\.(mp4|webm|mov|m4v|avi|mkv)(\?.*)?$/i.test(trimmed)
      ? resolveMediaUrl(trimmed)
      : resolvePropertyImage(trimmed, "") || resolveMediaUrl(trimmed);
  }
  const raw =
    item?.url ||
    item?.media?.url ||
    item?.image_url ||
    item?.src ||
    "";
  if (!raw) return "";
  const mime = String(item?.mimeType || item?.media?.mimeType || "").toLowerCase();
  const kind = String(item?.kind || item?.media?.kind || item?.type || "").toUpperCase();
  const isVideo =
    mime.startsWith("video/") ||
    kind === "VIDEO" ||
    /\.(mp4|webm|mov|m4v|avi|mkv)(\?.*)?$/i.test(String(raw));
  return isVideo
    ? resolveMediaUrl(raw)
    : resolvePropertyImage(raw, "") || resolveMediaUrl(raw);
}

function isVideoItem(item, resolvedUrl) {
  const mime = String(item?.mimeType || item?.media?.mimeType || "").toLowerCase();
  const kind = String(item?.kind || item?.media?.kind || item?.type || "").toUpperCase();
  return (
    mime.startsWith("video/") ||
    kind === "VIDEO" ||
    /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(String(resolvedUrl || ""))
  );
}

export default function ListingMediaGallery({
  media = [],
  title = "Listing",
  className = "",
  selectedUrl = "",
  onSelectImage = null,
}) {
  const [activeIndex, setActiveIndex] = useState(null);

  const items = useMemo(() => {
    const rawList = Array.isArray(media) ? media : [];
    const seen = new Set();
    const normalized = [];

    for (let i = 0; i < rawList.length; i += 1) {
      const rawItem = rawList[i];
      if (!rawItem) continue;
      const obj = typeof rawItem === "string" ? { url: rawItem } : rawItem;
      if (typeof obj !== "object") continue;

      const resolvedUrl = resolveItemUrl(obj);
      if (!resolvedUrl) continue;

      const dedupeKey = String(
        obj?.id || obj?._id || obj?.mediaId || resolvedUrl
      ).trim();
      if (!dedupeKey || seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      normalized.push({
        key: dedupeKey,
        url: resolvedUrl,
        isVideo: isVideoItem(obj, resolvedUrl),
        rawCaption: obj?.caption || "",
        fileName: obj?.fileName || obj?.media?.fileName || "",
        fileSize: obj?.fileSize ?? obj?.media?.fileSize ?? null,
        caption:
          obj?.caption ||
          obj?.fileName ||
          obj?.title ||
          `${title} media ${normalized.length + 1}`,
      });
    }

    return normalized;
  }, [media, title]);

  const isOpen = activeIndex !== null && Boolean(items[activeIndex]);
  const activeItem = isOpen ? items[activeIndex] : null;

  useEffect(() => {
    if (!isOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setActiveIndex(null);
      } else if (event.key === "ArrowLeft") {
        setActiveIndex((prev) =>
          prev === null ? null : (prev - 1 + items.length) % items.length
        );
      } else if (event.key === "ArrowRight") {
        setActiveIndex((prev) =>
          prev === null ? null : (prev + 1) % items.length
        );
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, items.length]);

  const goPrev = () => {
    if (items.length <= 1) return;
    setActiveIndex((prev) =>
      prev === null ? 0 : (prev - 1 + items.length) % items.length
    );
  };

  const goNext = () => {
    if (items.length <= 1) return;
    setActiveIndex((prev) =>
      prev === null ? 0 : (prev + 1) % items.length
    );
  };

  return (
    <>
      <section
        className={`flex flex-col rounded-2xl border border-line bg-card p-4 shadow-sm ${className}`}
      >
        <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Images className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-ink">Media Gallery</h2>
          </div>
          <span className="rounded-full border border-line bg-soft px-2.5 py-0.5 font-mono text-[11px] font-semibold text-mute">
            {items.length}
          </span>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
          {items.length === 0 ? (
            <div className="grid grid-cols-3 gap-2.5 md:grid-cols-2">
              <div className="aspect-square overflow-hidden rounded-xl border border-line bg-soft">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={DEFAULT_UNIT_IMAGE}
                  alt={`${title} default preview`}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="col-span-2 flex items-center rounded-xl border border-dashed border-line bg-soft/50 px-3 py-2 text-xs text-mute md:col-span-1">
                No custom media uploaded yet.
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2.5 md:grid-cols-2">
              {items.map((item, idx) => {
                const isImageSelectMode = Boolean(onSelectImage && !item.isVideo);
                const isSelected = Boolean(
                  isImageSelectMode && selectedUrl && item.url === selectedUrl
                );

                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      if (isImageSelectMode) {
                        onSelectImage({ url: item.url, caption: item.caption });
                      } else {
                        setActiveIndex(idx);
                      }
                    }}
                    aria-label={
                      isImageSelectMode
                        ? `Show ${item.caption} as main image`
                        : `Preview ${item.caption}`
                    }
                    aria-pressed={isImageSelectMode ? isSelected : undefined}
                    className={`group relative aspect-square cursor-pointer overflow-hidden rounded-xl border bg-soft focus:outline-none focus:ring-2 focus:ring-primary ${
                      isSelected
                        ? "border-primary ring-2 ring-primary ring-offset-1"
                        : "border-line"
                    }`}
                  >
                    {item.isVideo ? (
                      <>
                        <video
                          src={item.url}
                          muted
                          playsInline
                          preload="metadata"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <span className="pointer-events-none absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur-xs">
                          <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                        </span>
                      </>
                    ) : (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={item.url}
                        alt={item.caption}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Lightbox Modal */}
      {isOpen && activeItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeItem.caption}
          onClick={() => setActiveIndex(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-slate-950 text-white shadow-2xl"
          >
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2">
                {activeItem.isVideo ? (
                  <Film className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                ) : (
                  <Images className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
                )}
                <p className="truncate text-xs font-semibold text-white/90 sm:text-sm">
                  {activeItem.caption}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[11px] text-white/80">
                  {activeIndex + 1} / {items.length}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveIndex(null)}
                  aria-label="Close media preview"
                  className="cursor-pointer rounded-lg p-1.5 text-white/75 transition hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Media Viewport */}
            <div className="relative flex min-h-[280px] flex-1 items-center justify-center bg-black p-2 sm:p-4">
              {activeItem.isVideo ? (
                <video
                  key={activeItem.url}
                  src={activeItem.url}
                  controls
                  autoPlay
                  playsInline
                  className="max-h-[72vh] w-full rounded-lg object-contain"
                />
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={activeItem.url}
                  alt={activeItem.caption}
                  className="max-h-[72vh] w-auto max-w-full rounded-lg object-contain"
                />
              )}

              {items.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Previous media"
                    className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/65 text-white transition hover:bg-black/90"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="Next media"
                    className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/65 text-white transition hover:bg-black/90"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

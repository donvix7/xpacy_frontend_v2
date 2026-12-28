"use client";

import { ExternalLink, Video } from "lucide-react";
import { parseVideoUrl } from "@/app/_lib/video-preview";

export default function VideoLinkPreview({ url = "", title = "Video preview" }) {
  const parsed = parseVideoUrl(url);

  if (!parsed.isValid) {
    return null;
  }

  const isPortraitEmbed =
    parsed.provider === "tiktok" || parsed.provider === "instagram";

  return (
    <div className="space-y-2.5">
      {parsed.embedUrl ? (
        <div
          className={`overflow-hidden rounded-xl border border-line bg-black ${
            isPortraitEmbed
              ? "mx-auto aspect-[9/16] max-h-[460px] w-full max-w-[340px]"
              : "aspect-video w-full"
          }`}
        >
          <iframe
            src={parsed.embedUrl}
            title={title}
            className="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
      ) : parsed.isDirectVideo ? (
        <div className="overflow-hidden rounded-xl border border-line bg-black">
          <video
            src={parsed.url}
            controls
            playsInline
            className="aspect-video w-full"
          />
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-xl border border-line bg-canvas/70 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Video className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink">External video link</p>
            <p className="truncate font-mono text-xs text-mute">{parsed.url}</p>
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <a
          href={parsed.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
        >
          Open video link
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}

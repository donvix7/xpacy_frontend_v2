import Link from "next/link";
import { Film, Layers, Pencil, Plus } from "lucide-react";
import DashboardGridItem from "@/app/_components/DashboardGridItems";
import EmptyState from "@/app/_components/EmptyState";
import MediaPreviewModalButton from "@/app/_components/MediaPreviewModalButton";
import DeleteMediaButton from "@/app/_components/DeleteMediaButton";
import SmartVideoPreview from "@/app/_components/SmartVideoPreview";
import {
  DEFAULT_UNIT_IMAGE,
  extractVideoUrlFromText,
  formatMediaDate,
  formatMediaFileSize,
  isVideoLinkAsset,
  resolveMediaUrl,
  resolvePropertyImage,
} from "@/app/_lib/media-url";

function getItemUrl(item) {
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

function getItemKind(item) {
  return String(
    item?.kind || item?.media?.kind || item?.type || ""
  ).toUpperCase();
}

function getItemMime(item) {
  return String(item?.mimeType || item?.media?.mimeType || "").toLowerCase();
}

function isVideoItem(item) {
  const mime = getItemMime(item);
  const kind = getItemKind(item);
  const url = getItemUrl(item);
  return (
    mime.startsWith("video/") ||
    kind === "VIDEO" ||
    /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url) ||
    isVideoLinkAsset(item)
  );
}

function isImageItem(item) {
  if (isVideoItem(item)) return false;
  const mime = getItemMime(item);
  const kind = getItemKind(item);
  const url = getItemUrl(item);
  return (
    mime.startsWith("image/") ||
    kind === "IMAGE" ||
    /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(url)
  );
}

function titleCase(value) {
  if (!value) return "Media";
  return String(value)
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function UnitMediaSection({
  media = [],
  propertyId = "",
  unitId = "",
  unitLabel = "this unit",
  baseHref = "",
  canManage = true,
  allowAdd = undefined,
}) {
  const canAdd = allowAdd ?? canManage;
  const rawList = Array.isArray(media) ? media : [];
  const seen = new Set();
  const items = [];
  for (const rawItem of rawList) {
    if (!rawItem) continue;
    const item =
      typeof rawItem === "string"
        ? {
            url: rawItem,
            kind: /\.(mp4|webm|mov|m4v|avi|mkv)(\?.*)?$/i.test(rawItem)
              ? "VIDEO"
              : "IMAGE",
          }
        : rawItem;
    if (typeof item !== "object") continue;
    const itemUrl = getItemUrl(item);
    const dedupeKey = String(
      item?.id || item?._id || item?.mediaId || itemUrl || ""
    ).trim();
    if (!dedupeKey || seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    items.push(item);
  }

  const returnTo =
    baseHref && unitId ? `${baseHref}/units/${encodeURIComponent(unitId)}` : "";
  const addHref = `/admin/add-new-media?propertyId=${encodeURIComponent(
    propertyId
  )}&unitId=${encodeURIComponent(unitId)}${
    returnTo ? `&returnTo=${encodeURIComponent(returnTo)}` : ""
  }`;

  const imageCount = items.filter(isImageItem).length;
  const videoCount = items.filter(isVideoItem).length;
  const otherCount = Math.max(0, items.length - imageCount - videoCount);
  const countParts = [
    imageCount > 0 ? `${imageCount} image${imageCount === 1 ? "" : "s"}` : "",
    videoCount > 0 ? `${videoCount} video${videoCount === 1 ? "" : "s"}` : "",
    otherCount > 0 ? `${otherCount} other` : "",
  ].filter(Boolean);

  return (
    <DashboardGridItem
      title={`Media (${items.length})`}
      viewAllLink={baseHref ? `${baseHref}/media` : undefined}
    >
      {items.length === 0 ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-mute">
              Showing default preview image · No custom media uploaded yet
            </p>
            {canAdd && propertyId && (
              <Link
                href={addHref}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary/90"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add media
              </Link>
            )}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="overflow-hidden rounded-xl border border-line bg-surface">
              <div className="relative aspect-16/10 w-full overflow-hidden bg-soft">
                <img
                  src={DEFAULT_UNIT_IMAGE}
                  alt={`${unitLabel} default preview`}
                  className="h-full w-full object-cover"
                />
                <span className="absolute left-2.5 top-2.5 rounded-full bg-slate-900/75 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
                  Default preview
                </span>
              </div>
              <div className="p-3">
                <p className="truncate text-xs font-semibold text-ink">
                  Default unit image
                </p>
                <p className="mt-0.5 text-[11px] text-mute">
                  {canAdd
                    ? `Upload custom photos, walkthrough videos, or floor plans for ${unitLabel}.`
                    : `No custom media uploaded for ${unitLabel} yet.`}
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-mute">
              {countParts.join(" · ") || `${items.length} media assets`}
            </p>
            {canAdd && propertyId && (
              <Link
                href={addHref}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary/90"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add media
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item, idx) => {
              const id = String(item?.id || item?._id || "").trim();
              const assetMediaId = String(
                item?.mediaId || item?.media?.id || item?.media?._id || id || ""
              ).trim();
              const itemUrl = getItemUrl(item);
              const captionVideoUrl = extractVideoUrlFromText(item?.caption || "");
              const isVid = isVideoItem(item);
              const isImg = isImageItem(item);
              const isVideoLink = isVideoLinkAsset(item);
              const itemKind = isVid ? "VIDEO" : (getItemKind(item) || "IMAGE");
              const itemMime = getItemMime(item);
              const displayMime = isVideoLink ? "video/url" : itemMime;
              const itemFileName = item?.fileName || item?.media?.fileName || "";
              const itemFileSize = item?.fileSize ?? item?.media?.fileSize ?? null;
              const createdAt = item?.createdAt || item?.created_at || "";
              const updatedAt = item?.updatedAt || item?.updated_at || "";
              const uploadedById = item?.uploadedById || "";
              const title =
                (itemFileName && !itemFileName.toLowerCase().startsWith("video-link.")
                  ? itemFileName
                  : "") ||
                (isVideoLink ? item?.title || "Video Link" : "") ||
                item?.caption ||
                item?.title ||
                `${unitLabel} media ${idx + 1}`;
              const effectivePreviewUrl = itemUrl || captionVideoUrl;
              const formattedDate = formatMediaDate(createdAt);
              const formattedSize = formatMediaFileSize(itemFileSize);
              const editHref =
                canManage && id && propertyId
                  ? `/admin/add-new-media?mediaId=${encodeURIComponent(id)}&propertyId=${encodeURIComponent(propertyId)}&unitId=${encodeURIComponent(unitId)}${returnTo ? `&returnTo=${encodeURIComponent(returnTo)}` : ""}`
                  : null;

              return (
                <article
                  key={id || assetMediaId || itemUrl || `unit-media-${idx}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-card transition-all duration-200 hover:border-primary/35 hover:shadow-md"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-soft">
                    {isImg && itemUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={itemUrl}
                        alt={title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : isVid && effectivePreviewUrl ? (
                      <>
                        <SmartVideoPreview
                          url={effectivePreviewUrl}
                          caption={item?.caption || ""}
                          fileName={itemFileName}
                          fileSize={itemFileSize}
                          title={title}
                          compact={false}
                          className="h-full w-full object-cover"
                        />
                        <span className="pointer-events-none absolute bottom-2.5 left-3 inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                          <Film className="h-3 w-3" aria-hidden="true" />
                          Video
                        </span>
                      </>
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-mute">
                        {isVid ? (
                          <Film className="h-9 w-9" aria-hidden="true" />
                        ) : (
                          <Layers className="h-9 w-9" aria-hidden="true" />
                        )}
                      </div>
                    )}

                    <span
                      className={`absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary shadow-sm ${
                        isVid ? "pointer-events-none" : ""
                      }`}
                    >
                      {titleCase(itemKind)}
                    </span>
                    {displayMime && (
                      <span
                        className={`absolute right-3 top-3 rounded-full bg-slate-900/75 px-2.5 py-0.5 font-mono text-[10px] font-medium text-white ${
                          isVid ? "pointer-events-none" : ""
                        }`}
                      >
                        {displayMime}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col gap-2 p-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink" title={title}>
                        {title}
                      </p>
                      {item?.caption && item.caption !== title && (
                        <p className="mt-0.5 line-clamp-1 text-xs text-mute">
                          {item.caption}
                        </p>
                      )}
                    </div>

                    {(formattedDate !== "—" || formattedSize !== "—") && (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-mute">
                        {formattedDate !== "—" && <span>{formattedDate}</span>}
                        {formattedDate !== "—" && formattedSize !== "—" && <span>·</span>}
                        {formattedSize !== "—" && (
                          <span className="font-mono">{formattedSize}</span>
                        )}
                      </div>
                    )}

                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5">
                      <div>
                        {effectivePreviewUrl && (
                          <MediaPreviewModalButton
                            url={effectivePreviewUrl}
                            title={title}
                            caption={item?.caption || ""}
                            kind={itemKind}
                            mimeType={displayMime}
                            fileName={itemFileName}
                            fileSize={itemFileSize}
                            createdAt={createdAt}
                            updatedAt={updatedAt}
                            mediaId={assetMediaId}
                            uploadedById={uploadedById}
                            variant="compact"
                            label="Preview"
                          />
                        )}
                      </div>

                      {canManage && (
                        <div className="flex items-center gap-1.5">
                          {editHref && (
                            <Link
                              href={editHref}
                              aria-label={`Edit ${title}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-line bg-card px-2 py-1 text-xs font-semibold text-ink transition-colors hover:border-primary hover:text-primary"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                            </Link>
                          )}
                          {id && (
                            <DeleteMediaButton
                              mediaId={id}
                              mediaTitle={title}
                              propertyId={propertyId || null}
                              variant="compact"
                            />
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </DashboardGridItem>
  );
}

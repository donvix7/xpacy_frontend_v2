import { SERVICES_URL } from "./constants.js";

export const DEFAULT_PROPERTY_IMAGE = "/carousel-photo01.png";
export const DEFAULT_UNIT_IMAGE = "/carousel-photo01.png";

function isInvalidImageString(value) {
  if (!value) return true;
  const normalized = value.trim().toLowerCase();
  return (
    !normalized ||
    normalized === "null" ||
    normalized === "undefined" ||
    normalized.startsWith("[object ")
  );
}

function isVideoMediaItem(item) {
  if (!item) return false;
  if (typeof item === "string") {
    return /\.(mp4|mov|webm|m4v|avi|mkv)(\?|#|$)/i.test(item);
  }
  const kind = String(
    item.kind || item.mediaType || item?.media?.kind || item?.media?.mediaType || ""
  ).toUpperCase();
  if (kind === "VIDEO") return true;
  const mime = String(
    item.mimeType ||
      item.mime_type ||
      item?.media?.mimeType ||
      item?.media?.mime_type ||
      ""
  ).toLowerCase();
  if (mime.startsWith("video/")) return true;
  const url = String(
    item.url ||
      item.image_url ||
      item.fileName ||
      item?.media?.url ||
      item?.media?.image_url ||
      item?.media?.fileName ||
      ""
  );
  return /\.(mp4|mov|webm|m4v|avi|mkv)(\?|#|$)/i.test(url);
}

/**
 * Resolve a property, unit, or listing image reference into a displayable URL,
 * returning `fallback` when empty or invalid.
 */
export function resolvePropertyImage(rawImage, fallback = DEFAULT_PROPERTY_IMAGE) {
  const candidate =
    typeof rawImage === "string"
      ? rawImage
      : rawImage?.url ||
        rawImage?.image_url ||
        rawImage?.src ||
        rawImage?.media?.url ||
        rawImage?.media?.image_url ||
        rawImage?.media?.src ||
        "";
  const value = String(candidate || "").trim();
  if (isInvalidImageString(value)) return fallback;
  if (/^(https?:\/\/|blob:|data:)/i.test(value) || value.startsWith("//")) {
    return resolveMediaUrl(value);
  }
  if (value.startsWith("/")) {
    if (value.startsWith("/media/")) {
      return resolveMediaUrl(value);
    }
    return value;
  }
  if (value.startsWith("media/")) {
    return resolveMediaUrl(`/${value}`);
  }
  return `https://app.xpacy.com/src/upload/properties/${value}`;
}

/**
 * Extract the best thumbnail image URL for a property, unit, or listing entity,
 * skipping video-only media items and falling back to `fallback`.
 */
export function getEntityImageUrl(entity, fallback = DEFAULT_PROPERTY_IMAGE) {
  if (!entity || typeof entity !== "object") return fallback;

  const mediaList = Array.isArray(entity.media) ? entity.media : [];
  for (const item of mediaList) {
    if (isVideoMediaItem(item)) continue;
    const resolved = resolvePropertyImage(item, "");
    if (resolved) return resolved;
  }

  const unitMediaList = Array.isArray(entity?.unit?.media) ? entity.unit.media : [];
  for (const item of unitMediaList) {
    if (isVideoMediaItem(item)) continue;
    const resolved = resolvePropertyImage(item, "");
    if (resolved) return resolved;
  }

  const directCandidates = [
    entity.coverImage,
    entity.cover_image,
    entity.image,
    entity.image_url,
    ...(Array.isArray(entity.images) ? entity.images : []),
  ];
  for (const candidate of directCandidates) {
    if (isVideoMediaItem(candidate)) continue;
    const resolved = resolvePropertyImage(candidate, "");
    if (resolved) return resolved;
  }

  return fallback;
}

/**
 * Resolve a relative backend media path (e.g. "/media/file.mp4") into an
 * absolute URL targeting the API media host while keeping external, blob, and
 * data URLs untouched.
 */
export function resolveMediaUrl(rawUrl) {
  const value = String(rawUrl || "").trim();
  if (!value) return "";
  if (/^(https?:\/\/|blob:|data:)/i.test(value)) {
    return value;
  }
  if (value.startsWith("//")) {
    return `https:${value}`;
  }
  const base = String(SERVICES_URL || "https://services.xpacy.com").replace(/\/+$/, "");
  if (value.startsWith("/")) {
    return `${base}${value}`;
  }
  return `${base}/${value}`;
}

export function formatMediaFileSize(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return "—";
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatMediaDate(value, { withTime = false } = {}) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  if (withTime) {
    return date.toLocaleString("en-NG", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  return date.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

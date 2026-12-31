import { Check } from "lucide-react";

const PRESET_AMENITY_LABELS = {
  parking: "Parking",
  security: "24/7 Security",
  powerbackup: "Power Backup",
  wifi: "Wi-Fi",
  airconditioning: "Air Conditioning",
  swimmingpool: "Swimming Pool",
  gym: "Gym",
  watersupply: "Water Supply",
};

function toTitleCase(value) {
  return String(value || "")
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatAmenityKey(rawKey) {
  const key = String(rawKey || "").trim();
  if (!key) return "";
  const lookup = key.replace(/[^a-z0-9]/gi, "").toLowerCase();
  if (PRESET_AMENITY_LABELS[lookup]) {
    return PRESET_AMENITY_LABELS[lookup];
  }
  // Preserve human-entered labels that already contain spaces, slashes, or hyphens
  if (/[\s/\-]/.test(key)) {
    return key.charAt(0).toUpperCase() + key.slice(1);
  }
  return toTitleCase(key);
}

export function formatListingAmenities(amenities) {
  if (!amenities) return [];

  const rawItems = [];

  if (Array.isArray(amenities)) {
    for (const item of amenities) {
      if (item == null || item === false) continue;
      if (typeof item === "string" || typeof item === "number") {
        const label = formatAmenityKey(item);
        if (label) rawItems.push(label);
      } else if (typeof item === "object") {
        const text = item.name || item.label || item.title || "";
        const label = formatAmenityKey(text);
        if (label) rawItems.push(label);
      }
    }
  } else if (typeof amenities === "object") {
    for (const [key, value] of Object.entries(amenities)) {
      if (value === false || value == null || value === "") continue;
      const baseLabel = formatAmenityKey(key);
      if (!baseLabel) continue;
      if (typeof value === "string") {
        const trimmed = value.trim();
        if (
          !trimmed ||
          trimmed.toLowerCase() === "false" ||
          trimmed.toLowerCase() === "no"
        ) {
          continue;
        }
        rawItems.push(
          trimmed.toLowerCase() === "true" || trimmed.toLowerCase() === "yes"
            ? baseLabel
            : `${baseLabel}: ${trimmed}`
        );
      } else if (typeof value === "number") {
        rawItems.push(value === 0 ? "" : `${baseLabel}: ${value}`);
      } else {
        rawItems.push(baseLabel);
      }
    }
  } else if (typeof amenities === "string") {
    for (const part of amenities.split(",")) {
      const label = formatAmenityKey(part);
      if (label) rawItems.push(label);
    }
  }

  const seen = new Set();
  const result = [];
  for (const label of rawItems) {
    const clean = String(label || "").trim();
    if (!clean) continue;
    const dedupeKey = clean.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    result.push(clean);
  }
  return result;
}

export default function ListingAmenitiesGrid({ amenities, compact = false }) {
  const items = formatListingAmenities(amenities);
  if (items.length === 0) return null;

  return (
    <ul
      className={
        compact
          ? "grid grid-cols-2 gap-2"
          : "grid grid-cols-2 gap-3 sm:grid-cols-4"
      }
    >
      {items.map((label, idx) => (
        <li
          key={`${label}-${idx}`}
          className="flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/10 px-3 py-2.5 text-xs font-medium text-primary"
        >
          <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded border border-primary bg-primary text-white">
            <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
          </span>
          <span className="min-w-0 truncate" title={label}>
            {label}
          </span>
        </li>
      ))}
    </ul>
  );
}

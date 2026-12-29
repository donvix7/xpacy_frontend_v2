export function toNotificationList(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.notifications)) return payload.notifications;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.notifications)) return payload.data.notifications;
  if (Array.isArray(payload?.data?.items)) return payload.data.items;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  return [];
}

export function isNotificationRead(notification) {
  if (!notification) return false;
  return !!(
    notification.readAt ||
    notification.read_at ||
    String(notification.deliveryStatus || "").toUpperCase() === "READ" ||
    notification.isRead === true ||
    notification.is_read === true ||
    notification.read === true ||
    String(notification.status || "").toUpperCase() === "READ"
  );
}

const CHANNEL_META = {
  IN_APP: {
    key: "IN_APP",
    label: "In-App",
    iconWrap: "bg-primary/10 text-primary",
    badge: "border-primary/20 bg-primary/5 text-primary",
  },
  EMAIL: {
    key: "EMAIL",
    label: "Email",
    iconWrap: "bg-blue-50 text-blue-600",
    badge: "border-blue-200 bg-blue-50 text-blue-700",
  },
  SMS: {
    key: "SMS",
    label: "SMS",
    iconWrap: "bg-teal-50 text-teal-600",
    badge: "border-teal-200 bg-teal-50 text-teal-700",
  },
  PUSH: {
    key: "PUSH",
    label: "Push",
    iconWrap: "bg-violet-50 text-violet-600",
    badge: "border-violet-200 bg-violet-50 text-violet-700",
  },
};

export function getNotificationChannel(notification) {
  const raw = String(
    notification?.channel || notification?.notification_type || ""
  )
    .trim()
    .toUpperCase();
  if (CHANNEL_META[raw]) return CHANNEL_META[raw];
  if (!raw) return CHANNEL_META.IN_APP;
  const label = raw
    .toLowerCase()
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
  return {
    key: raw,
    label,
    iconWrap: "bg-gray-100 text-gray-600",
    badge: "border-gray-200 bg-gray-50 text-gray-700",
  };
}

const PRIORITY_META = {
  URGENT: {
    key: "URGENT",
    label: "Urgent",
    description: "Urgent — immediate attention",
    badge: "border-red-200 bg-red-50 text-red-700",
    iconTint: "border border-red-200 bg-red-100 text-red-600",
    cardUnread:
      "border-red-300 border-l-4 border-l-red-600 bg-red-50/80 hover:bg-red-50",
    cardRead:
      "border-red-200/80 border-l-4 border-l-red-400 bg-red-50/40 hover:bg-red-50/65",
    swatch: "border-red-200 bg-red-100",
    dot: "bg-red-500",
  },
  HIGH: {
    key: "HIGH",
    label: "High",
    description: "High — important update",
    badge: "border-amber-200 bg-amber-50 text-amber-700",
    iconTint: "border border-amber-200 bg-amber-100 text-amber-600",
    cardUnread:
      "border-amber-300 border-l-4 border-l-amber-500 bg-amber-50/80 hover:bg-amber-50",
    cardRead:
      "border-amber-200/80 border-l-4 border-l-amber-400 bg-amber-50/40 hover:bg-amber-50/65",
    swatch: "border-amber-200 bg-amber-100",
    dot: "bg-amber-500",
  },
  NORMAL: {
    key: "NORMAL",
    label: "Normal",
    description: "Normal — standard notification",
    badge: "border-gray-200 bg-gray-50 text-gray-600",
    iconTint: "border border-blue-200 bg-blue-100 text-blue-600",
    cardUnread:
      "border-blue-300 border-l-4 border-l-blue-600 bg-blue-50/75 hover:bg-blue-50",
    cardRead:
      "border-blue-200/75 border-l-4 border-l-blue-400 bg-blue-50/35 hover:bg-blue-50/60",
    swatch: "border-blue-200 bg-blue-100",
    dot: "bg-blue-500",
  },
  LOW: {
    key: "LOW",
    label: "Low",
    description: "Low — informational",
    badge: "border-teal-200 bg-teal-50 text-teal-700",
    iconTint: "border border-teal-200 bg-teal-100 text-teal-600",
    swatch: "border-teal-200 bg-teal-100",
    dot: "bg-teal-500",
  },
};

export const READ_NOTIFICATION_CARD_TONE =
  "border-slate-200/80 border-l-4 border-l-slate-300 bg-slate-50/75 hover:bg-slate-100/75";

export const READ_NOTIFICATION_ICON_TINT =
  "border border-slate-200 bg-slate-100 text-slate-500";

export const READ_NOTIFICATION_LEGEND_ITEM = {
  key: "READ",
  kind: "status",
  label: "Read",
  description: "Read — already viewed",
  swatch: "border-slate-200 bg-slate-100",
  dot: "bg-slate-400",
};

export const NOTIFICATION_PRIORITY_LEGEND = [
  PRIORITY_META.URGENT,
  PRIORITY_META.HIGH,
  PRIORITY_META.NORMAL,
  PRIORITY_META.LOW,
  READ_NOTIFICATION_LEGEND_ITEM,
];

export function getNotificationPriority(notification) {
  const raw = String(notification?.priority || "").trim().toUpperCase();
  return PRIORITY_META[raw] || null;
}

const DELIVERY_STATUS_META = {
  READ: {
    key: "READ",
    label: "Read",
    badge: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  DELIVERED: {
    key: "DELIVERED",
    label: "Delivered",
    badge: "border-sky-200 bg-sky-50 text-sky-700",
  },
  SENT: {
    key: "SENT",
    label: "Sent",
    badge: "border-indigo-200 bg-indigo-50 text-indigo-700",
  },
  PENDING: {
    key: "PENDING",
    label: "Pending",
    badge: "border-amber-200 bg-amber-50 text-amber-700",
  },
  FAILED: {
    key: "FAILED",
    label: "Failed",
    badge: "border-red-200 bg-red-50 text-red-700",
  },
};

export function getNotificationDeliveryStatus(notification) {
  const raw = String(notification?.deliveryStatus || "").trim().toUpperCase();
  if (!raw) return null;
  if (DELIVERY_STATUS_META[raw]) return DELIVERY_STATUS_META[raw];
  const label = raw.charAt(0) + raw.slice(1).toLowerCase().replace(/_/g, " ");
  return {
    key: raw,
    label,
    badge: "border-gray-200 bg-gray-50 text-gray-600",
  };
}

export function parseNotificationDate(raw) {
  if (!raw) return null;
  const date = raw instanceof Date ? raw : new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatNotificationTimestamp(raw) {
  const date = parseNotificationDate(raw);
  if (!date) return "";
  try {
    const dayPart = date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const timePart = date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
    return `${dayPart} · ${timePart}`;
  } catch {
    return "";
  }
}

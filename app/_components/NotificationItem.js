"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { formatDistanceToNow } from "date-fns";
import {
  AtSign,
  Bell,
  CalendarClock,
  Check,
  CheckCheck,
  Clock,
  Loader2,
  Mail,
  Megaphone,
  Smartphone,
} from "lucide-react";
import { markNotificationRead } from "@/app/_lib/action";
import {
  READ_NOTIFICATION_ICON_TINT,
  formatNotificationTimestamp,
  getNotificationChannel,
  getNotificationDeliveryStatus,
  getNotificationPriority,
  isNotificationRead,
  parseNotificationDate,
} from "@/app/_lib/notification-utils";

function ChannelIcon({ channelKey, className = "h-4.5 w-4.5" }) {
  switch (channelKey) {
    case "EMAIL":
      return <AtSign className={className} aria-hidden="true" />;
    case "SMS":
      return <Mail className={className} aria-hidden="true" />;
    case "PUSH":
      return <Bell className={className} aria-hidden="true" />;
    case "IN_APP":
    default:
      return <Smartphone className={className} aria-hidden="true" />;
  }
}

function formatDataValue(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

export default function NotificationItem({
  notification,
  compact = false,
  onMarkedRead,
}) {
  const router = useRouter();
  const initialIsRead = isNotificationRead(notification);
  const [isRead, setIsRead] = useState(initialIsRead);
  const [marking, setMarking] = useState(false);

  useEffect(() => {
    setIsRead(initialIsRead);
  }, [initialIsRead]);

  const notificationId =
    notification?.id || notification?.notificationId || notification?._id;

  const channel = getNotificationChannel(notification);
  const priority = getNotificationPriority(notification);
  const deliveryStatus = getNotificationDeliveryStatus(notification);

  const createdRaw =
    notification?.createdAt ||
    notification?.created_at ||
    notification?.sentAt ||
    notification?.date;
  const createdDate = parseNotificationDate(createdRaw);
  const relativeTime = createdDate
    ? formatDistanceToNow(createdDate, { addSuffix: true })
    : "";
  const exactCreated = formatNotificationTimestamp(createdRaw);
  const exactRead = formatNotificationTimestamp(
    notification?.readAt || notification?.read_at
  );
  const exactDelivered = formatNotificationTimestamp(notification?.deliveredAt);
  const exactScheduled = formatNotificationTimestamp(notification?.scheduledAt);
  const exactExpires = formatNotificationTimestamp(notification?.expiresAt);

  const title =
    notification?.title ||
    notification?.notification_type ||
    notification?.type ||
    channel.label ||
    "Notification";
  const message = notification?.message || notification?.body || "";

  const isBroadcast = notification?.broadcast === true;
  const showPriority =
    priority &&
    (!compact || priority.key === "URGENT" || priority.key === "HIGH");
  const showDeliveryBadge =
    deliveryStatus && deliveryStatus.key !== "READ" && !isRead;

  const dataEntries =
    !compact &&
    notification?.data &&
    typeof notification.data === "object" &&
    !Array.isArray(notification.data)
      ? Object.entries(notification.data)
          .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== "")
          .slice(0, 4)
      : [];

  const handleMarkRead = async () => {
    if (!notificationId || marking || isRead) return;
    setMarking(true);
    setIsRead(true);
    try {
      const result = await markNotificationRead(notificationId);
      if (!result?.success) {
        setIsRead(false);
        toast.error(
          result?.message || "Failed to mark notification as read."
        );
        return;
      }
      onMarkedRead?.(String(notificationId));
      toast.success(result.message || "Notification marked as read.");
      router.refresh();
    } catch (error) {
      setIsRead(false);
      toast.error(
        error?.message || "Failed to mark notification as read."
      );
    } finally {
      setMarking(false);
    }
  };

  const iconTone = isRead
    ? READ_NOTIFICATION_ICON_TINT
    : priority?.iconTint || "border border-blue-200 bg-blue-100 text-blue-600";

  return (
    <li
      className={`group rounded-xl border bg-white transition-all ${
        isRead
          ? "border-gray-200/80 hover:border-gray-300"
          : "border-gray-200 shadow-xs hover:border-gray-300"
      } ${compact ? "p-3.5" : "p-4 sm:p-5"}`}
    >
      <div className="flex items-start gap-3.5">
        {/* Channel Icon */}
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${iconTone}`}
        >
          
            {isBroadcast ? (
                    <Megaphone className="h-5 w-5" aria-hidden="true" />
                ) : <ChannelIcon channelKey={channel.key} />}
        </div>

        {/* Main Content */}
        <div className="min-w-0 flex-1 space-y-2">
          {/* Header row */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  className={`text-[14.5px] leading-snug ${
                    isRead
                      ? "font-medium text-ink/90"
                      : "font-semibold text-ink"
                  }`}
                >
                  {title}
                </h3>

             

              </div>
            </div>

            {/* Right: relative time + read check */}
            <div className="flex shrink-0 items-center gap-2">
              {relativeTime ? (
                <time
                  dateTime={createdDate ? createdDate.toISOString() : undefined}
                  title={exactCreated || undefined}
                  className="text-[11.5px] font-medium text-gray-500 tabular-nums"
                >
                  {relativeTime}
                </time>
              ) : null}
              <span
                title={isRead ? "Read" : "Unread"}
                className="inline-flex items-center"
              >
                {isRead ? (
                  <CheckCheck
                    className="h-4 w-4 text-emerald-600"
                    aria-label="Read"
                  />
                ) : (
                  <Check
                    className="h-4 w-4 text-gray-400"
                    aria-label="Unread"
                  />
                )}
              </span>
            </div>
          </div>

          {/* Message */}
          {message ? (
            <p
              className={`text-[13.5px] leading-relaxed text-gray-600 ${
                compact ? "line-clamp-2" : ""
              }`}
            >
              {message}
            </p>
          ) : null}

          {/* Optional extra data chips */}
          {dataEntries.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {dataEntries.map(([key, value]) => (
                <span
                  key={key}
                  className="inline-flex max-w-full items-center gap-1 rounded-md border border-gray-200 bg-gray-50 px-2 py-0.5 text-[11px] text-gray-600"
                >
                  <span className="font-semibold text-gray-700">{key}:</span>
                  <span className="truncate">{formatDataValue(value)}</span>
                </span>
              ))}
            </div>
          ) : null}

          {/* Compact Mark as read action */}
          {!isRead && notificationId ? (
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={handleMarkRead}
                disabled={marking}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-[11.5px] font-medium text-ink shadow-xs transition-colors hover:border-gray-300 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {marking ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Check
                    className="h-3.5 w-3.5 text-gray-500"
                    aria-hidden="true"
                  />
                )}
                <span>{marking ? "Marking..." : "Mark as read"}</span>
              </button>
            </div>
          ) : null}

        </div>
      </div>
    </li>
  );
}

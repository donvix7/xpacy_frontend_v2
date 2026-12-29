import { toNotificationList } from "../_lib/notification-utils";
import NotificationsListClient from "./NotificationsListClient";

export default async function NotificationList({
  notifications,
  limit,
  showFilters = true,
  compact = false,
}) {
  const list = toNotificationList(notifications);
  const items = typeof limit === "number" ? list.slice(0, limit) : list;
  const isLimited = typeof limit === "number";

  return (
    <NotificationsListClient
      notifications={items}
      showFilters={showFilters && !isLimited}
      compact={compact || isLimited}
      emptyMessage="Oops!... You do not have any notification yet."
    />
  );
}

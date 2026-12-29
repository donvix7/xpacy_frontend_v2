import { cookies } from "next/headers";
import { getNotifications } from "../_lib/data-services";
import { toNotificationList } from "../_lib/notification-utils";
import NotificationsListClient from "./NotificationsListClient";

export default async function AdminNotificationList({
  notifications: initialNotifications,
  showFilters = true,
  compact = false,
}) {
  let notifications = initialNotifications;
  if (!notifications) {
    const cookieStore = await cookies();
    const token = cookieStore.get("token");
    notifications = await getNotifications(token);
  }

  return (
    <NotificationsListClient
      notifications={toNotificationList(notifications)}
      showFilters={showFilters}
      compact={compact}
      emptyMessage="No notifications yet."
    />
  );
}

"use client";

import NotificationItem from "./NotificationItem";

export default function MobileNotificationItem({ notification }) {
  return (
    <div className="lg:hidden">
      <ul className="list-none">
        <NotificationItem notification={notification} />
      </ul>
    </div>
  );
}

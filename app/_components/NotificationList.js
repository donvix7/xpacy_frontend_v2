
import NotificationItem from "./NotificationItem";
import EmptyState from "./EmptyState";

export default async function NotificationList({ notifications, limit }) {
    const list = Array.isArray(notifications) ? notifications : [];
    if (list.length <= 0) {
        return (
            <EmptyState message={"Oops!... You do not have any notification yet."} />
        );
    }
    const items = typeof limit === "number" ? list.slice(0, limit) : list;
    return (
        <ul className="flex flex-col gap-6 ">
            {items.map((notification, index) => (
                <NotificationItem
                    notification={notification}
                    key={notification?.id || notification?._id || index}
                />
            ))}
        </ul>
    );
}
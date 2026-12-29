import { formatDistanceToNow } from "date-fns";
import { FaHeart } from "react-icons/fa6";
import {
    IoCalendarOutline,
    IoCardOutline,
    IoNotificationsOutline,
} from "react-icons/io5";

export default function NotificationItem({ notification }) {
    const rawDate =
        notification?.createdAt ||
        notification?.date ||
        notification?.created_at ||
        notification?.sentAt;
    const parsedDate = rawDate ? new Date(rawDate) : null;
    const timeLabel =
        parsedDate && !Number.isNaN(parsedDate.getTime())
            ? formatDistanceToNow(parsedDate, { addSuffix: true })
            : "";

    const heading =
        notification?.title ||
        notification?.notification_type ||
        notification?.type ||
        notification?.channel ||
        "Notification";
    const body = notification?.message || notification?.body || "";
    const legacyType = notification?.notification_type;

    let icon = <IoNotificationsOutline />;
    if (legacyType === "Properties") icon = <FaHeart />;
    else if (legacyType === "Payment" || legacyType === "Payments") {
        icon = <IoCardOutline />;
    } else if (legacyType === "Service Request") {
        icon = <IoCalendarOutline />;
    }

    return (
        <li className="grid grid-cols-[24px_1fr] gap-x-5 gap-y-4 p-4 border border-primary-100 bg-white rounded-lg">
            <span className="row-[1/-3] place-content-center text-2xl text-primary">
                {icon}
            </span>

            <p className="flex items-center justify-between gap-3">
                <span className="text-sm text-black font-mono">{heading}</span>
                {timeLabel ? (
                    <span className="shrink-0 text-xs text-primary-700 font-mono">
                        {timeLabel}
                    </span>
                ) : null}
            </p>
            <p className="text-xs text-gray-800 font-mono col-[2/3]">{body}</p>
        </li>
    );
}
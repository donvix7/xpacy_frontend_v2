import { BsBuildings } from "react-icons/bs";
import { formatDistanceToNow, format } from "date-fns";
import { GiReceiveMoney } from "react-icons/gi";
import { IoCalendarOutline, IoNotificationsOutline } from "react-icons/io5";

export default function MobileNotificationItem({ notification }) {
    const rawDate =
        notification?.createdAt ||
        notification?.date ||
        notification?.created_at ||
        notification?.sentAt;
    const parsedDate = rawDate ? new Date(rawDate) : null;
    const timeLabel =
        parsedDate && !Number.isNaN(parsedDate.getTime())
            ? `${formatDistanceToNow(parsedDate)} ago at ${format(parsedDate, "hh:mm a")}`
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
    let iconBg = "bg-primary-100";
    if (legacyType === "Properties") {
        icon = <BsBuildings />;
        iconBg = "bg-secondary-100";
    } else if (legacyType === "Payments" || legacyType === "Payment") {
        icon = <GiReceiveMoney />;
        iconBg = "bg-[#C3E5C4]";
    } else if (legacyType === "Service Request") {
        icon = <IoCalendarOutline />;
        iconBg = "bg-primary-100";
    }

    return (
        <div className="grid lg:hidden grid-cols-[38px_1fr] grid-rows-[28px_1fr_1fr] p-4 border border-primary-100 bg-white rounded-lg text-sm font-mono gap-2">
            <span
                className={`row-span-full text-base w-6 h-6 text-primary ${iconBg} rounded-full flex items-center justify-center`}
            >
                {icon}
            </span>
            <span className="place-content-center">{heading}</span>
            <span>{body}</span>
            {timeLabel ? (
                <span className="text-neutral-600">{timeLabel}</span>
            ) : null}
        </div>
    );
}
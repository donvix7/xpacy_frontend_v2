"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { BsBuildings } from "react-icons/bs";
import { formatDistanceToNow, format } from "date-fns";
import { Check, CheckCheck, Loader2 } from "lucide-react";
import { GiReceiveMoney } from "react-icons/gi";
import { IoCalendarOutline, IoNotificationsOutline } from "react-icons/io5";
import { markNotificationRead } from "@/app/_lib/action";

function checkIsRead(notification) {
    return !!(
        notification?.readAt ||
        notification?.read_at ||
        notification?.isRead === true ||
        notification?.is_read === true ||
        notification?.read === true ||
        String(notification?.status || "").toUpperCase() === "READ"
    );
}

export default function MobileNotificationItem({ notification }) {
    const router = useRouter();
    const initialIsRead = checkIsRead(notification);
    const [isRead, setIsRead] = useState(initialIsRead);
    const [marking, setMarking] = useState(false);

    useEffect(() => {
        setIsRead(initialIsRead);
    }, [initialIsRead]);

    const notificationId = notification?.id || notification?._id;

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

    return (
        <div className="grid lg:hidden grid-cols-[38px_1fr] p-4 border border-primary-100 bg-white rounded-lg text-sm font-mono gap-2">
            <span
                className={`row-span-full text-base w-6 h-6 text-primary ${iconBg} rounded-full flex items-center justify-center`}
            >
                {icon}
            </span>
            <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate">{heading}</span>
                <span
                    title={isRead ? "Read" : "Unread"}
                    className="inline-flex shrink-0 items-center"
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
            <span>{body}</span>
            <div className="flex flex-wrap items-center justify-between gap-2">
                {timeLabel ? (
                    <span className="text-neutral-600">{timeLabel}</span>
                ) : (
                    <span />
                )}
                {!isRead && notificationId ? (
                    <button
                        type="button"
                        onClick={handleMarkRead}
                        disabled={marking}
                        className="inline-flex items-center gap-1 rounded-md border border-gray-200 bg-gray-50 px-2 py-1 text-xs font-medium text-ink transition-colors hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {marking ? (
                            <Loader2
                                className="h-3 w-3 animate-spin"
                                aria-hidden="true"
                            />
                        ) : (
                            <Check
                                className="h-3 w-3 text-gray-500"
                                aria-hidden="true"
                            />
                        )}
                        <span>{marking ? "Marking..." : "Mark as read"}</span>
                    </button>
                ) : null}
            </div>
        </div>
    );
}
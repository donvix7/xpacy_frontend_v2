"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { formatDistanceToNow } from "date-fns";
import { Check, CheckCheck, Loader2 } from "lucide-react";
import { FaHeart } from "react-icons/fa6";
import {
    IoCalendarOutline,
    IoCardOutline,
    IoNotificationsOutline,
} from "react-icons/io5";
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

export default function NotificationItem({ notification }) {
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
        <li className="grid grid-cols-[24px_1fr] gap-x-5 gap-y-3 p-4 border border-primary-100 bg-white rounded-lg">
            <span className="row-[1/-3] place-content-center text-2xl text-primary">
                {icon}
            </span>

            <p className="flex items-center justify-between gap-3">
                <span className="text-sm text-black font-mono">{heading}</span>
                <span className="flex shrink-0 items-center gap-2">
                    {timeLabel ? (
                        <span className="text-xs text-primary-700 font-mono">
                            {timeLabel}
                        </span>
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
                </span>
            </p>
            <p className="text-xs text-gray-800 font-mono col-[2/3]">{body}</p>
            {!isRead && notificationId ? (
                <div className="col-[2/3] flex justify-end">
                    <button
                        type="button"
                        onClick={handleMarkRead}
                        disabled={marking}
                        className="inline-flex items-center gap-1.5 rounded-md border border-gray-200 bg-gray-50 px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-60"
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
        </li>
    );
}
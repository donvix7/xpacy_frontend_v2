import AdminNotificationList from "@/app/_components/AdminNotificationList";
import MarkAllNotificationsReadButton from "@/app/_components/MarkAllNotificationsReadButton";
import DashboardGridItem from "@/app/_components/DashboardGridItems";
import AdminNotificationsSummary from "@/app/_components/AdminNotificationsSummary";
import {
    getNotifications,
    getUnreadNotificationsCount,
} from "@/app/_lib/data-services";
import { cookies } from "next/headers";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import { getSettledErrorMessages } from "@/app/_lib/api-error";
import {
    isNotificationRead,
    toNotificationList,
} from "@/app/_lib/notification-utils";

export default async function Page() {
    const cookieStore = await cookies();
    const token = cookieStore.get("token");
    const results = await Promise.allSettled([
        getNotifications(token),
        getUnreadNotificationsCount(token),
    ]);
    const dataErrorMessages = getSettledErrorMessages(results.slice(0, 1));
    const notifications =
        results[0].status === "fulfilled" ? results[0].value || [] : [];
    const list = toNotificationList(notifications);
    const unreadCount =
        results[1].status === "fulfilled" && typeof results[1].value === "number"
            ? results[1].value
            : list.filter((n) => !isNotificationRead(n)).length;

    return (
        <div className="p-2 flex flex-col gap-8">
            {dataErrorMessages.length > 0 ? (
                <DataErrorNotice messages={dataErrorMessages} />
            ) : null}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-2">
                <p className="lg:text-4xl text-[28px] text-primary font-bold capitalize">
                    Notifications
                </p>
                <MarkAllNotificationsReadButton
                    unreadCount={unreadCount}
                    variant="surface"
                />
            </div>
            <DashboardGridItem title={"Notifications Overview"}>
                <AdminNotificationsSummary
                    notifications={notifications}
                    unreadCount={unreadCount}
                />
            </DashboardGridItem>

            <DashboardGridItem title={"All Notifications"}>
                <AdminNotificationList notifications={notifications} />
            </DashboardGridItem>
        </div>
    );
}

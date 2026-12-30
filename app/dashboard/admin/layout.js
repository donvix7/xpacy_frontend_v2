import DashboardSidebarShell from "@/app/_components/DashboardSidebarShell";
import SidebarHeader from "@/app/_components/SidebarHeader";
import { getUnreadNotificationsCount } from "@/app/_lib/data-services";

export default async function Layout({ children }) {
    const unreadNotificationsCount = await getUnreadNotificationsCount();

    return (
        <DashboardSidebarShell
            role="admin"
            unreadNotificationsCount={unreadNotificationsCount}
            header={
                <SidebarHeader
                    role="admin"
                    unreadNotificationsCount={unreadNotificationsCount}
                />
            }
        >
            {children}
        </DashboardSidebarShell>
    );
}

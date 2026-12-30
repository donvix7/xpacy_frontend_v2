import { cookies } from "next/headers";
import DashboardSidebarShell from "@/app/_components/DashboardSidebarShell";
import SidebarHeader from "@/app/_components/SidebarHeader";
import { getUnreadNotificationsCount } from "@/app/_lib/data-services";

export default async function Layout({ children }) {
    const [cookieStore, unreadNotificationsCount] = await Promise.all([
        cookies(),
        getUnreadNotificationsCount(),
    ]);
    const isOrganizationAdmin = cookieStore.get("organizationAdmin")?.value === "1";

    return (
        <DashboardSidebarShell
            role="property-owner"
            isOrganizationAdmin={isOrganizationAdmin}
            unreadNotificationsCount={unreadNotificationsCount}
            header={
                <SidebarHeader
                    role="property-owner"
                    isOrganizationAdmin={isOrganizationAdmin}
                    unreadNotificationsCount={unreadNotificationsCount}
                />
            }
        >
            {children}
        </DashboardSidebarShell>
    );
}

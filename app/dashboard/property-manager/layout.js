import DashboardSidebarShell from "@/app/_components/DashboardSidebarShell";
import SidebarHeader from "@/app/_components/SidebarHeader";
import PropertyManagerTourGuide from "@/app/_components/PropertyManagerTourGuide";
import { getUnreadNotificationsCount } from "@/app/_lib/data-services";

export default async function Layout({ children }) {
    const unreadNotificationsCount = await getUnreadNotificationsCount();

    return (
        <>
            <DashboardSidebarShell
                role="property-manager"
                unreadNotificationsCount={unreadNotificationsCount}
                header={
                    <SidebarHeader
                        role="property-manager"
                        unreadNotificationsCount={unreadNotificationsCount}
                    />
                }
            >
                {children}
            </DashboardSidebarShell>
            <PropertyManagerTourGuide />
        </>
    );
}

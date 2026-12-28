import DashboardSidebarShell from "@/app/_components/DashboardSidebarShell";
import SidebarHeader from "@/app/_components/SidebarHeader";
import PropertyManagerTourGuide from "@/app/_components/PropertyManagerTourGuide";

export default function Layout({ children }) {
    return (
        <>
            <DashboardSidebarShell
                role="property-manager"
                header={<SidebarHeader role="property-manager" />}
            >
                {children}
            </DashboardSidebarShell>
            <PropertyManagerTourGuide />
        </>
    );
}

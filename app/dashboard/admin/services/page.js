import PropertyOwnerServicesTable from "@/app/_components/PropertyOwnerServicesTable";
import DashboardGridItem from "@/app/_components/DashboardGridItems";
import ServicesOverviewWrapper from "@/app/_components/ServicesOverviewWrapper";
import { getAdminServices, getAdminServiceProviders } from "@/app/_lib/data-services";
import { cookies } from "next/headers";
import AdminServicesTabs from "@/app/_components/AdminServicesTabs";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import HeroBand from "@/app/_components/HeroBand";
import { getSettledErrorMessages } from "@/app/_lib/api-error";

const getStatus = (s) => String(s?.service_status || s?.status || "").toLowerCase();

export default async function Page() {
    const cookieStore = await cookies();
    const token = cookieStore.get("token");
    const results = await Promise.allSettled([
        getAdminServices(token),
        getAdminServiceProviders(token),
    ]);
    const dataErrorMessages = getSettledErrorMessages(results);
    const services = results[0].status === "fulfilled" ? results[0].value : [];
    const serviceProviders = results[1].status === "fulfilled" ? results[1].value : [];
    const serviceList = Array.isArray(services) ? services : [];
    const providerList = Array.isArray(serviceProviders) ? serviceProviders : [];

    const inProgress = serviceList.filter((s) =>
        ["in-progress", "in progress", "ongoing", "active"].includes(getStatus(s))
    ).length;
    const pending = serviceList.filter((s) => getStatus(s) === "pending").length;

    const heroStats = [
        { label: "Services", value: serviceList.length, hint: "All requests" },
        { label: "Providers", value: providerList.length, hint: "Registered providers" },
        { label: "In Progress", value: inProgress, hint: "Being worked on" },
        { label: "Pending", value: pending, hint: "Awaiting action" },
    ];

    const today = new Date().toLocaleDateString("en-NG", {
        weekday: "long",
        day: "numeric",
        month: "short",
        year: "numeric",
    });

    return (
        <div className="space-y-6 p-4">
            {dataErrorMessages.length > 0 ? <DataErrorNotice messages={dataErrorMessages} /> : null}

            <HeroBand
                tagline={`Services console · ${today}`}
                title="Services"
                description="Manage every service request and registered provider across the platform."
                stats={heroStats}
            />

            <ServicesOverviewWrapper services={serviceList} serviceProviders={providerList}/>

            <DashboardGridItem >
                <AdminServicesTabs services={serviceList} serviceProviders={providerList} />
            </DashboardGridItem>
        </div>
    );
}

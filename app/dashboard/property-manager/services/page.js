import { cookies } from "next/headers";
import Link from "next/link";
import PropertyOwnerServicesTable from "@/app/_components/PropertyOwnerServicesTable";
import ServicesOverviewWrapper from "@/app/_components/ServicesOverviewWrapper";
import { getUserProfile, getProperties, getPropertyOwnerServices, getPropertyOwnerProperties } from "@/app/_lib/data-services";
import { MdAdd } from "react-icons/md";
import DashboardGridItem from "@/app/_components/DashboardGridItems";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import HeroBand from "@/app/_components/HeroBand";
import { getSettledErrorMessages } from "@/app/_lib/api-error";

const getStatus = (s) => String(s?.service_status || s?.status || "").toLowerCase();

export default async function Page({ searchParams }) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const results = await Promise.allSettled([
      getUserProfile(token),
      getPropertyOwnerProperties(token),
      getPropertyOwnerServices(token) 
  ]);
  const dataErrorMessages = getSettledErrorMessages(results);

  const user = results[0].status === "fulfilled" ? results[0].value : null;
  const propertiesData = results[1].status === "fulfilled" ? results[1].value : [[], {}];
  const services = results[2].status === "fulfilled" ? results[2].value : [];

  const allProperties = Array.isArray(propertiesData?.[0]) ? propertiesData[0] : [];
  const myProperties = allProperties.filter(property => property.property_owner_id === user?.id);
  const myPropertyIds = myProperties.map(p => p.id || p._id);

  // Filter services that are linked to my properties
  let myServices = Array.isArray(services) ? services : [];

    // Pagination (mock for now as API support is unclear from context, using similar logic to properties)
    const resolvedSearchParams = await searchParams;
    const page = Number(resolvedSearchParams?.page) || 1;
    const limit = 10;
    const total = myServices.length;
    const totalPages = Math.ceil(total / limit);
    
    // Slice for local pagination if API doesn't paginated
    const paginatedServices = myServices.slice((page - 1) * limit, page * limit);

    const pagination = {
        page,
        limit,
        totalPages,
        total
    };

  const completed = myServices.filter((s) => getStatus(s) === "completed").length;
  const inProgress = myServices.filter((s) =>
    ["in-progress", "in progress", "ongoing", "active"].includes(getStatus(s))
  ).length;
  const pending = myServices.filter((s) => getStatus(s) === "pending").length;

  const heroStats = [
    { label: "Services", value: total, hint: "All requests" },
    { label: "Completed", value: completed, hint: "Fully resolved" },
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
              description="Every service request across your properties — what's completed, what's in progress and what still needs attention."
              stats={heroStats}
            />
            <ServicesOverviewWrapper services={myServices} />
            <DashboardGridItem title={"All Services"}>
                <PropertyOwnerServicesTable services={paginatedServices} pagination={pagination} />
            </DashboardGridItem>
        
        
    </div>
  );
};

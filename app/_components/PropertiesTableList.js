import Link from "next/link";
import { formatCurrency } from "@/app/_lib/utils";
import EmptyState from "@/app/_components/EmptyState";
import { FaMapMarkerAlt } from "react-icons/fa";
import Image from "next/image";
import StatusChips from "./StatusChips";
import PropertyOptionsMenu from "./PropertyOptionsMenu";
import SearchInput from "./SearchInput";
import DashboardFilter from "./DashboardFilter";
import DataTable from "./DataTable";
import { Suspense } from "react";

const legacyTableHeadings = [
    { heading: "Property" },
    { heading: "Views" },
    { heading: "Property Status", center: true },
    { heading: "Availability Status", center: true },
    { heading: "Featured", center: true },
    { heading: "Price", center: true },
    { heading: "Reserve Amount", center: true },
    { heading: "" }
];

const organizationTableHeadings = [
    { heading: "Property" },
    { heading: "Type" },
    { heading: "Status", center: true },
    { heading: "Units", center: true },
    { heading: "Buildings", center: true },
    { heading: "Organization" },
    { heading: "" },
];

export default function PropertiesTableList({ properties, bookings = [], pagination, baseUrl = "/dashboard/property-owner/properties", ctaLink = "/dashboard/property-owner/properties/add", recent = false }) {
  if (!properties?.length) return <EmptyState message={"No properties found."} />

    const isOrganizationProperty = properties.some((property) =>
        property && ("propertyType" in property || "totalUnits" in property || "organizationId" in property)
    );
    const tableHeadings = isOrganizationProperty ? organizationTableHeadings : legacyTableHeadings;

    const getActiveBooking = (propertyId) => {
        if (!bookings.length) return null;
        return bookings.find(b => 
            (b.property_id === propertyId || b.property?._id === propertyId) && 
            ['active', 'confirmed'].includes(b.status?.toLowerCase())
        );
    };

    const displayProperties = recent ? properties.slice(0, 4) : properties;

    const renderRow = (property) => {
        const activeBooking = getActiveBooking(property.id || property._id);
        const name = property?.property_name || property?.name || "Untitled property";
        const status = property?.status || property?.property_status || "N/A";
        const location = [property?.city, property?.state].filter(Boolean).join(", ") || property?.address || "Location unavailable";
        const Views = property?.views || "N/A";
        const Featured = property?.featured ? "Yes" : "No";
         
        return (
            <tr key={property.id || property._id} className="text-ink text-sm font-mono border-b border-line hover:bg-soft/60 transition-colors last:border-0">
                <td className="p-4">
                    <div className="flex items-center gap-3">
                        <div className="relative w-16 h-12 rounded-lg overflow-hidden bg-soft shrink-0 border border-line">
                            {property.images?.[0] ? (
                                <Image 
                                    src={`https://app.xpacy.com/src/upload/properties/${property.images[0]}`} 
                                    alt={name} 
                                    className="object-cover" 
                                    fill 
                                    unoptimized
                                />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-mute text-xs">No Img</div>
                            )}
                        </div>
                        <div className="flex flex-col max-w-[200px]">
                            <span className="font-semibold text-ink truncate" title={name}>{name}</span>
                            <div className="flex items-center text-mute text-xs mt-0.5">
                                <FaMapMarkerAlt size={10} className="mr-1 shrink-0" />
                                <span className="truncate">{location}</span>
                            </div>
                        </div>
                    </div>
                </td>
                {isOrganizationProperty ? (
                    <>
                        <td className="p-4">
                            <span className="inline-flex rounded-full border border-line bg-soft px-2.5 py-0.5 text-xs font-semibold capitalize text-ink">
                                {(property.propertyType || "N/A").replaceAll("_", " ")}
                            </span>
                        </td>
                        <td className="p-4"><div className="flex justify-center"><StatusChips status={status} /></div></td>
                        <td className="p-4 text-center font-semibold text-ink tabular-nums">{property.totalUnits ?? property._count?.units ?? "N/A"}</td>
                        <td className="p-4 text-center font-semibold text-ink tabular-nums">{property._count?.buildings ?? "N/A"}</td>
                        <td className="p-4 font-medium text-ink">{property.organization?.name || "N/A"}</td>
                    </>
                ) : (
                    <>
                        <td className="p-4 text-ink tabular-nums">{Views}</td>
                        <td className="p-4"><div className="flex justify-center"><StatusChips status={status} /></div></td>
                        <td className="p-4"><div className="flex justify-center"><StatusChips status={property.availability_status || "N/A"} /></div></td>
                        <td className="p-4 text-center text-mute font-mono text-xs">{Featured}</td>
                        <td className="p-4 text-center text-primary font-bold">{property.property_price ? formatCurrency(property.property_price) : "N/A"}</td>
                        <td className="p-4 text-center text-primary font-bold">{property.reserve_amount || activeBooking?.amount ? formatCurrency(property.reserve_amount || activeBooking?.amount) : "None"}</td>
                    </>
                )}
                <td className="p-4 relative text-center">
                    <div className="flex justify-center">
                        <PropertyOptionsMenu id={property.id || property._id} />
                    </div>
                </td>
            </tr>
        );
    };

    const renderMobileCard = (property) => {
        const activeBooking = getActiveBooking(property.id || property._id);
        const name = property?.property_name || property?.name || "Untitled property";
        const status = property?.status || property?.property_status || "N/A";
        const location = [property?.city, property?.state].filter(Boolean).join(", ") || property?.address || "Location unavailable";
        const Views = property?.views || "N/A";
        const Featured = property?.featured ? "Yes" : "No";

        return (
            <div key={property.id || property._id} className="flex flex-col gap-4 p-4 border-b border-line bg-card last:border-0 w-full rounded-xl border">
                <div className="flex items-start justify-between gap-4">
                    <div className="flex flex-col items-center gap-3 relative w-full">
                        <div className="flex items-start justify-between w-full gap-3">
                            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-soft border border-line">
                                {property.images?.[0] ? (
                                    <Image
                                        src={`https://app.xpacy.com/src/upload/properties/${property.images[0]}`}
                                        alt={name}
                                        className="object-cover"
                                        fill
                                        unoptimized
                                    />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-mute text-xs">
                                        No Img
                                    </div>
                                )}
                            </div>
                            <div className="min-w-0 self-end">
                                <PropertyOptionsMenu id={property.id || property._id} />
                            </div>
                        </div>

                        <div className="flex flex-col gap-y-3 w-full">
                            <div className="flex justify-between items-center gap-2">
                                <label className="text-sm text-mute">Name</label>
                                <span className="text-sm font-semibold text-ink truncate max-w-[200px]" title={name}>
                                    {name}
                                </span>
                            </div>

                            <div className="flex justify-between items-center gap-2">
                                <label className="text-sm text-mute">Location</label>
                                <div className="flex items-center text-xs text-mute truncate max-w-[200px]">
                                    <FaMapMarkerAlt size={10} className="mr-1 shrink-0 text-mute" />
                                    <span className="truncate">{location}</span>
                                </div>
                            </div>

                            {isOrganizationProperty ? (
                                <div className="flex justify-between items-center">
                                    <label className="text-sm text-mute">Type</label>
                                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold capitalize w-fit bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-200">
                                        {(property.propertyType || "N/A").replaceAll("_", " ")}
                                    </span>
                                </div>
                            ) : (
                                <div className="flex justify-between items-center">
                                    <label className="text-sm text-mute">Price</label>
                                    <span className="text-sm font-bold text-primary font-mono">
                                        {property.property_price ? formatCurrency(property.property_price) : "N/A"}
                                    </span>
                                </div>
                            )}

                            <div className="flex flex-col gap-2 p-3 text-sm text-mute bg-soft rounded-lg border border-line/60">
                                {isOrganizationProperty ? (
                                    <>
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="font-semibold text-mute">Units</span>
                                            <span className="font-semibold text-ink tabular-nums">
                                                {property.totalUnits ?? property._count?.units ?? "N/A"}
                                            </span>
                                        </div>
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="font-semibold text-mute">Buildings</span>
                                            <span className="font-semibold text-ink tabular-nums">
                                                {property._count?.buildings ?? "N/A"}
                                            </span>
                                        </div>
                                        {property.organization?.name && (
                                            <div className="flex justify-between items-center text-xs">
                                                <span className="font-semibold text-mute">Organization</span>
                                                <span className="font-semibold text-ink truncate max-w-[140px]">
                                                    {property.organization.name}
                                                </span>
                                            </div>
                                        )}
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="font-semibold text-mute">Status</span>
                                            <StatusChips status={status} />
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="font-semibold text-mute">Views</span>
                                            <span className="font-medium text-ink tabular-nums">{Views}</span>
                                        </div>
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="font-semibold text-mute">Property Status</span>
                                            <StatusChips status={status} />
                                        </div>
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="font-semibold text-mute">Availability</span>
                                            <StatusChips status={property.availability_status || "N/A"} />
                                        </div>
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="font-semibold text-mute">Featured</span>
                                            <span className="font-medium text-ink">{Featured}</span>
                                        </div>
                                        {(property.reserve_amount || activeBooking?.amount) && (
                                            <div className="flex justify-between items-center text-xs pt-1.5 border-t border-line">
                                                <span className="font-semibold text-mute">Reserve</span>
                                                <span className="font-bold text-primary font-mono">
                                                    {formatCurrency(property.reserve_amount || activeBooking?.amount)}
                                                </span>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    };


    return (
        <DataTable
            headers={tableHeadings}
            data={displayProperties}
            renderRow={renderRow}
            renderMobileCard={renderMobileCard}
            showPagination={!recent}
            pagination={pagination}
        />
    );
}

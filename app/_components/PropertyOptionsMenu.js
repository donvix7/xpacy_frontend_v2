"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FaBuilding, FaEdit, FaEye, FaImages } from "react-icons/fa";
import OptionsMenu from "./OptionsMenu";
import { WrenchIcon } from "lucide-react";

export default function PropertyOptionsMenu({ id }) {
    const pathname = usePathname() || "";

    // Determine role-isolated base paths dynamically
    let roleBasePath = "/dashboard/property-owner/properties";

    if (pathname.startsWith("/dashboard/admin")) {
        roleBasePath = "/dashboard/admin/properties";
    } else if (pathname.startsWith("/dashboard/facility-manager")) {
        roleBasePath = "/dashboard/facility-manager/properties";
    } else if (pathname.startsWith("/dashboard/property-manager")) {
        roleBasePath = "/dashboard/property-manager/properties";
    } else if (pathname.startsWith("/dashboard/user")) {
        roleBasePath = "/dashboard/user/my-properties";
    }

    if (!id) return null;

    const propertyId = encodeURIComponent(String(id));
    const propertyHref = `${roleBasePath}/${propertyId}`;

    const buildingParams = new URLSearchParams({
        propertyId: String(id),
        returnTo: propertyHref,
    });

    const editParams = new URLSearchParams({
        propertyId: String(id),
        returnTo: propertyHref,
    });

    const actions = [
        {
            label: "View property",
            href: propertyHref,
            icon: <FaEye className="text-mute" />,
        },
        {
            label: "View media",
            href: `${propertyHref}/media`,
            icon: <FaImages className="text-mute" />,
        },
        {
            label: "Add building",
            href: `/admin/add-new-building?${buildingParams.toString()}`,
            icon: <FaBuilding className="text-mute" />,
        },
        {
            label: "Edit property",
            href: `/admin/add-new-property?${editParams.toString()}`,
            icon: <FaEdit className="text-mute" />,
        },
          {
            label: "View property maintenance reqiest",
            href: `/dashboard/facility-manager/properties/${id}/maintenance`,
            icon: <WrenchIcon className="text-mute" />,
        },
    ];

    return (
        <OptionsMenu id={`property-menu-${id}`}>
            {actions.map((action, i) => (
                <Link key={i} href={action.href} className="w-full text-left">
                    <div
                        className={`flex items-center px-4 py-3 gap-3 hover:bg-soft transition-colors ${
                            i !== actions.length - 1 ? "border-b border-line" : ""
                        }`}
                    >
                        {action.icon && <span className="text-lg">{action.icon}</span>}
                        <span className="text-[13px] font-medium text-ink">
                            {action.label}
                        </span>
                    </div>
                </Link>
            ))}
        </OptionsMenu>
    );
}
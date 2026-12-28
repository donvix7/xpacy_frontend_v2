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
    const isAdmin = pathname.startsWith("/dashboard/admin");
    const isUser = pathname.startsWith("/dashboard/user");
    const propertyHref = isAdmin
        ? `/admin/property-details/${propertyId}`
        : isUser
          ? `/listings/${propertyId}`
          : `${roleBasePath}/${propertyId}`;

    const buildingParams = new URLSearchParams({
        propertyId: String(id),
        returnTo: propertyHref,
    });

    const editParams = new URLSearchParams({
        propertyId: String(id),
        returnTo: propertyHref,
    });

    const actions = isUser
        ? [
              {
                  label: "View property",
                  href: propertyHref,
                  icon: <FaEye className="text-mute" />,
              },
          ]
        : [
              {
                  label: "View property",
                  href: propertyHref,
                  icon: <FaEye className="text-mute" />,
              },
              ...(!isAdmin
                  ? [
                        {
                            label: "View media",
                            href: `${propertyHref}/media`,
                            icon: <FaImages className="text-mute" />,
                        },
                    ]
                  : []),
              {
                  label: "Add building",
                  href: `/admin/add-new-building?${buildingParams.toString()}`,
                  icon: <FaBuilding className="text-mute" />,
              },
              {
                  label: "Edit property",
                  href: isAdmin
                      ? `/admin/edit-property/${propertyId}`
                      : `/admin/add-new-property?${editParams.toString()}`,
                  icon: <FaEdit className="text-mute" />,
              },
              ...(!isAdmin
                  ? [
                        {
                            label: "View maintenance requests",
                            href: `${propertyHref}/maintenance`,
                            icon: <WrenchIcon className="text-mute" />,
                        },
                    ]
                  : []),
          ];

    return (
        <OptionsMenu id={`property-menu-${id}`}>
            {actions.map((action, i) => (
                <Link
                    key={i}
                    href={action.href}
                    data-close-menu="true"
                    className="w-full text-left"
                >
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
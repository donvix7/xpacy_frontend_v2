"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FaBuilding, FaEdit, FaEye, FaImages } from "react-icons/fa";
import OptionsMenu from "./OptionsMenu";
import { LayoutList, Trash2, WrenchIcon } from "lucide-react";
import { DeletePropertyButton } from "./PropertyActionControls";

export default function PropertyOptionsMenu({
    id,
    propertyName = "",
    isArchived = false,
}) {
    const pathname = usePathname() || "";
    const [deleteOpen, setDeleteOpen] = useState(false);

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
    const canDelete = !isUser && !isArchived;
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
                            label: "View listings",
                            href: `${propertyHref}/listings`,
                            icon: <LayoutList className="h-4 w-4 text-mute" aria-hidden="true" />,
                        },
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
        <>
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
                                i !== actions.length - 1 || canDelete
                                    ? "border-b border-line"
                                    : ""
                            }`}
                        >
                            {action.icon && <span className="text-lg">{action.icon}</span>}
                            <span className="text-[13px] font-medium text-ink">
                                {action.label}
                            </span>
                        </div>
                    </Link>
                ))}
                {canDelete ? (
                    <button
                        type="button"
                        data-close-menu="true"
                        onClick={() => setDeleteOpen(true)}
                        className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                    >
                        <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="text-[13px] font-medium">
                            Delete property
                        </span>
                    </button>
                ) : null}
            </OptionsMenu>

            {canDelete ? (
                <DeletePropertyButton
                    propertyId={String(id)}
                    propertyName={propertyName}
                    redirectTo={null}
                    open={deleteOpen}
                    onClose={() => setDeleteOpen(false)}
                    hideTrigger
                />
            ) : null}
        </>
    );
}
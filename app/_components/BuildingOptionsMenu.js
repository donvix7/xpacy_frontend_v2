"use client";

import Link from "next/link";
import { DoorOpen, Eye, Pencil, Plus } from "lucide-react";
import OptionsMenu from "./OptionsMenu";

export default function BuildingOptionsMenu({ propertyId, buildingId, basePath }) {
  if (!propertyId || !buildingId) return null;
  const encodedPropertyId = encodeURIComponent(propertyId);
  const encodedBuildingId = encodeURIComponent(buildingId);
  const detailsHref = `${basePath}/properties/${encodedPropertyId}/buildings/${encodedBuildingId}`;
  const unitsHref = `${basePath}/properties/${encodedPropertyId}/units?buildingId=${encodedBuildingId}`;
  const params = new URLSearchParams({ propertyId, buildingId, returnTo: detailsHref });
  const actions = [
    { label: "View building", href: detailsHref, icon: Eye },
    { label: "View units", href: unitsHref, icon: DoorOpen },
    { label: "Edit building", href: `/admin/add-new-building?${params}`, icon: Pencil },
    { label: "Add unit", href: `/admin/add-new-unit?${params}`, icon: Plus },
  ];

  return (
    <OptionsMenu id={`building-menu-${buildingId}`}>
      {actions.map(({ label, href, icon: Icon }) => (
        <Link key={label} href={href} data-close-menu="true" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium text-ink hover:bg-soft">
          <Icon className="h-4 w-4 text-mute" aria-hidden="true" />
          {label}
        </Link>
      ))}
    </OptionsMenu>
  );
}

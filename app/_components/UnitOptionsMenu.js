"use client";

import Link from "next/link";
import { Eye, Pencil, Plus } from "lucide-react";
import OptionsMenu from "./OptionsMenu";

export default function UnitOptionsMenu({ propertyId, buildingId, unitId, baseHref }) {
  if (!propertyId || !unitId) return null;
  const detailsHref = `${baseHref}/units/${encodeURIComponent(unitId)}`;
  const returnTo = buildingId
    ? `${baseHref}/buildings/${encodeURIComponent(buildingId)}`
    : detailsHref;
  const params = new URLSearchParams({ propertyId, unitId, returnTo });
  if (buildingId) params.set("buildingId", buildingId);
  const actions = [
    { label: "View unit", href: detailsHref, icon: Eye },
    { label: "Edit unit", href: `/admin/add-new-unit?${params}`, icon: Pencil },
    { label: "Add listing", href: `/admin/add-new-listing?${params}`, icon: Plus },
  ];
  return (
    <OptionsMenu id={`unit-menu-${unitId}`}>
      {actions.map(({ label, href, icon: Icon }) => (
        <Link key={label} href={href} data-close-menu="true" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium text-ink hover:bg-soft">
          <Icon className="h-4 w-4 text-mute" aria-hidden="true" />
          {label}
        </Link>
      ))}
    </OptionsMenu>
  );
}

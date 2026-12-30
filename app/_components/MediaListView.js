import FacilityMediaLibrary from "@/app/_components/FacilityMediaLibrary";

function getRoleLabel(basePath = "") {
  const path = String(basePath).toLowerCase();
  if (path.includes("facility-manager")) return "Facility manager";
  if (path.includes("property-manager")) return "Property manager";
  if (path.includes("property-owner")) return "Property owner";
  return "Media library";
}

export default function MediaListView({
  media = [],
  basePath = "/dashboard/property-owner",
  propertyId = null,
  propertyName = null,
  property = null,
  dataErrorMessages = [],
  canManage = true,
}) {
  const resolvedPropertyName =
    propertyName || property?.name || property?.property_name || null;

  const propertiesList =
    property && typeof property === "object"
      ? [property]
      : propertyId
        ? [{ id: propertyId, name: resolvedPropertyName || "Property" }]
        : [];

  const organizationId = String(
    property?.organizationId ||
      property?.organization_id ||
      property?.organization?.id ||
      ""
  ).trim();

  const today = new Date().toLocaleDateString("en-NG", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <FacilityMediaLibrary
      initialMedia={Array.isArray(media) ? media : []}
      properties={propertiesList}
      today={today}
      basePath={basePath}
      roleLabel={getRoleLabel(basePath)}
      canManage={canManage}
      lockedPropertyId={propertyId}
      propertyName={resolvedPropertyName}
      organizationId={organizationId}
      dataErrorMessages={dataErrorMessages}
    />
  );
}

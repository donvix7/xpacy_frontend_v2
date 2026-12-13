import {
  getManagedProperties,
  getMyProperties,
  getMyRentedProperties,
  getOrganizationProperties,
} from "@/app/_lib/data-services";

export function getPropertyOrgId(property) {
  return String(
    property?.organizationId ||
      property?.organization_id ||
      property?.organization?.id ||
      property?.organization?._id ||
      ""
  ).trim();
}

export function filterByOrganization(list, selectedOrgId, orgPropertyIds) {
  if (!selectedOrgId) return list;
  return list.filter((property) => {
    const propOrgId = getPropertyOrgId(property);
    if (propOrgId) return propOrgId === selectedOrgId;
    const propId = String(property?.id || property?._id || "").trim();
    return Boolean(propId && orgPropertyIds.has(propId));
  });
}

export function isArchivedProperty(property) {
  const status = String(
    property?.status || property?.property_status || ""
  ).toUpperCase();
  return (
    status === "ARCHIVED" ||
    status === "DELETED" ||
    Boolean(property?.archivedAt || property?.deletedAt)
  );
}

export function isActiveProperty(property) {
  if (isArchivedProperty(property)) return false;
  const status = String(
    property?.status || property?.property_status || "ACTIVE"
  ).toUpperCase();
  return status === "ACTIVE";
}

function unwrapPropertiesResult(result) {
  if (result?.status !== "fulfilled") return [];
  const val = result.value;
  if (Array.isArray(val)) return val;
  if (Array.isArray(val?.data)) return val.data;
  if (Array.isArray(val?.properties)) return val.properties;
  return [];
}

function deduplicateProperties(list) {
  const seen = new Set();
  return list.filter((property) => {
    const id = property?.id || property?._id;
    if (!id) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

export async function fetchScopedDashboardProperties(selectedOrgId = "") {
  const orgId = String(selectedOrgId || "").trim();

  const settled = await Promise.allSettled([
    getMyProperties(),
    getManagedProperties(),
    getMyRentedProperties(),
    orgId ? getOrganizationProperties(orgId) : Promise.resolve([]),
  ]);

  const orgProperties = unwrapPropertiesResult(settled[3]);
  const orgPropertyIds = new Set(
    orgProperties
      .map((p) => String(p?.id || p?._id || "").trim())
      .filter(Boolean)
  );

  const ownedProperties = filterByOrganization(
    unwrapPropertiesResult(settled[0]),
    orgId,
    orgPropertyIds
  );
  const managedProperties = filterByOrganization(
    unwrapPropertiesResult(settled[1]),
    orgId,
    orgPropertyIds
  );
  const rentedProperties = filterByOrganization(
    unwrapPropertiesResult(settled[2]),
    orgId,
    orgPropertyIds
  );

  const activeOwnedProperties = ownedProperties.filter(isActiveProperty);
  const activeManagedProperties = managedProperties.filter(isActiveProperty);
  const activeRentedProperties = rentedProperties.filter(isActiveProperty);

  const combinedActive = deduplicateProperties([
    ...activeOwnedProperties,
    ...activeManagedProperties,
    ...activeRentedProperties,
  ]);

  const properties =
    combinedActive.length > 0
      ? combinedActive
      : deduplicateProperties(orgProperties.filter(isActiveProperty));

  return {
    settled: settled.slice(0, 3),
    ownedProperties,
    managedProperties,
    rentedProperties,
    activeOwnedProperties,
    activeManagedProperties,
    activeRentedProperties,
    properties,
  };
}

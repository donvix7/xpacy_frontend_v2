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

export function unwrapMaintenanceResponse(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.maintenance)) return payload.data.maintenance;
  if (Array.isArray(payload?.data?.requests)) return payload.data.requests;
  if (Array.isArray(payload?.data?.items)) return payload.data.items;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.maintenance)) return payload.maintenance;
  if (Array.isArray(payload?.requests)) return payload.requests;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
}

export function mergePropertyMaintenanceResults(propertyEntries, settledResults) {
  const entries = Array.isArray(propertyEntries) ? propertyEntries : [];
  const results = Array.isArray(settledResults) ? settledResults : [];
  const seen = new Set();
  const merged = [];

  results.forEach((result, idx) => {
    if (result?.status !== "fulfilled") return;
    const entry = entries[idx] || {};
    const items = unwrapMaintenanceResponse(result.value);

    items.forEach((item) => {
      if (!item || typeof item !== "object") return;
      const itemId = String(item?.id || item?._id || "").trim();
      if (itemId) {
        if (seen.has(itemId)) return;
        seen.add(itemId);
      }

      merged.push({
        ...item,
        propertyId: item.propertyId || item.property_id || entry.id || "",
        property_name:
          item.property_name || item.propertyName || entry.name || "",
      });
    });
  });

  const getTimestamp = (item) => {
    const raw = item?.createdAt || item?.created_at;
    if (!raw) return -Infinity;
    const ms = new Date(raw).getTime();
    return Number.isFinite(ms) ? ms : -Infinity;
  };

  return merged.sort((a, b) => getTimestamp(b) - getTimestamp(a));
}

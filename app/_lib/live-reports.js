import { cookies } from "next/headers";
import { SERVICES_URL } from "./constants";
import { safeFetch } from "./safe-fetch";
import { fetchScopedDashboardProperties } from "./dashboard-properties";
import {
  getAllExpenses,
  getAllInvoices,
  getAllMaintenanceRequest,
  getLeases,
  getManagerDashboard,
  getOwnerDashboard,
  getPropertyBookings,
  getWalletTransactions,
} from "./data-services";
import { getSettledErrorMessages } from "./api-error";
import { toReportArray } from "./report-utils";

export function deduplicateRecordsById(list = []) {
  const seen = new Set();
  const out = [];
  for (const item of Array.isArray(list) ? list : []) {
    if (!item || typeof item !== "object") continue;
    const id = String(
      item.id ?? item._id ?? item.propertyId ?? item.bookingId ?? ""
    ).trim();
    if (id) {
      if (seen.has(id)) continue;
      seen.add(id);
    }
    out.push(item);
  }
  return out;
}

function getPropertyIds(properties = [], maxCount = 50) {
  const ids = [];
  const seen = new Set();
  for (const p of Array.isArray(properties) ? properties : []) {
    const id = String(p?.id ?? p?._id ?? p?.propertyId ?? "").trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
    if (ids.length >= maxCount) break;
  }
  return ids;
}

export async function fetchAllLiveProperties() {
  let token = "";
  try {
    const cookieStore = await cookies();
    token = cookieStore.get("token")?.value || "";
  } catch {
    token = "";
  }

  try {
    const properties = [];
    let totalPages = 1;
    for (let page = 1; page <= totalPages; page += 1) {
      const response = await safeFetch(
        `${SERVICES_URL}/api/v1/properties?page=${page}&limit=20&sortBy=createdAt&sortOrder=desc`,
        {
          method: "GET",
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          cache: "no-store",
        }
      );
      if (!response.ok) break;
      const payload = await response.json();
      const pageItems = toReportArray(payload);
      properties.push(...pageItems);
      const meta =
        payload?.meta ||
        payload?.pagination ||
        payload?.data?.meta ||
        payload?.data?.pagination;
      totalPages = Math.min(Math.max(page, Number(meta?.totalPages) || 1), 25);
      if (pageItems.length === 0) break;
    }
    return deduplicateRecordsById(properties);
  } catch (err) {
    console.warn("fetchAllLiveProperties error:", err);
    return [];
  }
}

export async function fetchLivePropertyActivity(properties = [], options = {}) {
  const { includeLeases = false, maxProperties = 50 } = options;
  const propertyMap = new Map();
  for (const p of Array.isArray(properties) ? properties : []) {
    const pid = String(p?.id ?? p?._id ?? p?.propertyId ?? "").trim();
    if (pid && !propertyMap.has(pid)) propertyMap.set(pid, p);
  }
  const propertyIds = getPropertyIds(properties, maxProperties);
  if (propertyIds.length === 0) {
    return { maintenanceRequests: [], bookings: [], leases: [] };
  }

  const settled = await Promise.allSettled(
    propertyIds.map(async (propertyId) => {
      const propMeta = propertyMap.get(propertyId) || null;
      const [maintRes, bookRes, leaseRes] = await Promise.allSettled([
        getAllMaintenanceRequest(propertyId).catch(() => []),
        getPropertyBookings(propertyId, { limit: 100 }).catch(() => []),
        includeLeases
          ? getLeases({ propertyId }).catch(() => [])
          : Promise.resolve([]),
      ]);

      const maintItems =
        maintRes.status === "fulfilled" ? toReportArray(maintRes.value) : [];
      const bookItems =
        bookRes.status === "fulfilled" ? toReportArray(bookRes.value) : [];
      const leaseItems =
        leaseRes.status === "fulfilled" ? toReportArray(leaseRes.value) : [];

      return {
        maintItems: maintItems.map((m) => ({
          ...m,
          propertyId: m?.propertyId || propertyId,
          property: m?.property || propMeta,
        })),
        bookItems: bookItems.map((b) => ({
          ...b,
          propertyId: b?.propertyId || propertyId,
          property: b?.property || propMeta,
        })),
        leaseItems: leaseItems.map((l) => ({
          ...l,
          propertyId: l?.propertyId || propertyId,
          property: l?.property || propMeta,
        })),
      };
    })
  );

  const allMaint = [];
  const allBookings = [];
  const allLeases = [];

  for (const res of settled) {
    if (res.status !== "fulfilled") continue;
    allMaint.push(...res.value.maintItems);
    allBookings.push(...res.value.bookItems);
    allLeases.push(...res.value.leaseItems);
  }

  return {
    maintenanceRequests: deduplicateRecordsById(allMaint),
    bookings: deduplicateRecordsById(allBookings),
    leases: deduplicateRecordsById(allLeases),
  };
}

export async function fetchLivePortfolioReportData({
  organizationId = "",
  role = "owner",
  includeLeases = false,
} = {}) {
  const orgId = String(organizationId || "").trim();

  const results = await Promise.allSettled([
    fetchScopedDashboardProperties(orgId),
    role === "owner" ? getOwnerDashboard(orgId) : getManagerDashboard(orgId),
    getAllExpenses(orgId),
    getAllInvoices(orgId),
    getWalletTransactions(),
  ]);

  const propertyData =
    results[0].status === "fulfilled" && results[0].value
      ? results[0].value
      : {
          settled: [],
          ownedProperties: [],
          managedProperties: [],
          rentedProperties: [],
          properties: [],
        };

  const dashboardStats =
    results[1].status === "fulfilled" ? results[1].value : null;
  const expenses =
    results[2].status === "fulfilled" ? toReportArray(results[2].value) : [];
  const invoices =
    results[3].status === "fulfilled" ? toReportArray(results[3].value) : [];
  const walletTransactions =
    results[4].status === "fulfilled" ? toReportArray(results[4].value) : [];

  const properties = deduplicateRecordsById([
    ...(propertyData.ownedProperties || []),
    ...(propertyData.managedProperties || []),
    ...(propertyData.rentedProperties || []),
    ...(propertyData.properties || []),
  ]);

  const activeProperties = propertyData.properties || [];
  const activity = await fetchLivePropertyActivity(properties, {
    includeLeases,
  });

  const pricedBookings = activity.bookings.filter(
    (b) => Number(b?.totalAmount ?? b?.amount ?? b?.price ?? 0) > 0
  );
  const creditWalletTx = walletTransactions.filter((tx) => {
    const kind = String(tx?.type || tx?.direction || "").toUpperCase();
    return !kind || kind === "CREDIT" || kind === "DEPOSIT";
  });

  const revenueRecords =
    invoices.length > 0
      ? invoices
      : creditWalletTx.length > 0
        ? creditWalletTx
        : pricedBookings;

  const dataErrorMessages = getSettledErrorMessages([
    ...(propertyData.settled || []),
    results[1],
  ]);

  return {
    properties,
    activeProperties,
    maintenanceRequests: activity.maintenanceRequests,
    bookings: activity.bookings,
    leases: activity.leases,
    expenses,
    invoices,
    walletTransactions,
    revenueRecords,
    dashboardStats,
    dataErrorMessages,
  };
}

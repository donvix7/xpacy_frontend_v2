import { cookies } from "next/headers";
import { safeFetch } from "./safe-fetch";
import { ensureApiSuccess, logApiFailure, toDataServiceError } from "./api-error";
import { SAMPLE_TENANTS, SAMPLE_TENANT_DETAIL } from "./sample-tenants";

import { SERVICES_URL, url } from "./constants";
import { resolveMediaUrl } from "./media-url";
export { url };

const SERVICE_URL = "https://services.xpacy.com/api/v1";

/* ----------------------------------------------------------------
 * Internal helpers
 * ---------------------------------------------------------------- */

// Read a raw JWT string from either a cookie object, a raw string,
// or fall back to the cookie store.
async function getRawToken(passed) {
  if (typeof passed === "string" && passed.length > 0) return passed;
  if (passed?.value) return passed.value;
  try {
    const cookieStore = await cookies();
    return cookieStore.get("token")?.value || null;
  } catch {
    return null;
  }
}

async function getActiveOrganizationId() {
  try {
    const cookieStore = await cookies();
    return cookieStore.get("organizationId")?.value || "";
  } catch {
    return "";
  }
}

// Safely parse JSON; returns null on failure.
async function safeJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

// Normalize "list" responses from common backend shapes.
function toArray(json) {
  if (Array.isArray(json)) return json;
  if (Array.isArray(json?.data)) return json.data;
  if (Array.isArray(json?.properties)) return json.properties;
  if (Array.isArray(json?.bookings)) return json.bookings;
  if (Array.isArray(json?.invoices)) return json.invoices;
  return [];
}

/* ----------------------------------------------------------------
 * Public / marketing data
 * ---------------------------------------------------------------- */

export async function getBanners() {
  try {
    const response = await safeFetch(`${url}/settings/homepage-sliders`);
    await logApiFailure(response, "getBanners");
    if (!response.ok) return [];
    const { data } = await response.json();
    return data || [];
  } catch (error) {
    console.warn("Error fetching banners:", error);
    return [];
  }
}

export async function getFaqs() {
  try {
    const response = await safeFetch(`${url}/faq/get-all-faqs`);
    await logApiFailure(response, "getFaqs");
    if (!response.ok) return [];
    const { data } = await response.json();
    return data || [];
  } catch (error) {
    console.warn("Error fetching faqs:", error);
    return [];
  }
}

export async function getFaqById(id) {
  try {
    const response = await safeFetch(`${url}/faq/get-faq/${id}`);
    await logApiFailure(response, "getFaqById");
    const { faq } = await response.json();
    return faq || null;
  } catch (error) {
    console.warn("Error fetching faq:", error);
    return null;
  }
}

/* ----------------------------------------------------------------
 * Properties (public)
 * ---------------------------------------------------------------- */

export async function getFeaturedProperties() {
  try {
    const response = await safeFetch(`${url}/property/fetch-featured-properties`);
    await logApiFailure(response, "getFeaturedProperties");
    if (!response.ok) return [];
    const { data } = await response.json();
    return data || [];
  } catch (error) {
    console.warn("Error fetching featured properties:", error);
    return [];
  }
}

export async function getRentProperties() {
  try {
    const response = await safeFetch(`${url}/property/fetch-properties?purpose=rent`);
    await logApiFailure(response, "getRentProperties");
    const { properties, pagination } = await response.json();
    return [properties || [], pagination || {}];
  } catch (error) {
    console.warn("Error fetching rent properties:", error);
    return [[], {}];
  }
}

export async function getProperties(id) {
  const token = await getRawToken();
  const isOptionsObj = typeof id === "object" && id !== null;
  const orgId = String(isOptionsObj ? id.organizationId || "" : id || "").trim();
  const limit = isOptionsObj && id.limit ? id.limit : 20;
  if (!token || !id) return null;
  try {
    const response = await safeFetch(
      `${SERVICE_URL}/properties?page=1&limit=${encodeURIComponent(limit)}&sortBy=createdAt&sortOrder=desc`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }
    );
    const data = await response.json();
    if (!data) return null;
    if (orgId) {
      if (Array.isArray(data)) {
        return filterPropertiesByOrganization(data, orgId);
      }
      if (Array.isArray(data?.data)) {
        return {
          ...data,
          data: filterPropertiesByOrganization(data.data, orgId),
        };
      }
      if (Array.isArray(data?.properties)) {
        return {
          ...data,
          properties: filterPropertiesByOrganization(data.properties, orgId),
        };
      }
    }
    return data;
  } catch (error) {
    throw toDataServiceError(error, "getProperties");
  }
}

export async function getLatestPropertie(){
    const token = await getRawToken();

  try {
    const response = await safeFetch(`${SERVICES_URL}/property/fetch-property/${id}`);
    await logApiFailure(response, "getProperty");
    const { property } = await response.json();
    return property || null;
  } catch (error) {
    console.warn("Error fetching property:", error);
    return null;
  }}

export async function getProperty(id) {
  try {
    const response = await safeFetch(`${url}/property/fetch-property/${id}`);
    await logApiFailure(response, "getProperty");
    const { property } = await response.json();
    return property || null;
  } catch (error) {
    console.warn("Error fetching property:", error);
    return null;
  }
}

export async function getOtherProperties() {
 return []
}

export async function getCities() {
 return []
}

/* ----------------------------------------------------------------
 * Blogs
 * ---------------------------------------------------------------- */

function unwrapBlogArray(payload) {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.blogs)) return payload.data.blogs;
  if (Array.isArray(payload?.data?.items)) return payload.data.items;
  if (Array.isArray(payload?.data?.records)) return payload.data.records;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.blogs)) return payload.blogs;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.records)) return payload.records;
  return [];
}

export async function getBlogs() {
  const token = await getRawToken();
  const headers = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    Accept: "application/json",
  };

  try {
    const publicRes = await safeFetch(
      `${SERVICE_URL}/blogs?page=1&limit=50&sortBy=createdAt&sortOrder=desc`,
      {
        method: "GET",
        headers,
        cache: "no-store",
      }
    );

    if (publicRes.ok) {
      const publicJson = await publicRes.json().catch(() => null);
      const publicList = unwrapBlogArray(publicJson);
      if (publicList.length > 0) return publicList;
    }

    if (token) {
      const adminRes = await safeFetch(
        `${SERVICE_URL}/admin/blogs?page=1&limit=50&sortBy=createdAt&sortOrder=desc`,
        {
          method: "GET",
          headers,
          cache: "no-store",
        }
      );

      if (adminRes.ok) {
        const adminJson = await adminRes.json().catch(() => null);
        const adminList = unwrapBlogArray(adminJson);
        if (adminList.length > 0) {
          const published = adminList.filter((item) => {
            const status = String(item?.status || "").trim().toUpperCase();
            return (
              status === "PUBLISHED" ||
              item?.isPublished === true ||
              item?.is_published === true
            );
          });
          if (published.length > 0) return published;
          return adminList.filter(
            (item) => String(item?.status || "").trim().toUpperCase() !== "ARCHIVED"
          );
        }
      }
    }

    return [];
  } catch (error) {
    console.warn("Error fetching blogs:", error);
    return [];
  }
}
export async function getAllBlogs(passedToken) {
  const token = await getRawToken(passedToken);
  try {
    const response = await safeFetch(
      "https://services.xpacy.com/api/v1/admin/blogs?page=1&limit=20&sortBy=createdAt&sortOrder=desc",
      {
        method: "GET",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          Accept: "application/json",
        },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getAllBlogs");
    const json = await response.json().catch(() => null);

    return unwrapBlogArray(json);
  } catch (error) {
    throw toDataServiceError(error, "getAllBlogs");
  }
}

export async function getAdminBlogs(passedToken) {
  return getAllBlogs(passedToken);
}

export async function getBlog(idOrSlug) {
  if (!idOrSlug) return null;
  const token = await getRawToken();
  const headers = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    Accept: "application/json",
  };

  const unwrapSingle = (payload) => {
    if (!payload) return null;
    const candidate =
      payload?.data?.blog ||
      payload?.blog ||
      (payload?.data && typeof payload.data === "object" && !Array.isArray(payload.data)
        ? payload.data
        : null) ||
      (typeof payload === "object" && !Array.isArray(payload) ? payload : null);
    if (candidate && (candidate.id || candidate._id || candidate.slug || candidate.title)) {
      return candidate;
    }
    return null;
  };

  const tryFetchSingle = async (endpoint) => {
    try {
      const response = await safeFetch(endpoint, {
        method: "GET",
        headers,
        cache: "no-store",
      });
      if (!response.ok) return null;
      const json = await response.json().catch(() => null);
      return unwrapSingle(json);
    } catch {
      return null;
    }
  };

  const encoded = encodeURIComponent(idOrSlug);
  const endpoints = [
    `${SERVICE_URL}/blogs/${encoded}`,
    ...(token
      ? [
          `${SERVICE_URL}/admin/blogs/${encoded}`,
          `${SERVICE_URL}/admin/blogs/slug/${encoded}`,
        ]
      : []),
  ];

  for (const endpoint of endpoints) {
    const found = await tryFetchSingle(endpoint);
    if (found) return found;
  }

  // Fallback: search in blog lists by id or slug
  const listEndpoints = [
    `${SERVICE_URL}/blogs?page=1&limit=100&sortBy=createdAt&sortOrder=desc`,
    ...(token
      ? [`${SERVICE_URL}/admin/blogs?page=1&limit=100&sortBy=createdAt&sortOrder=desc`]
      : []),
  ];

  for (const endpoint of listEndpoints) {
    try {
      const response = await safeFetch(endpoint, {
        method: "GET",
        headers,
        cache: "no-store",
      });
      if (!response.ok) continue;
      const json = await response.json().catch(() => null);
      const list = Array.isArray(json)
        ? json
        : Array.isArray(json?.data)
          ? json.data
          : Array.isArray(json?.data?.blogs)
            ? json.data.blogs
            : Array.isArray(json?.blogs)
              ? json.blogs
              : [];
      const match = list.find(
        (b) =>
          String(b?.slug || "") === String(idOrSlug) ||
          String(b?.id || b?._id || "") === String(idOrSlug)
      );
      if (match) return match;
    } catch {
      continue;
    }
  }

  return null;
}

export async function getBlogCategories() {
  try {
    const response = await safeFetch(`${url}/blog/all-categories`);
    await logApiFailure(response, "getBlogCategories");
    const { data } = await response.json();
    return data || [];
  } catch (error) {
    console.warn("Error fetching blog categories:", error);
    return [];
  }
}

/* ----------------------------------------------------------------
 * User profile & auth
 * ---------------------------------------------------------------- */

export async function getUserProfile() {
  const token = await getRawToken();
  if (!token) return null;
  try {
    const response = await safeFetch(`${SERVICE_URL}/auth/profile`, {
      next: { tags: ["user-profile"] },
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-type": "application/json",
      },
    });
    await logApiFailure(response, "getUserProfile");
    if (!response.ok) {
      return null;
    }
    const profile = await response.json();
    return response.ok && profile?.success !== false ? profile : null;
  } catch (error) {
    console.warn("Error fetching user profile:", error);
    return null;
  }
}

export async function getPropertyOwnerProfile() {
  return {}
}

export async function getPropertyOwnerInfo(tokenKey) {
  try {
    const response = await safeFetch(
      `${url}/property-owner/fetch-owner-information?token=${tokenKey}`
    );
    await logApiFailure(response, "getPropertyOwnerInfo");
    const { property_owner } = await response.json();
    return property_owner || null;
  } catch (error) {
    console.warn("Error fetching owner info:", error);
    return null;
  }
}

/* ----------------------------------------------------------------
 * User dashboard — saved, notifications, services, bookings
 * ---------------------------------------------------------------- */

export async function getSavedProperties() {
  return []
}

export async function getUnreadNotificationsCount(passedToken) {
  const token = await getRawToken(passedToken);
  if (!token) return 0;
  try {
    const response = await safeFetch(
      "https://services.xpacy.com/api/v1/notifications/unread-count",
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        cache: "no-store",
      }
    );
    await logApiFailure(response, "getUnreadNotificationsCount");
    if (!response.ok) return 0;
    const resData = await response.json().catch(() => null);
    const candidates = [
      resData,
      resData?.data,
      resData?.count,
      resData?.unreadCount,
      resData?.unread,
      resData?.data?.count,
      resData?.data?.unreadCount,
      resData?.data?.unread,
    ];
    for (const candidate of candidates) {
      if (typeof candidate === "number" && Number.isFinite(candidate)) {
        return candidate;
      }
      if (typeof candidate === "string" && candidate.trim() !== "") {
        const parsed = Number(candidate);
        if (Number.isFinite(parsed)) return parsed;
      }
    }
    return 0;
  } catch (error) {
    console.warn("Error fetching unread notifications count:", error);
    return 0;
  }
}
export async function getNotifications(passedToken) {
  const token = await getRawToken(passedToken);
  if (!token) return [];
  try {
    const response = await safeFetch(
      "https://services.xpacy.com/api/v1/notifications?page=1&limit=20&sortBy=createdAt&sortOrder=desc",
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        cache: "no-store",
      }
    );
    await logApiFailure(response, "getNotifications");
    if (!response.ok) return [];
    const json = await response.json().catch(() => null);

    // Normalize common API envelope shapes
    if (Array.isArray(json)) return json;
    if (Array.isArray(json?.data)) return json.data;
    if (Array.isArray(json?.items)) return json.items;
    if (Array.isArray(json?.notifications)) return json.notifications;
    if (Array.isArray(json?.data?.items)) return json.data.items;
    if (Array.isArray(json?.data?.notifications)) return json.data.notifications;
    if (Array.isArray(json?.data?.data)) return json.data.data;

    return [];
  } catch (error) {
    console.warn("Error fetching notifications:", error);
    return [];
  }
}

export async function getUserNotifications(passedToken) {
  return getNotifications(passedToken);
}

export async function getBookedServices() {
  return []
}

export async function getRentedProperties() {
  const token = await getRawToken();
  if (!token) return [];
  try {
    const response = await safeFetch(
      `${SERVICE_URL}/me/rented-properties?page=1&limit=20&sortBy=createdAt&sortOrder=desc`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    await ensureApiSuccess(response, "getRentedProperties");
    const { data } = await response.json();
    return data || [];
  } catch (error) {
    throw toDataServiceError(error, "getRentedProperties");
  }
}

export async function getBookingList() {
  const token = await getRawToken();
  if (!token) return [];
  try {
    const response = await safeFetch(`${SERVICE_URL}/user/fetch-bookings`, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    });
    await ensureApiSuccess(response, "getBookingList");
    const { data } = await response.json();
    return data || [];
  } catch (error) {
    throw toDataServiceError(error, "getBookingList");
  }
}

export async function getBookingSlots() {
  try {
    const response = await safeFetch(`${SERVICE_URL}/bookings/fetch-slots`);
    await logApiFailure(response, "getBookingSlots");
    const { slots } = await response.json();
    return slots || [];
  } catch (error) {
    console.warn("Error fetching booking slots:", error);
    return [];
  }
}

export async function getBookingById(token, id) {
  const raw = await getRawToken(token);
  try {
    const response = await safeFetch(`${SERVICE_URL}/user/fetch-booking/${id}`, {
      headers: { Authorization: `Bearer ${raw}` },
    });
    await ensureApiSuccess(response, "getBookingById");
    const { data } = await response.json();
    return data || null;
  } catch (error) {
    throw toDataServiceError(error, "getBookingById");
  }
}

/* ----------------------------------------------------------------
 * Invoices & payments
 * ---------------------------------------------------------------- */

export async function getInvoice(id) {
  const token = await getRawToken();
  if (!token) return null;
  try {
    const response = await safeFetch(`${SERVICE_URL}/invoices/${id}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    });
    await ensureApiSuccess(response, "getInvoice");
    const invoice = await response.json();
    return response.ok && invoice?.success !== false ? invoice : null;
  } catch (error) {
    throw toDataServiceError(error, "getInvoice");
  }
}

export async function getAdminInvoice(passedToken, id) {
  const token = await getRawToken(passedToken);
  if (!token || !id) return null;

  try {
    const response = await safeFetch(`${SERVICE_URL}/invoices/${encodeURIComponent(id)}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getAdminInvoice");

    const payload = await safeJson(response);
    return payload?.data?.invoice || payload?.data || payload?.invoice || payload || null;
  } catch (error) {
    throw toDataServiceError(error, "getAdminInvoice");
  }
}

export async function getInvoiceById(id) {
  const token = await getRawToken();
  if (!token) return null;
  try {
    const response = await safeFetch(`${SERVICE_URL}/invoices/${id}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-type": "application/json",
      },
    });
    await ensureApiSuccess(response, "getInvoiceById");
    const data = await safeJson(response);
    return data?.data || data?.invoice || data;
  } catch (error) {
    throw toDataServiceError(error, "getInvoiceById");
  }
}

export async function getAllInvoices(organizationId, passedToken, limit = 20, page = 1) {
  const token = await getRawToken(passedToken);
  if (!token) return [];
  try {
    const cookieStore = await cookies();
    const rawOrgId = String(
      organizationId ||
        cookieStore.get("organizationId")?.value ||
        cookieStore.get("organization_id")?.value ||
        ""
    ).trim();
    const resolvedOrgId =
      rawOrgId && rawOrgId !== "undefined" && rawOrgId !== "null"
        ? rawOrgId
        : "";
    const parsedPage = Number(page);
    const safePage = Number.isFinite(parsedPage) && parsedPage > 0 ? Math.floor(parsedPage) : 1;
    const parsedLimit = Number(limit);
    const safeLimit =
      Number.isFinite(parsedLimit) && parsedLimit > 0
        ? Math.min(Math.floor(parsedLimit), 100)
        : 20;
    if (!resolvedOrgId) return [];
    const endpoint = `https://services.xpacy.com/api/v1/invoices?organizationId=${encodeURIComponent(resolvedOrgId)}&page=${safePage}&limit=${safeLimit}&sortBy=createdAt&sortOrder=desc`;
    const response = await safeFetch(endpoint, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });
    console.log(response)


    await ensureApiSuccess(response, "getAllInvoices");
    const payload = await safeJson(response);

    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.data?.data)) return payload.data.data;
    if (Array.isArray(payload?.data?.items)) return payload.data.items;
    if (Array.isArray(payload?.data?.invoices)) return payload.data.invoices;
    if (Array.isArray(payload?.items)) return payload.items;
    if (Array.isArray(payload?.invoices)) return payload.invoices;
    return [];
  } catch (error) {
    throw toDataServiceError(error, "getAllInvoices");
  }
}

export async function getInvoiceList(organizationId, passedToken, limit = 20, page = 1) {
  return getAllInvoices(organizationId, passedToken, limit, page);
}

export async function getPaymentById(id) {
  const cleanId = String(id || "").trim();
  if (!cleanId) return null;
  const token = await getRawToken();
  try {
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/payments/${encodeURIComponent(cleanId)}`,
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
    await ensureApiSuccess(response, "getPaymentById");
    const payload = await safeJson(response);
    const unwrapped =
      payload?.data?.payment ??
      payload?.data ??
      payload?.payment ??
      payload;
    if (!unwrapped || typeof unwrapped !== "object" || Array.isArray(unwrapped)) {
      return null;
    }
    return unwrapped;
  } catch (error) {
    throw toDataServiceError(error, "getPaymentById");
  }
}

export async function getPaymentsForInvoice(invoiceId) {
  return null
}

/* ----------------------------------------------------------------
 * Leases, tenants, units, buildings, owners (management)
 * ---------------------------------------------------------------- */

export async function getLeases({propertyId}) {
  const token = await getRawToken();
  if (!token) return [];
  try {
    const response = await safeFetch(
      `${SERVICE_URL}/properties/${propertyId}/leases`,
      {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getLeases");
    const { data } = await response.json();
    return data || [];
  } catch (error) {
    throw toDataServiceError(error, "getLeases");
  }
}

export async function getAllLeases() {
  const token = await getRawToken();
  try {
    const response = await safeFetch(
      `${SERVICE_URL}/leases?page=1&limit=20&sortBy=createdAt&sortOrder=desc`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getAllLeases");
    const { data } = await response.json();
    return data || [];
  } catch (err) {
    throw toDataServiceError(err, "getAllLeases");
  }
}

export async function getLeaseById(id) {
  const token = await getRawToken();
  try {
    const response = await safeFetch(`${SERVICE_URL}/properties/${id}/leases`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getLeaseById");

    const { data } = await safeJson(response);
    return data;
  } catch (err) {
    throw toDataServiceError(err, "getLeaseById");
  }
}

export async function getSingleLease(leaseId) {
  const token = await getRawToken();
  try {
    const response = await safeFetch(`${SERVICE_URL}/leases/${leaseId}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getSingleLease");

    const result = await safeJson(response);
    return result?.data || result?.lease || result || null;
  } catch (err) {
    throw toDataServiceError(err, "getSingleLease");
  }
}

export async function getAllTenants() {
  const token = await getRawToken();
  try {
    const response = await safeFetch(
      `${SERVICE_URL}/tenants?page=1&limit=20&sortBy=createdAt&sortOrder=desc`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getAllTenants");
    const json = await safeJson(response);
    const data = Array.isArray(json?.data)
      ? json.data
      : Array.isArray(json)
        ? json
        : Array.isArray(json?.items)
          ? json.items
          : [];
    return data && data.length > 0 ? data : SAMPLE_TENANTS;
  } catch (err) {
    if (Array.isArray(SAMPLE_TENANTS) && SAMPLE_TENANTS.length > 0) {
      return SAMPLE_TENANTS;
    }
    throw toDataServiceError(err, "getAllTenants");
  }
}

export async function getTenantById(id) {
  const token = await getRawToken();
  try {
    const response = await safeFetch(`https://services.xpacy.com/api/v1/tenants/${id}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getTenantById");
    const json = await safeJson(response);
    const tenant = json?.data || json || null;
    (tenant)
    if (tenant && typeof tenant === "object" && !Array.isArray(tenant)) {
      return tenant;
    }
  } catch (err) {
    if (id === SAMPLE_TENANT_DETAIL.id) return SAMPLE_TENANT_DETAIL;
    const fallback = SAMPLE_TENANTS.find((t) => t.id === id);
    if (fallback) return fallback;
    throw toDataServiceError(err, "getTenantById");
  }
  if (id === SAMPLE_TENANT_DETAIL.id) return SAMPLE_TENANT_DETAIL;
  const fallback = SAMPLE_TENANTS.find((t) => t.id === id);
  return fallback || null;
}

export async function getAllUnits(propertyId) {
  const token = await getRawToken();
  try {
    const response = await safeFetch(
      `${SERVICE_URL}/properties/${propertyId}/units?page=1&limit=20&sortBy=createdAt&sortOrder=desc`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getAllUnits");
    const { data } = await response.json();
    return data || [];
  } catch (err) {
    throw toDataServiceError(err, "getAllUnits");
  }
}

export async function getUnitById(id) {
  const token = await getRawToken();
  try {
    const response = await safeFetch(`${SERVICE_URL}/units/${id}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getUnitById");
    const  data  = await safeJson(response);
    return data || null;
  } catch (error) {
    throw toDataServiceError(error, "getUnitById");
  }
}

export async function getUnitInventory(
  unitId,
  { page = 1, limit = 20, sortBy = "createdAt", sortOrder = "desc" } = {}
) {
  const token = await getRawToken();
  const cleanUnitId = String(unitId || "").trim();
  if (!token || !cleanUnitId) return [];
  try {
    const parsedPage = Number(page);
    const safePage = Number.isFinite(parsedPage) && parsedPage > 0 ? Math.floor(parsedPage) : 1;
    const parsedLimit = Number(limit);
    const safeLimit =
      Number.isFinite(parsedLimit) && parsedLimit > 0
        ? Math.min(Math.floor(parsedLimit), 100)
        : 20;
    const endpoint = `https://services.xpacy.com/api/v1/units/${encodeURIComponent(cleanUnitId)}/inventory?page=${safePage}&limit=${safeLimit}&sortBy=${encodeURIComponent(sortBy)}&sortOrder=${encodeURIComponent(sortOrder)}`;
    const response = await safeFetch(endpoint, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getUnitInventory");
    const payload = await safeJson(response);

    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.data?.data)) return payload.data.data;
    if (Array.isArray(payload?.data?.items)) return payload.data.items;
    if (Array.isArray(payload?.data?.inventory)) return payload.data.inventory;
    if (Array.isArray(payload?.items)) return payload.items;
    if (Array.isArray(payload?.inventory)) return payload.inventory;
    return [];
  } catch (error) {
    throw toDataServiceError(error, "getUnitInventory");
  }
}

export async function getUnitUtilityReadings(
  unitId,
  { page = 1, limit = 20, sortBy = "createdAt", sortOrder = "desc", dateFrom = "", dateTo = "" } = {}
) {
  const token = await getRawToken();
  const cleanUnitId = String(unitId || "").trim();
  if (!token || !cleanUnitId) return [];
  try {
    const parsedPage = Number(page);
    const safePage = Number.isFinite(parsedPage) && parsedPage > 0 ? Math.floor(parsedPage) : 1;
    const parsedLimit = Number(limit);
    const safeLimit =
      Number.isFinite(parsedLimit) && parsedLimit > 0
        ? Math.min(Math.floor(parsedLimit), 100)
        : 20;
    const params = new URLSearchParams({
      page: String(safePage),
      limit: String(safeLimit),
      sortBy: String(sortBy || "createdAt"),
      sortOrder: String(sortOrder || "desc"),
    });
    if (dateFrom && String(dateFrom).trim()) params.set("dateFrom", String(dateFrom).trim());
    if (dateTo && String(dateTo).trim()) params.set("dateTo", String(dateTo).trim());
    const endpoint = `https://services.xpacy.com/api/v1/units/${encodeURIComponent(cleanUnitId)}/utility-readings?${params.toString()}`;
    const response = await safeFetch(endpoint, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getUnitUtilityReadings");
    const payload = await safeJson(response);
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.data?.data)) return payload.data.data;
    if (Array.isArray(payload?.data?.items)) return payload.data.items;
    if (Array.isArray(payload?.data?.readings)) return payload.data.readings;
    if (Array.isArray(payload?.items)) return payload.items;
    if (Array.isArray(payload?.readings)) return payload.readings;
    return [];
  } catch (error) {
    throw toDataServiceError(error, "getUnitUtilityReadings");
  }
}

export async function getUnitBlockedDates(
  unitId,
  { page = 1, limit = 20, sortBy = "createdAt", sortOrder = "desc", from = "", to = "" } = {}
) {
  const token = await getRawToken();
  const cleanUnitId = String(unitId || "").trim();
  if (!token || !cleanUnitId) return [];
  try {
    const parsedPage = Number(page);
    const safePage = Number.isFinite(parsedPage) && parsedPage > 0 ? Math.floor(parsedPage) : 1;
    const parsedLimit = Number(limit);
    const safeLimit =
      Number.isFinite(parsedLimit) && parsedLimit > 0
        ? Math.min(Math.floor(parsedLimit), 100)
        : 20;
    const params = new URLSearchParams({
      page: String(safePage),
      limit: String(safeLimit),
      sortBy: String(sortBy || "createdAt"),
      sortOrder: String(sortOrder || "desc"),
    });
    if (from && String(from).trim()) params.set("from", String(from).trim());
    if (to && String(to).trim()) params.set("to", String(to).trim());
    const endpoint = `https://services.xpacy.com/api/v1/units/${encodeURIComponent(cleanUnitId)}/blocked-dates?${params.toString()}`;
    const response = await safeFetch(endpoint, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getUnitBlockedDates");
    const payload = await safeJson(response);
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.data?.data)) return payload.data.data;
    if (Array.isArray(payload?.data?.items)) return payload.data.items;
    if (Array.isArray(payload?.data?.blockedDates)) return payload.data.blockedDates;
    if (Array.isArray(payload?.items)) return payload.items;
    if (Array.isArray(payload?.blockedDates)) return payload.blockedDates;
    return [];
  } catch (error) {
    throw toDataServiceError(error, "getUnitBlockedDates");
  }
}

export async function getUnitReviews(
  unitId,
  { page = 1, limit = 20, sortBy = "createdAt", sortOrder = "desc" } = {}
) {
  const cleanUnitId = String(unitId || "").trim();
  if (!cleanUnitId) return [];
  try {
    const token = await getRawToken().catch(() => "");
    const parsedPage = Number(page);
    const safePage = Number.isFinite(parsedPage) && parsedPage > 0 ? Math.floor(parsedPage) : 1;
    const parsedLimit = Number(limit);
    const safeLimit =
      Number.isFinite(parsedLimit) && parsedLimit > 0
        ? Math.min(Math.floor(parsedLimit), 100)
        : 20;
    const endpoint = `https://services.xpacy.com/api/v1/units/${encodeURIComponent(cleanUnitId)}/reviews?page=${safePage}&limit=${safeLimit}&sortBy=${encodeURIComponent(sortBy)}&sortOrder=${encodeURIComponent(sortOrder)}`;
    const response = await safeFetch(endpoint, {
      method: "GET",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        Accept: "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getUnitReviews");
    const payload = await safeJson(response);
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.data?.data)) return payload.data.data;
    if (Array.isArray(payload?.data?.items)) return payload.data.items;
    if (Array.isArray(payload?.data?.reviews)) return payload.data.reviews;
    if (Array.isArray(payload?.items)) return payload.items;
    if (Array.isArray(payload?.reviews)) return payload.reviews;
    return [];
  } catch (error) {
    throw toDataServiceError(error, "getUnitReviews");
  }
}

export async function getUnitReviewSummary(unitId) {
  const cleanUnitId = String(unitId || "").trim();
  if (!cleanUnitId) return null;
  try {
    const token = await getRawToken().catch(() => "");
    const endpoint = `https://services.xpacy.com/api/v1/units/${encodeURIComponent(cleanUnitId)}/reviews/summary`;
    const response = await safeFetch(endpoint, {
      method: "GET",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        Accept: "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getUnitReviewSummary");
    const payload = await safeJson(response);
    return payload?.data?.summary ?? payload?.data ?? payload?.summary ?? payload ?? null;
  } catch (error) {
    throw toDataServiceError(error, "getUnitReviewSummary");
  }
}

export async function getPropertyReviews(
  propertyId,
  { page = 1, limit = 20, sortBy = "createdAt", sortOrder = "desc" } = {}
) {
  const cleanPropertyId = String(propertyId || "").trim();
  if (!cleanPropertyId) return [];
  try {
    const token = await getRawToken().catch(() => "");
    const parsedPage = Number(page);
    const safePage = Number.isFinite(parsedPage) && parsedPage > 0 ? Math.floor(parsedPage) : 1;
    const parsedLimit = Number(limit);
    const safeLimit =
      Number.isFinite(parsedLimit) && parsedLimit > 0
        ? Math.min(Math.floor(parsedLimit), 100)
        : 20;
    const endpoint = `https://services.xpacy.com/api/v1/properties/${encodeURIComponent(cleanPropertyId)}/reviews?page=${safePage}&limit=${safeLimit}&sortBy=${encodeURIComponent(sortBy)}&sortOrder=${encodeURIComponent(sortOrder)}`;
    const response = await safeFetch(endpoint, {
      method: "GET",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (response.status === 404 || response.status === 405) {
      const rawUnits = await getAllUnits(cleanPropertyId).catch(() => []);
      const units = Array.isArray(rawUnits)
        ? rawUnits
        : Array.isArray(rawUnits?.data)
          ? rawUnits.data
          : [];
      if (units.length === 0) return [];
      const settled = await Promise.allSettled(
        units.map(async (u) => {
          const uid = String(u?.id || u?._id || "").trim();
          if (!uid) return [];
          const unitReviews = await getUnitReviews(uid, { page: safePage, limit: safeLimit, sortBy, sortOrder });
          return (Array.isArray(unitReviews) ? unitReviews : []).map((rev) => ({
            ...rev,
            unit: rev?.unit || { id: uid, unitNumber: u?.unitNumber, name: u?.name },
          }));
        })
      );
      const seen = new Set();
      const merged = [];
      for (const r of settled) {
        if (r.status !== "fulfilled" || !Array.isArray(r.value)) continue;
        for (const rev of r.value) {
          const rid = String(rev?.id || rev?._id || "").trim();
          if (rid && seen.has(rid)) continue;
          if (rid) seen.add(rid);
          merged.push(rev);
        }
      }
      return merged.sort((a, b) => {
        const ta = new Date(a?.createdAt || 0).getTime() || 0;
        const tb = new Date(b?.createdAt || 0).getTime() || 0;
        return tb - ta;
      });
    }
    await ensureApiSuccess(response, "getPropertyReviews");
    const payload = await safeJson(response);
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.data?.data)) return payload.data.data;
    if (Array.isArray(payload?.data?.items)) return payload.data.items;
    if (Array.isArray(payload?.data?.reviews)) return payload.data.reviews;
    if (Array.isArray(payload?.items)) return payload.items;
    if (Array.isArray(payload?.reviews)) return payload.reviews;
    return [];
  } catch (error) {
    throw toDataServiceError(error, "getPropertyReviews");
  }
}

export async function getAllBuildings(propertyId) {
  const token = await getRawToken();
  try {
    const response = await safeFetch(
      `${SERVICE_URL}/properties/${propertyId}/buildings?page=1&limit=20&sortBy=createdAt&sortOrder=desc`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getAllBuildings");
    const { data } = await response.json();
    return data || [];
  } catch (err) {
    throw toDataServiceError(err, "getAllBuildings");
  }
}

export async function getBuildingById(propertyId, id) {
  const token = await getRawToken();
  try {
    const response = await safeFetch(`${SERVICE_URL}/buildings/${propertyId}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getBuildingById");
    const  data  = await response.json();
    return data || null;
  } catch (err) {
    throw toDataServiceError(err, "getBuildingById");
  }
}

export async function getAllPropertyOwners() {
  const token = await getRawToken();
  try {
    const response = await safeFetch(
      `${SERVICE_URL}/owners?page=1&limit=20&sortBy=createdAt&sortOrder=desc`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getAllPropertyOwners");
    const { data } = await response.json();
    return data || [];
  } catch (err) {
    throw toDataServiceError(err, "getAllPropertyOwners");
  }
}

export async function getPropertyOwnerById(id) {
  const token = await getRawToken();
  try {
    const response = await safeFetch(`${SERVICE_URL}/owners/${id}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getPropertyOwnerById");
    const { data } = await response.json();
    return data || null;
  } catch (err) {
    throw toDataServiceError(err, "getPropertyOwnerById");
  }
}

/* ----------------------------------------------------------------
 * Maintenance, expenses, documents
 * ---------------------------------------------------------------- */

export async function getAllMaintenanceRequest(propertyId) {
  const token = await getRawToken();
  try {
    const response = await safeFetch(
      `${SERVICE_URL}/properties/${propertyId}/maintenance?page=1&limit=20&sortBy=createdAt&sortOrder=desc`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }
    );
    console.log(response)
    await ensureApiSuccess(response, "getAllMaintenanceRequest");
    const data = await response.json();
    return data || [];
  } catch (err) {
    throw toDataServiceError(err, "getAllMaintenanceRequest");
  }
}

export async function getMaintenanceById(id) {
  const token = await getRawToken();
  try {
    const response = await safeFetch(`${SERVICE_URL}/maintenance/${id}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getMaintenanceById");
    const json = await response.json();
    return json?.data ?? json?.maintenance ?? json ?? null;
  } catch (err) {
    throw toDataServiceError(err, "getMaintenanceById");
  }
}

export async function getAllExpenses(organisationId) {
  const cookieStore = await cookies();
  const token = await getRawToken();
  if (!token) return [];

  const rawOrgId =
    organisationId ||
    cookieStore.get("organizationId")?.value ||
    cookieStore.get("organization_id")?.value ||
    "";
  const resolvedOrgId =
    typeof rawOrgId === "string" &&
    rawOrgId.trim() &&
    rawOrgId !== "undefined" &&
    rawOrgId !== "null"
      ? rawOrgId.trim()
      : "";

  const headers = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  const candidates = [];
  if (resolvedOrgId) {
    candidates.push(
      `${SERVICE_URL}/expenses?organizationId=${encodeURIComponent(resolvedOrgId)}&page=1&limit=20&sortBy=createdAt&sortOrder=desc`,
      `${SERVICE_URL}/expenses?organizationId=${encodeURIComponent(resolvedOrgId)}`
    );
  }
  candidates.push(`${SERVICE_URL}/expenses`);

  try {
    let response = null;
    let lastUrl = candidates[0];

    for (const url of candidates) {
      lastUrl = url;
      response = await safeFetch(url, {
        method: "GET",
        headers,
        cache: "no-store",
      });
      if (response.ok) break;
      if (response.status !== 400) break;
    }

    if (!response.ok) {
      let errBody = null;
      try {
        errBody = await response.clone().json();
      } catch {
        errBody = await response.clone().text().catch(() => null);
      }
      ("getAllExpenses error body:", {
        url: lastUrl,
        status: response.status,
        resolvedOrgId,
        body: errBody,
      });
    }

    await ensureApiSuccess(response, "getAllExpenses");
    const json = await response.json();
    return (
      [json, json?.data, json?.expenses, json?.data?.expenses].find(
        Array.isArray
      ) || []
    );
  } catch (err) {
    throw toDataServiceError(err, "getAllExpenses");
  }
}

export async function getExpenseById(id) {
  const token = await getRawToken();
  if (!token || !id) return null;
  try {
    const response = await safeFetch(
      `${SERVICE_URL}/expenses/${encodeURIComponent(id)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getExpenseById");
    const json = await response.json();
    return json?.data?.expense || json?.data || json?.expense || json || null;
  } catch (err) {
    throw toDataServiceError(err, "getExpenseById");
  }
}

export async function getAllDocuments(options = {}) {
  const token = await getRawToken();
  if (!token) return [];
  const params = new URLSearchParams({
    page: "1",
    limit: "50",
    sortBy: "createdAt",
    sortOrder: "desc",
  });
  if (options?.propertyId) params.set("propertyId", String(options.propertyId));
  if (options?.organizationId) {
    params.set("organizationId", String(options.organizationId));
  }
  try {
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/documents?${params.toString()}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getAllDocuments");
    const payload = await response.json();
    const list =
      [payload, payload?.data, payload?.documents, payload?.data?.documents].find(
        Array.isArray
      ) || [];
    if (options?.propertyId) {
      const targetId = String(options.propertyId);
      const filtered = list.filter(
        (d) =>
          String(d?.propertyId || d?.property?.id || d?.property?._id || "") ===
          targetId
      );
      return filtered;
    }
    return list;
  } catch (error) {
    throw toDataServiceError(error, "getAllDocuments");
  }
}

export async function getDocumentById(id) {
  const token = await getRawToken();
  if (!token || !id) return null;
  try {
    const response = await safeFetch(`${SERVICE_URL}/documents/${encodeURIComponent(id)}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getDocumentById");
    const payload = await response.json();
    return payload?.data?.document || payload?.data || payload?.document || payload || null;
  } catch (error) {
    throw toDataServiceError(error, "getDocumentById");
  }
}

function normalizeMediaRecord(item, fallbackProp = null) {
  if (!item || typeof item !== "object") return item;
  const nested = item?.media && typeof item.media === "object" ? item.media : null;
  const recordId = String(item?.id || item?._id || "").trim();
  const resolvedMediaId = String(
    item?.mediaId || nested?.id || nested?._id || recordId || ""
  ).trim();
  const rawUrl = String(
    item?.rawUrl ||
      item?.url ||
      nested?.url ||
      nested?.secureUrl ||
      nested?.fileUrl ||
      item?.fileUrl ||
      ""
  ).trim();
  const resolvedUrl = resolveMediaUrl(rawUrl);
  const resolvedFileName =
    item?.fileName ||
    nested?.fileName ||
    nested?.originalName ||
    nested?.name ||
    item?.name ||
    "";
  const resolvedMimeType =
    item?.mimeType || nested?.mimeType || nested?.contentType || "";
  const resolvedFileSize =
    item?.fileSize ?? nested?.fileSize ?? nested?.size ?? null;
  const resolvedKind =
    item?.kind ||
    nested?.kind ||
    item?.type ||
    nested?.type ||
    (String(resolvedMimeType).toLowerCase().startsWith("video/")
      ? "VIDEO"
      : "IMAGE");
  const resolvedPropertyId =
    item?.propertyId ||
    item?.property?.id ||
    fallbackProp?.id ||
    fallbackProp?._id ||
    "";

  return {
    ...item,
    id: recordId || resolvedMediaId,
    mediaId: resolvedMediaId,
    uploadedById: item?.uploadedById || nested?.uploadedById || "",
    createdAt:
      item?.createdAt || nested?.createdAt || item?.created_at || "",
    updatedAt:
      item?.updatedAt || nested?.updatedAt || item?.updated_at || "",
    propertyId: resolvedPropertyId,
    propertyName:
      item?.propertyName ||
      item?.property?.name ||
      fallbackProp?.name ||
      fallbackProp?.property_name ||
      fallbackProp?.title ||
      "",
    unitId: item?.unitId || item?.unit?.id || "",
    unitName:
      item?.unitName ||
      item?.unit?.name ||
      item?.unit?.unitNumber ||
      item?.unit?.code ||
      "",
    isPropertyMedia: Boolean(resolvedPropertyId),
    rawUrl,
    url: resolvedUrl,
    fileName: resolvedFileName,
    fileSize: resolvedFileSize,
    mimeType: resolvedMimeType,
    kind: resolvedKind,
    caption: item?.caption ?? "",
    sortOrder: item?.sortOrder ?? 0,
  };
}

export async function getAllMedia(propertyId = "", unitId = "") {

  const token = await getRawToken();
  const isObj = propertyId && typeof propertyId === "object";
  const resolvedPropertyId = String(
    isObj ? propertyId?.propertyId || propertyId?.id || "" : propertyId || ""
  ).trim();
  const resolvedUnitId = String(
    isObj ? propertyId?.unitId || unitId || "" : unitId || ""
  ).trim();

  if (!resolvedPropertyId) return [];

  const endpoint = resolvedUnitId
    ? `${SERVICE_URL}/property-media/property/${encodeURIComponent(resolvedPropertyId)}?unitId=${encodeURIComponent(resolvedUnitId)}`
    : `${SERVICE_URL}/property-media/property/${encodeURIComponent(resolvedPropertyId)}`;

  try {
    const response = await safeFetch(endpoint, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      cache: "no-store",
    });

    if (!token && !response.ok) return [];
    await ensureApiSuccess(response, "getAllMedia");
    const payload = await response.json();
    ("payload",payload)

    const list =
      [
        payload,
        payload?.data,
        payload?.media,
        payload?.items,
        payload?.data?.media,
        payload?.data?.items,
        payload?.data?.data,
      ].find(Array.isArray) || [];

    return list.map((item) =>
      normalizeMediaRecord(
        {
          ...item,
          unitId: item?.unitId || item?.unit?.id || resolvedUnitId,
        },
        { id: resolvedPropertyId }
      )
    );
  } catch (error) {
    throw toDataServiceError(error, "getAllMedia");
  }
}

export async function getAllMediaForListing(propertyId = "", unitId = "") {

  const isObj = propertyId && typeof propertyId === "object";
  const resolvedPropertyId = String(
    isObj ? propertyId?.propertyId || propertyId?.id || "" : propertyId || ""
  ).trim();
  const resolvedUnitId = String(
    isObj ? propertyId?.unitId || unitId || "" : unitId || ""
  ).trim();

  if (!resolvedPropertyId || !resolvedUnitId) return [];

  const token = await getRawToken();
  const endpoint = `https://services.xpacy.com/api/v1/property-media/property/${encodeURIComponent(resolvedPropertyId)}?unitId=${encodeURIComponent(resolvedUnitId)}`;

  try {
    const response = await safeFetch(endpoint, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      cache: "no-store",
    });

    if (!token && !response.ok) return [];
    await ensureApiSuccess(response, "getAllMediaForListing");
    const payload = await response.json();

    const list =
      [
        payload,
        payload?.data,
        payload?.media,
        payload?.items,
        payload?.data?.media,
        payload?.data?.items,
        payload?.data?.data,
      ].find(Array.isArray) || [];

    return list.map((item) =>
      normalizeMediaRecord(
        {
          ...item,
          unitId: item?.unitId || item?.unit?.id || resolvedUnitId,
        },
        { id: resolvedPropertyId }
      )
    );
  } catch (error) {
    throw toDataServiceError(error, "getAllMediaForListing");
  }
}

export async function getUploadedMediaLibrary() {
  const token = await getRawToken();
  if (!token) return [];

  try {
    const response = await safeFetch(
      `${SERVICE_URL}/media?page=1&limit=100&sortBy=createdAt&sortOrder=desc`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        cache: "no-store",
      }
    );
    if (!response.ok) return [];
    const payload = await response.json().catch(() => null);
    const list =
      [
        payload,
        payload?.data,
        payload?.media,
        payload?.items,
        payload?.data?.media,
        payload?.data?.items,
        payload?.data?.data,
      ].find(Array.isArray) || [];
    return list.map((item) => normalizeMediaRecord(item));
  } catch {
    return [];
  }
}

export async function getOrganizationMedia(passedOrgId = "", options = {}) {
  const token = await getRawToken();
  if (!token) return { media: [], properties: [] };

  let selectedOrgId = String(passedOrgId || "").trim();
  if (!selectedOrgId) {
    try {
      const cookieStore = await cookies();
      selectedOrgId = String(
        cookieStore.get("organizationId")?.value ||
          cookieStore.get("organization_id")?.value ||
          ""
      ).trim();
    } catch {
      selectedOrgId = "";
    }
  }

  const propResults = await Promise.allSettled([
    selectedOrgId ? getOrganizationProperties(selectedOrgId) : Promise.resolve([]),
    getMyProperties(),
    getManagedProperties(),
    getUploadedMediaLibrary(),
  ]);

  const unwrap = (res) =>
    res.status === "fulfilled" && Array.isArray(res.value) ? res.value : [];

  const orgProps = unwrap(propResults[0]);
  const orgPropIds = new Set(
    orgProps.map((p) => String(p?.id || p?._id || "").trim()).filter(Boolean)
  );

  const combined = [...orgProps, ...unwrap(propResults[1]), ...unwrap(propResults[2])];
  const propertyMap = new Map();
  for (const prop of combined) {
    const pid = String(prop?.id || prop?._id || "").trim();
    if (!pid) continue;
    if (selectedOrgId) {
      const pOrgId = String(
        prop?.organizationId ||
          prop?.organization_id ||
          prop?.organization?.id ||
          prop?.organization?._id ||
          ""
      ).trim();
      if (pOrgId && pOrgId !== selectedOrgId) continue;
      if (!pOrgId && orgPropIds.size > 0 && !orgPropIds.has(pid)) continue;
    }
    if (!propertyMap.has(pid)) {
      propertyMap.set(pid, prop);
    }
  }

  const properties = Array.from(propertyMap.values());
  const standaloneMedia = unwrap(propResults[3]);
  const requestedPropertyId = String(options?.propertyId || "").trim();
  const requestedUnitId = String(options?.unitId || "").trim();

  if (requestedPropertyId) {
    const directMedia = await getAllMedia(
      requestedPropertyId,
      requestedUnitId
    ).catch(() => []);
    const matchedProp = propertyMap.get(requestedPropertyId) || { id: requestedPropertyId };
    return {
      media: directMedia.map((item) => normalizeMediaRecord(item, matchedProp)),
      properties,
    };
  }

  // Fetch property-level and unit-level media for every property via PropertyMediaController_findByProperty
  const perPropertyBatches = await Promise.allSettled(
    properties.map(async (prop) => {
      const pid = String(prop?.id || prop?._id || "").trim();
      const [propMediaRes, unitsRes] = await Promise.allSettled([
        getAllMedia(pid).catch(() => []),
        getAllUnits(pid).catch(() => []),
      ]);

      const propMedia =
        propMediaRes.status === "fulfilled" && Array.isArray(propMediaRes.value)
          ? propMediaRes.value.map((item) => normalizeMediaRecord(item, prop))
          : [];

      const units =
        unitsRes.status === "fulfilled" && Array.isArray(unitsRes.value)
          ? unitsRes.value
          : [];

      if (units.length === 0) {
        return propMedia;
      }

      const unitMediaResults = await Promise.allSettled(
        units.map((unit) => {
          const uid = String(unit?.id || unit?._id || "").trim();
          return uid ? getAllMedia(pid, uid).catch(() => []) : Promise.resolve([]);
        })
      );

      const unitMedia = [];
      unitMediaResults.forEach((uRes, uIdx) => {
        if (uRes.status !== "fulfilled" || !Array.isArray(uRes.value)) return;
        const unit = units[uIdx];
        const unitLabel = unit?.name || unit?.unitNumber || unit?.code || "";
        for (const rawItem of uRes.value) {
          unitMedia.push(
            normalizeMediaRecord(
              {
                ...rawItem,
                unitId: rawItem?.unitId || unit?.id || unit?._id || "",
                unitName: rawItem?.unitName || unitLabel,
              },
              prop
            )
          );
        }
      });

      return [...propMedia, ...unitMedia];
    })
  );

  const mediaMap = new Map();
  for (const batch of perPropertyBatches) {
    if (batch.status !== "fulfilled" || !Array.isArray(batch.value)) continue;
    for (const item of batch.value) {
      const key = String(item?.id || item?.mediaId || item?.url || "").trim();
      if (!key || mediaMap.has(key)) continue;
      mediaMap.set(key, item);
    }
  }

  for (const rawItem of standaloneMedia) {
    const item = normalizeMediaRecord(rawItem);
    const key = String(item?.mediaId || item?.id || item?.url || "").trim();
    if (!key) continue;
    const alreadyPresent = Array.from(mediaMap.values()).some(
      (existing) =>
        (item.mediaId && existing.mediaId === item.mediaId) ||
        (item.url && existing.url === item.url)
    );
    if (!alreadyPresent && !mediaMap.has(key)) {
      mediaMap.set(key, item);
    }
  }

  const media = Array.from(mediaMap.values()).sort((a, b) => {
    const da = new Date(a?.createdAt || a?.created_at || 0).getTime();
    const db = new Date(b?.createdAt || b?.created_at || 0).getTime();
    return db - da;
  });

  return { media, properties };
}

export async function getMediaById(id) {
  const token = await getRawToken();
  if (!token || !id) return null;
  try {
    const response = await safeFetch(
      `${SERVICE_URL}/property-media/${encodeURIComponent(id)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getMediaById");
    const payload = await response.json();
    const raw =
      payload?.data?.media ||
      payload?.data ||
      payload?.media ||
      payload ||
      null;
    return raw ? normalizeMediaRecord(raw) : null;
  } catch (error) {
    throw toDataServiceError(error, "getMediaById");
  }
}

export async function getAuditLogs(options = {}) {
  const token = await getRawToken();
  if (!token) return [];

  const propertyId = String(options?.propertyId || "").trim();
  const organizationId = String(options?.organizationId || "").trim();
  if (!propertyId && !organizationId) return [];

  const params = new URLSearchParams({
    page: String(options?.page || 1),
    limit: String(options?.limit || 20),
    sortBy: "createdAt",
    sortOrder: "desc",
  });

  const endpoint = propertyId
    ? `${SERVICE_URL}/audit/property/${encodeURIComponent(propertyId)}?${params.toString()}`
    : `${SERVICE_URL}/audit/organization/${encodeURIComponent(organizationId)}?${params.toString()}`;

  try {
    const response = await safeFetch(endpoint, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    if (!response.ok) {
      await logApiFailure(response, "getAuditLogs");
      return [];
    }
    const payload = await response.json();
    (payload)

    return (
      [
        payload,
        payload?.data,
        payload?.logs,
        payload?.auditLogs,
        payload?.items,
        payload?.data?.logs,
        payload?.data?.auditLogs,
        payload?.data?.items,
        payload?.data?.data,
      ].find(Array.isArray) || []
    );
  } catch (error) {
    console.warn("getAuditLogs error:", error?.message);
    return [];
  }
}

/* ----------------------------------------------------------------
 * Organizations, users, members
 * ---------------------------------------------------------------- */
export async function getAllAdminOrganization(){
 const token = await getRawToken();
  try {
    const response = await safeFetch(
      `${SERVICE_URL}/admin/organizations?page=1&limit=20&sortBy=createdAt&sortOrder=desc`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-type": "application/json",
        },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getAllAdminOrganization");
    const  data  = await response.json();
    return data || [];
  } catch (err) {
    throw toDataServiceError(err, "getAllAdminOrganization");
  }  
}

export async function getAdminOrganizationById(id) {
  const token = await getRawToken();
  try {
    const response = await safeFetch(`${SERVICE_URL}/admin/organizations/${id}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getAdminOrganizationById");
    const data = await response.json();
    return data || null;
  } catch (err) {
    throw toDataServiceError(err, "getAdminOrganizationById");
  }
}

export async function getAdminOrganizationMembers(id, limit = 100) {
  const token = await getRawToken();
  try {
    const response = await safeFetch(
      `${SERVICE_URL}/admin/organizations/${id}/members?page=1&limit=${encodeURIComponent(limit)}&sortBy=createdAt&sortOrder=desc`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getAdminOrganizationMembers");
    const { data } = await response.json();
    return data || [];
  } catch (err) {
    throw toDataServiceError(err, "getAdminOrganizationMembers");
  }
}
export async function getAllOrganization({ throwOnError = false } = {}) {
  const token = await getRawToken();
  try {
    const response = await safeFetch(
      `${SERVICE_URL}/organizations?page=1&limit=20&sortBy=createdAt&sortOrder=desc`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-type": "application/json",
        },
        cache: "no-store",
      }
    );
    if (throwOnError) {
      await ensureApiSuccess(response, "getAllOrganization");
    } else {
      await logApiFailure(response, "getAllOrganization");
    }
    const { data } = await response.json();
    console.log(data)

    return data || [];
  } catch (err) {
    if (throwOnError) throw toDataServiceError(err, "getAllOrganization");
    console.warn(err);
    return [];
  }
}

export async function getOrganizationById(id) {
  const token = await getRawToken();
  try {
    const response = await safeFetch(`${SERVICE_URL}/organizations/${id}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getOrganizationById");
    const data = await response.json();
    return data || null;
  } catch (err) {
    throw toDataServiceError(err, "getOrganizationById");
  }
}

export async function getPublicOrganizationById(id) {
  if (!id) return null;
  try {
    const token = await getRawToken();
    const response = await safeFetch(`${SERVICE_URL}/organizations/${encodeURIComponent(id)}`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      cache: "no-store",
    });
    await logApiFailure(response, "getPublicOrganizationById");
    if (!response.ok) return null;
    const payload = await response.json();
    return payload?.organization || payload?.data?.organization || payload?.data || payload || null;
  } catch (error) {
    console.warn("Error fetching public organization:", error);
    return null;
  }
}

export function getOrganizationIdFromProperty(property) {
  const value = property?.organizationId || property?.organization_id || property?.organization?.id || property?.organization?._id;
  return String(value?.id || value?._id || value || "");
}

export function filterPropertiesByOrganization(properties, organizationId) {
  if (!Array.isArray(properties) || !organizationId) return [];
  return properties.filter((property) => {
    const propertyOrganizationId = getOrganizationIdFromProperty(property);
    // These results were requested from an organization-scoped endpoint; retain
    // records that omit the relation field, but reject explicitly mismatched IDs.
    return !propertyOrganizationId || propertyOrganizationId === String(organizationId);
  });
}

export async function getOrganizationMembers(id) {
  if (!id) return [];
  const token = await getRawToken();
  try {
    const response = await safeFetch(
      `${SERVICE_URL}/organizations/${encodeURIComponent(id)}/members?page=1&limit=100&sortBy=createdAt&sortOrder=desc`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getOrganizationMembers");
    const payload = await response.json();
    return (
      [
        payload?.data?.members,
        payload?.data?.items,
        payload?.data?.memberships,
        payload?.data?.data,
        payload?.data,
        payload?.members,
        payload?.items,
        payload?.memberships,
        payload,
      ].find(Array.isArray) || []
    );
  } catch (err) {
    throw toDataServiceError(err, "getOrganizationMembers");
  }
}

export async function getAllUsers(passedToken, limit = 20) {
  const token = await getRawToken(passedToken);
  try {
    const response = await safeFetch(
      `${SERVICE_URL}/admin/users?page=1&limit=20&sortBy=createdAt&sortOrder=desc`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-type": "application/json",
        },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getAllUsers");
    const {data} = await response.json();
return data || [];
  } catch (error) {
    throw toDataServiceError(error, "getAllUsers");
  }
}

export async function getUserById(id) {
  const token = await getRawToken();
  try {
    const response = await safeFetch(`https://services.xpacy.com/api/v1/users/${id}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getUserById");
    const data = await response.json();
    (data)
    return data || null;
  } catch (err) {
    throw toDataServiceError(err, "getUserById");
  }
}

/* ----------------------------------------------------------------
 * Property management (organizations)
 * ---------------------------------------------------------------- */

export async function getAllProperties(organizationId, passedToken) {
  const orgId = String(
    typeof organizationId === "object" && organizationId !== null
      ? organizationId.organizationId || ""
      : organizationId || ""
  ).trim();
  if (!orgId) return [];
  const token = await getRawToken(passedToken);
  try {
    const properties = [];
    const seen = new Set();
    let totalPages = 1;
    for (let page = 1; page <= totalPages; page += 1) {
      const response = await safeFetch(
        `https://services.xpacy.com/api/v1/properties?organizationId=${encodeURIComponent(orgId)}&page=${page}&limit=20&sortBy=createdAt&sortOrder=desc`,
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
      await logApiFailure(response, "getAllProperties");
      if (!response.ok) break;
      const payload = await response.json().catch(() => null);
      const pageProperties = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data)
          ? payload.data
          : Array.isArray(payload?.properties)
            ? payload.properties
            : Array.isArray(payload?.items)
              ? payload.items
              : Array.isArray(payload?.data?.properties)
                ? payload.data.properties
                : Array.isArray(payload?.data?.items)
                  ? payload.data.items
                  : Array.isArray(payload?.data?.data)
                    ? payload.data.data
                    : [];
      if (pageProperties.length === 0) break;
      for (const prop of pageProperties) {
        const id = String(prop?.id ?? prop?._id ?? prop?.propertyId ?? "").trim();
        if (id) {
          if (seen.has(id)) continue;
          seen.add(id);
        }
        properties.push(prop);
      }
      const meta =
        payload?.meta ||
        payload?.pagination ||
        payload?.data?.meta ||
        payload?.data?.pagination;
      totalPages = Math.min(Math.max(page, Number(meta?.totalPages) || 1), 25);
    }
    return properties;
  } catch (err) {
    console.warn("getAllProperties error:", err);
    return [];
  }
}

export async function getOrganizationProperties(organizationId) {
  if (!organizationId) return [];
  const token = await getRawToken();
  try {
    const properties = [];
    let totalPages = 1;
    for (let page = 1; page <= totalPages; page += 1) {
      const response = await safeFetch(
        `${SERVICE_URL}/properties?page=${page}&limit=20&sortBy=createdAt&sortOrder=desc`,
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
      await logApiFailure(response, "getOrganizationProperties");
      if (!response.ok) break;
      const payload = await response.json();
      const pageProperties = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data)
          ? payload.data
          : Array.isArray(payload?.properties)
            ? payload.properties
            : Array.isArray(payload?.data?.properties)
              ? payload.data.properties
              : Array.isArray(payload?.data?.data)
                ? payload.data.data
              : [];
      properties.push(...pageProperties);
      const meta = payload?.meta || payload?.pagination || payload?.data?.meta || payload?.data?.pagination;
      totalPages = Math.min(Math.max(page, Number(meta?.totalPages) || 1), 25);
    }
    return filterPropertiesByOrganization(properties, organizationId);
  } catch (err) {
    console.warn(err);
    return [];
  }
}

export async function getPropertyById(id) {
  const token = await getRawToken();
  try {
    const response = await safeFetch(`${SERVICE_URL}/properties/${id}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getPropertyById");
    const data = await response.json();
    (data)
    return data || null;
  } catch (err) {
    throw toDataServiceError(err, "getPropertyById");
  }
}

export async function getPropertyTenants(propertyId) {
  const token = await getRawToken();
  if (!propertyId) return [];
  try {
    const response = await safeFetch(
      `${SERVICE_URL}/properties/${encodeURIComponent(propertyId)}/tenants?page=1&limit=50&sortBy=createdAt&sortOrder=desc`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getPropertyTenants");
    const json = await safeJson(response);
    ('tenants',json)
    return Array.isArray(json?.data)
      ? json.data
      : Array.isArray(json?.tenants)
        ? json.tenants
        : Array.isArray(json)
          ? json
          : [];
  } catch (err) {
    console.warn("getPropertyTenants error:", err?.message);
    return [];
  }
}

export async function getMyProperties(limit = 20) {
  const token = await getRawToken();
  try {
    const response = await safeFetch(
      `${SERVICE_URL}/properties/owned?page=1&limit=${encodeURIComponent(limit)}&sortBy=createdAt&sortOrder=desc`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getMyProperties");
    const payload = await response.json();
    const data = payload?.data;
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.items)) return data.items;
    if (Array.isArray(data?.properties)) return data.properties;
    if (Array.isArray(data?.data)) return data.data;
    return Array.isArray(payload) ? payload : data || [];
  } catch (err) {
    throw toDataServiceError(err, "getMyProperties");
  }
}

export async function getManagedProperties(limit = 20) {
  const token = await getRawToken();
  try {
    const response = await safeFetch(
      `${SERVICE_URL}/properties/managed?page=1&limit=${encodeURIComponent(limit)}&sortBy=createdAt&sortOrder=desc`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getManagedProperties");
    const payload = await response.json();
    const data = payload?.data;
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.items)) return data.items;
    if (Array.isArray(data?.properties)) return data.properties;
    if (Array.isArray(data?.data)) return data.data;
    return Array.isArray(payload) ? payload : data || [];
  } catch (err) {
    throw toDataServiceError(err, "getManagedProperties");
  }
}

export async function getMyRentedProperties() {
  const token = await getRawToken();
  try {
    const response = await safeFetch(
      `${SERVICE_URL}/me/rented-properties?page=1&limit=20&sortBy=createdAt&sortOrder=desc`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      }
    );
    await ensureApiSuccess(response, "getMyRentedProperties");
    const { data } = await response.json();
    return data || [];
  } catch (err) {
    throw toDataServiceError(err, "getMyRentedProperties");
  }
}

export async function getMyLeases() {
  const token = await getRawToken();
  if (!token) return [];

  const limit = 100;
  const leases = [];

  try {
    for (let page = 1; page <= 100; page += 1) {
      const response = await safeFetch(
        `https://services.xpacy.com/api/v1/me/leases?page=1&limit=20&sortBy=createdAt&sortOrder=desc`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          cache: "no-store",
        }
      );
      await ensureApiSuccess(response, "getMyLeases");


      const payload = await response.json();
      const pageLeases = [
        payload,
        payload?.data,
        payload?.leases,
        payload?.results,
        payload?.items,
        payload?.data?.leases,
        payload?.data?.results,
        payload?.data?.items,
      ].find(Array.isArray) || [];
      leases.push(...pageLeases);

      const pagination = payload?.pagination || payload?.data?.pagination;
      const totalPages = Number(pagination?.totalPages);
      if (
        pageLeases.length === 0 ||
        (Number.isFinite(totalPages) && totalPages > 0 && page >= totalPages) ||
        (!totalPages && pageLeases.length < limit)
      ) {
        break;
      }
    }

    return leases;
  } catch (err) {
    throw toDataServiceError(err, "getMyLeases");
  }
}

export async function getMyBookings() {
  const token = await getRawToken();
  try {
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/me/bookings?page=1&limit=20&sortBy=createdAt&sortOrder=desc`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getMyBookings");
    const { data } = await response.json();
    return data || [];
  } catch (err) {
    throw toDataServiceError(err, "getMyBookings");
  }
}

export async function getUserOverview(passedToken) {
  const token = await getRawToken(passedToken);
  if (!token) return null;

  try {
    const response = await safeFetch(`${SERVICE_URL}/me/overview`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      cache: "no-store",
    });

    await ensureApiSuccess(response, "getUserOverview");
    const payload = await safeJson(response);
    return payload?.data ?? payload ?? null;
  } catch (err) {
    throw toDataServiceError(err, "getUserOverview");
  }
}

/* ----------------------------------------------------------------
 * Admin — profile, properties, services, bookings, users
 * ---------------------------------------------------------------- */

export async function getAdminProfile(token) {
  return []
}

export async function getAdminProperties() {
  const tokenResult = await getRawToken();
  const raw = tokenResult?.data || tokenResult;
  if (!raw) return { properties: [], pagination: {} };

  try {
    const response = await safeFetch(
      `${url}/admin/fetch-all-propreties`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${raw}`,
          "Content-type": "application/json",
        },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getAdminProperties");
    const { properties, pagination } = await response.json();
    return { properties: properties || [], pagination: pagination || {} };
  } catch (error) {
    throw toDataServiceError(error, "getAdminProperties");
  }
}

export async function getAdminServices(token) {
  const raw = await getRawToken(token);
  if (!raw) return [];
  try {
    const response = await safeFetch(`${url}/service/fetch-services`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${raw}`,
        "Content-type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getAdminServices");
    const { data } = await response.json();
    return data || [];
  } catch (error) {
    throw toDataServiceError(error, "getAdminServices");
  }
}

export async function getAdminServiceById(token, id) {
  const raw = await getRawToken(token);
  if (!raw) return null;
  try {
    const response = await safeFetch(`${url}/service/fetch-service/${id}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${raw}`,
        "Content-type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getAdminServiceById");
    const { data } = await response.json();
    return data || null;
  } catch (error) {
    throw toDataServiceError(error, "getAdminServiceById");
  }
}

export async function getPropertyOwner(token) {
  const raw = await getRawToken(token);
  if (!raw) return [];
  try {
    const response = await safeFetch(
      `${SERVICE_URL}/owners?page=1&limit=20&sortBy=createdAt&sortOrder=desc`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${raw}`,
          "Content-type": "application/json",
        },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getPropertyOwner");
    const { data } = await response.json();
    return data || [];
  } catch (error) {
    throw toDataServiceError(error, "getPropertyOwner");
  }
}

export async function getPropertyOwnerProperties(token, searchParams = {}) {
  const raw = await getRawToken(token);
  if (!raw) return [[], {}];

  let paramsObj = {};
  if (typeof searchParams === "string" || typeof searchParams === "number") {
    paramsObj.page = searchParams;
  } else {
    paramsObj = { ...(searchParams || {}) };
  }

  const activeOrganizationId = await getActiveOrganizationId();
  if (activeOrganizationId) paramsObj.organizationId = activeOrganizationId;

  const params = new URLSearchParams({
    ...(paramsObj.page && { page: paramsObj.page }),
    ...(paramsObj.limit && { limit: paramsObj.limit }),
    ...(paramsObj.organizationId && { organizationId: paramsObj.organizationId }),
  });

  try {
    const urlStr = params.toString()
      ? `${url}/property-owner/fetch-properties?${params.toString()}`
      : `${url}/property-owner/fetch-properties`;
    const response = await safeFetch(urlStr, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${raw}`,
        "Content-type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getPropertyOwnerProperties");
    const { properties, pagination } = await response.json();
    return [properties || [], pagination || {}];
  } catch (error) {
    throw toDataServiceError(error, "getPropertyOwnerProperties");
  }
}

export async function getAllAdmin(token) {
  const raw = await getRawToken(token);
  if (!raw) return [];
  try {
    const response = await safeFetch(`${url}/admin/fetch-admin`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${raw}`,
        "Content-type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getAllAdmin");
    const { data } = await response.json();
    return data || [];
  } catch (error) {
    throw toDataServiceError(error, "getAllAdmin");
  }
}

function extractBookingsList(json) {
  if (Array.isArray(json)) return json;
  if (Array.isArray(json?.data)) return json.data;
  if (Array.isArray(json?.data?.items)) return json.data.items;
  if (Array.isArray(json?.data?.bookings)) return json.data.bookings;
  if (Array.isArray(json?.items)) return json.items;
  if (Array.isArray(json?.bookings)) return json.bookings;
  return [];
}

function parseBookingArgs(propertyIdOrToken, passedTokenOrOptions) {
  let propertyId = null;
  let token = null;
  let options = {};

  if (
    passedTokenOrOptions &&
    typeof passedTokenOrOptions === "object" &&
    !("value" in passedTokenOrOptions) &&
    !("name" in passedTokenOrOptions)
  ) {
    options = passedTokenOrOptions;
    token = options.token || null;
  } else if (passedTokenOrOptions !== undefined) {
    token = passedTokenOrOptions;
  }

  if (
    propertyIdOrToken &&
    typeof propertyIdOrToken === "object" &&
    !("value" in propertyIdOrToken) &&
    !("name" in propertyIdOrToken)
  ) {
    options = { ...propertyIdOrToken, ...options };
    propertyId = propertyIdOrToken.propertyId || propertyId || null;
    token = propertyIdOrToken.token || token || null;
  } else if (
    (typeof propertyIdOrToken === "number" && Number.isFinite(propertyIdOrToken)) ||
    (typeof propertyIdOrToken === "string" &&
      propertyIdOrToken.trim().length > 0 &&
      !propertyIdOrToken.startsWith("eyJ") &&
      !propertyIdOrToken.includes(".") &&
      propertyIdOrToken.length < 50)
  ) {
    propertyId = String(propertyIdOrToken).trim();
  } else if (!token && propertyIdOrToken) {
    token = propertyIdOrToken;
  }

  return { propertyId, token, options };
}

export async function getPropertyBookings(propertyId, options = {}) {
  const normalizedId = String(propertyId ?? "").trim();
  if (!normalizedId) return [];

  const {
    token,
    page = 1,
    limit = 20,
    sortBy = "createdAt",
    sortOrder = "desc",
    tags = ["property-bookings"],
  } = options || {};

  const raw = await getRawToken(token);
  if (!raw) return [];

  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    sortBy: String(sortBy),
    sortOrder: String(sortOrder),
  });

  try {
    const endpoint = `${SERVICE_URL}/properties/${encodeURIComponent(normalizedId)}/bookings?${params.toString()}`;
    const response = await safeFetch(endpoint, {
      next: { tags },
      method: "GET",
      headers: {
        Authorization: `Bearer ${raw}`,
        "Content-type": "application/json",
      },
    });

    if (!response.ok && response.status === 404) {
      return [];
    }
    await ensureApiSuccess(response, "getPropertyBookings");
    const json = await safeJson(response);
    return extractBookingsList(json);
  } catch (error) {
    throw toDataServiceError(error, "getPropertyBookings");
  }
}

async function fetchBookingsAcrossProperties(token, options = {}) {
  const {
    propertyId,
    page = 1,
    limit = 20,
    sortBy = "createdAt",
    sortOrder = "desc",
    tags = ["admin-bookings"],
    context = "getAdminBooking",
  } = options || {};

  if (propertyId) {
    return getPropertyBookings(propertyId, {
      token,
      page,
      limit,
      sortBy,
      sortOrder,
      tags,
    });
  }

  const raw = await getRawToken(token);
  if (!raw) return [];

  try {
    const organizationId = await getActiveOrganizationId();
    const orgId = String(organizationId || "").trim();

    const settledProps = await Promise.allSettled([
      getMyProperties(),
      getManagedProperties(),
      getMyRentedProperties(),
      orgId ? getOrganizationProperties(orgId) : Promise.resolve([]),
    ]);

    const orgProperties =
      settledProps[3]?.status === "fulfilled" &&
      Array.isArray(settledProps[3].value)
        ? settledProps[3].value
        : [];
    const orgPropertyIds = new Set(
      orgProperties
        .map((p) => String(p?.id || p?._id || "").trim())
        .filter(Boolean)
    );

    const filterOrg = (list) => {
      if (!Array.isArray(list)) return [];
      if (!orgId) return list;
      return list.filter((p) => {
        const pOrg = String(
          p?.organizationId ||
            p?.organization_id ||
            p?.organization?.id ||
            p?.organization?._id ||
            ""
        ).trim();
        if (pOrg) return pOrg === orgId;
        const pid = String(p?.id || p?._id || "").trim();
        return Boolean(pid && orgPropertyIds.has(pid));
      });
    };

    const candidateProps = [
      ...filterOrg(
        settledProps[0]?.status === "fulfilled" ? settledProps[0].value : []
      ),
      ...filterOrg(
        settledProps[1]?.status === "fulfilled" ? settledProps[1].value : []
      ),
      ...filterOrg(
        settledProps[2]?.status === "fulfilled" ? settledProps[2].value : []
      ),
    ];

    const propertyList =
      candidateProps.length > 0 ? candidateProps : orgProperties;

    const propertyMap = new Map();
    for (const prop of propertyList) {
      const pid = String(prop?.id || prop?._id || "").trim();
      if (pid && !propertyMap.has(pid)) {
        propertyMap.set(pid, prop);
      }
    }

    const propertyIds = Array.from(propertyMap.keys());
    if (propertyIds.length === 0) return [];

    const bookingResults = await Promise.allSettled(
      propertyIds.map((pid) =>
        getPropertyBookings(pid, {
          token: raw,
          page,
          limit,
          sortBy,
          sortOrder,
          tags,
        })
      )
    );

    const fulfilledResults = bookingResults.filter(
      (r) => r.status === "fulfilled"
    );
    if (fulfilledResults.length === 0 && bookingResults.length > 0) {
      const firstError = bookingResults[0]?.reason;
      throw toDataServiceError(
        firstError || new Error("Failed to fetch property bookings"),
        context
      );
    }

    const seenBookingIds = new Set();
    const merged = [];

    bookingResults.forEach((result, idx) => {
      if (result.status !== "fulfilled" || !Array.isArray(result.value)) return;
      const pid = propertyIds[idx];
      const prop = propertyMap.get(pid);
      const fallbackName = prop?.name || prop?.property_name || prop?.title;

      for (const booking of result.value) {
        if (!booking || typeof booking !== "object") continue;
        const bid = booking.id || booking._id;
        if (bid) {
          if (seenBookingIds.has(bid)) continue;
          seenBookingIds.add(bid);
        }
        merged.push({
          ...booking,
          propertyId: booking.propertyId ?? booking.property_id ?? pid,
          ...(fallbackName &&
          !booking.property_name &&
          !booking.property_title &&
          !booking.property?.name
            ? { property_name: fallbackName, property_title: fallbackName }
            : {}),
        });
      }
    });

    merged.sort((a, b) => {
      const ta = new Date(a.createdAt || a.created_at || 0).getTime() || 0;
      const tb = new Date(b.createdAt || b.created_at || 0).getTime() || 0;
      return String(sortOrder).toLowerCase() === "asc" ? ta - tb : tb - ta;
    });

    return merged;
  } catch (error) {
    throw toDataServiceError(error, context);
  }
}

export async function getAdminBooking(propertyIdOrToken, passedTokenOrOptions) {
  const { propertyId, token, options } = parseBookingArgs(
    propertyIdOrToken,
    passedTokenOrOptions
  );

  if (propertyId) {
    return getPropertyBookings(propertyId, {
      ...options,
      token,
      tags: ["admin-bookings"],
    });
  }

  return fetchBookingsAcrossProperties(token, {
    ...options,
    tags: ["admin-bookings"],
    context: "getAdminBooking",
  });
}

export async function getAdminBookingById(token, id) {
  const raw = await getRawToken(token);
  if (!raw) return null;
  try {
    const response = await safeFetch(`${url}/admin/fetch-booking/${id}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${raw}`,
        "Content-type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getAdminBookingById");
    const data = await response.json();
    return data.booking || data.data || null;
  } catch (error) {
    throw toDataServiceError(error, "getAdminBookingById");
  }
}

export async function getAdminServiceProviders(token) {
  const raw = await getRawToken(token);
  try {
    const response = await safeFetch(`${url}/admin/service-providers`, {
      headers: { Authorization: `Bearer ${raw}` },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getAdminServiceProviders");
    const { serviceProviders } = await response.json();
    return serviceProviders || [];
  } catch (error) {
    throw toDataServiceError(error, "getAdminServiceProviders");
  }
}

export async function getAdminServiceProviderById(token, id) {
  const raw = await getRawToken(token);
  try {
    const response = await safeFetch(`${url}/admin/service-provider/${id}`, {
      headers: { Authorization: `Bearer ${raw}` },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getAdminServiceProviderById");
    const { serviceProvider } = await response.json();
    return serviceProvider || null;
  } catch (error) {
    throw toDataServiceError(error, "getAdminServiceProviderById");
  }
}

/* ----------------------------------------------------------------
 * Property owner (dashboard)
 * ---------------------------------------------------------------- */

export async function getPropertyOwnerBookings(
  propertyIdOrToken,
  passedTokenOrOptions
) {
  const { propertyId, token, options } = parseBookingArgs(
    propertyIdOrToken,
    passedTokenOrOptions
  );

  if (propertyId) {
    return getPropertyBookings(propertyId, {
      ...options,
      token,
      tags: ["property-owner-bookings"],
    });
  }

  return fetchBookingsAcrossProperties(token, {
    ...options,
    tags: ["property-owner-bookings"],
    context: "getPropertyOwnerBookings",
  });
}

function unwrapMaintenanceList(payload) {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.maintenance)) return payload.data.maintenance;
  if (Array.isArray(payload?.data?.requests)) return payload.data.requests;
  if (Array.isArray(payload?.data?.items)) return payload.data.items;
  if (Array.isArray(payload?.data?.records)) return payload.data.records;
  if (Array.isArray(payload?.maintenance)) return payload.maintenance;
  if (Array.isArray(payload?.requests)) return payload.requests;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.records)) return payload.records;
  return [];
}

export async function getPropertyMaintenanceRequests(
  propertyId,
  {
    token,
    page = 1,
    limit = 20,
    sortBy = "createdAt",
    sortOrder = "desc",
    tags = ["property-maintenance-requests"],
  } = {}
) {
  const cleanPropertyId = String(propertyId || "").trim();
  if (!cleanPropertyId) return [];
  const raw = await getRawToken(token);
  if (!raw) return [];

  try {
    const response = await safeFetch(
      `${SERVICE_URL}/properties/${encodeURIComponent(cleanPropertyId)}/maintenance?page=${page}&limit=${limit}&sortBy=${encodeURIComponent(sortBy)}&sortOrder=${encodeURIComponent(sortOrder)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${raw}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        cache: "no-store",
        ...(Array.isArray(tags) && tags.length > 0 ? { next: { tags } } : {}),
      }
    );
    await ensureApiSuccess(response, "getPropertyMaintenanceRequests");
    const json = await safeJson(response);
    return unwrapMaintenanceList(json);
  } catch (error) {
    throw toDataServiceError(error, "getPropertyMaintenanceRequests");
  }
}

async function fetchMaintenanceAcrossProperties(
  token,
  {
    page = 1,
    limit = 20,
    sortBy = "createdAt",
    sortOrder = "desc",
    tags = ["property-maintenance-requests"],
    context = "getMaintenanceRequests",
  } = {}
) {
  const raw = await getRawToken(token);
  if (!raw) return [];

  try {
    const organizationId = await getActiveOrganizationId();
    const orgId = String(organizationId || "").trim();

    const settledProps = await Promise.allSettled([
      getMyProperties(),
      getManagedProperties(),
      getMyRentedProperties(),
      orgId ? getOrganizationProperties(orgId) : Promise.resolve([]),
    ]);

    const orgProperties =
      settledProps[3]?.status === "fulfilled" &&
      Array.isArray(settledProps[3].value)
        ? settledProps[3].value
        : [];
    const orgPropertyIds = new Set(
      orgProperties
        .map((p) => String(p?.id || p?._id || "").trim())
        .filter(Boolean)
    );

    const filterOrg = (list) => {
      if (!Array.isArray(list)) return [];
      if (!orgId) return list;
      return list.filter((p) => {
        const pOrg = String(
          p?.organizationId ||
            p?.organization_id ||
            p?.organization?.id ||
            p?.organization?._id ||
            ""
        ).trim();
        if (pOrg) return pOrg === orgId;
        const pid = String(p?.id || p?._id || "").trim();
        return Boolean(pid && orgPropertyIds.has(pid));
      });
    };

    const candidateProps = [
      ...filterOrg(
        settledProps[0]?.status === "fulfilled" ? settledProps[0].value : []
      ),
      ...filterOrg(
        settledProps[1]?.status === "fulfilled" ? settledProps[1].value : []
      ),
      ...filterOrg(
        settledProps[2]?.status === "fulfilled" ? settledProps[2].value : []
      ),
    ];

    const propertyList =
      candidateProps.length > 0 ? candidateProps : orgProperties;

    const propertyMap = new Map();
    for (const prop of propertyList) {
      const pid = String(prop?.id || prop?._id || "").trim();
      if (pid && !propertyMap.has(pid)) {
        propertyMap.set(pid, prop);
      }
    }

    const propertyIds = Array.from(propertyMap.keys());
    if (propertyIds.length === 0) return [];

    const maintenanceResults = await Promise.allSettled(
      propertyIds.map((pid) =>
        getPropertyMaintenanceRequests(pid, {
          token: raw,
          page,
          limit,
          sortBy,
          sortOrder,
          tags,
        })
      )
    );

    const fulfilledResults = maintenanceResults.filter(
      (r) => r.status === "fulfilled"
    );
    if (fulfilledResults.length === 0 && maintenanceResults.length > 0) {
      const firstError = maintenanceResults[0]?.reason;
      throw toDataServiceError(
        firstError || new Error("Failed to fetch property maintenance requests"),
        context
      );
    }

    const seenIds = new Set();
    const merged = [];

    maintenanceResults.forEach((result, idx) => {
      if (result.status !== "fulfilled" || !Array.isArray(result.value)) return;
      const pid = propertyIds[idx];
      const prop = propertyMap.get(pid);
      const fallbackName = prop?.name || prop?.property_name || prop?.title;

      for (const req of result.value) {
        if (!req || typeof req !== "object") continue;
        const rid = req.id || req._id;
        if (rid) {
          if (seenIds.has(rid)) continue;
          seenIds.add(rid);
        }
        merged.push({
          ...req,
          propertyId: req.propertyId ?? req.property_id ?? pid,
          ...(fallbackName &&
          !req.property_name &&
          !req.property_title &&
          !req.property?.name
            ? { property_name: fallbackName, property_title: fallbackName }
            : {}),
        });
      }
    });

    merged.sort((a, b) => {
      const ta = new Date(a.createdAt || a.created_at || 0).getTime() || 0;
      const tb = new Date(b.createdAt || b.created_at || 0).getTime() || 0;
      return String(sortOrder).toLowerCase() === "asc" ? ta - tb : tb - ta;
    });

    return merged;
  } catch (error) {
    throw toDataServiceError(error, context);
  }
}

export async function getMaintenanceRequests(
  propertyIdOrToken,
  passedTokenOrOptions
) {
  const { propertyId, token, options } = parseBookingArgs(
    propertyIdOrToken,
    passedTokenOrOptions
  );

  if (propertyId) {
    return getPropertyMaintenanceRequests(propertyId, {
      ...options,
      token,
      tags: ["property-maintenance-requests"],
    });
  }

  return fetchMaintenanceAcrossProperties(token, {
    ...options,
    tags: ["property-maintenance-requests"],
    context: "getMaintenanceRequests",
  });
}

export async function getPropertyOwnerServices(token) {
  return getMaintenanceRequests(token);
}

export async function getPropertyOwnerInvoices(token) {
  const raw = await getRawToken(token);
  if (!raw) return [];
  try {
    const organizationId = await getActiveOrganizationId();
    const query = organizationId ? `?organizationId=${encodeURIComponent(organizationId)}` : "";
    const response = await safeFetch(`${url}/property-owner/fetch-invoices${query}`, {
      next: { tags: ["property-owner-invoices"] },
      method: "GET",
      headers: {
        Authorization: `Bearer ${raw}`,
        "Content-type": "application/json",
      },
    });
    await ensureApiSuccess(response, "getPropertyOwnerInvoices");
    const { data } = await response.json();
    return data || [];
  } catch (error) {
    throw toDataServiceError(error, "getPropertyOwnerInvoices");
  }
}

export async function getPropertyOwnerNotifications(token) {
  return getNotifications(token);
}

export async function getOwnerProperties(token) {
  const raw = await getRawToken(token);
  try {
    const response = await safeFetch(`${url}/property-owner/fetch-properties`, {
      headers: { Authorization: `Bearer ${raw}` },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getOwnerProperties");
    const { data } = await response.json();
    return data || [];
  } catch (error) {
    throw toDataServiceError(error, "getOwnerProperties");
  }
}

export async function getOwnerServiceById(token, id) {
  const raw = await getRawToken(token);
  try {
    const response = await safeFetch(
      `${url}/property-owner/fetch-service/${id}`,
      {
        headers: { Authorization: `Bearer ${raw}` },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getOwnerServiceById");
    const { data } = await response.json();
    return data || null;
  } catch (error) {
    throw toDataServiceError(error, "getOwnerServiceById");
  }
}

/* ----------------------------------------------------------------
 * Service providers, saved items
 * ---------------------------------------------------------------- */

export async function getAllServiceProviders() {
  try {
    const response = await safeFetch(
      `${url}/service-provider/get-all-service-providers`
    );
    await ensureApiSuccess(response, "getAllServiceProviders");
    const { data } = await response.json();
    return data || [];
  } catch (error) {
    throw toDataServiceError(error, "getAllServiceProviders");
  }
}

export async function getServiceProviderById(id) {
  try {
    const response = await safeFetch(
      `${url}/service-provider/get-service-provider/${id}`
    );
    await ensureApiSuccess(response, "getServiceProviderById");
    const { serviceProvider } = await response.json();
    return serviceProvider || null;
  } catch (error) {
    throw toDataServiceError(error, "getServiceProviderById");
  }
}

export async function getSavedPropertyById(token, id) {
  const raw = await getRawToken(token);
  try {
    const response = await safeFetch(
      `${url}/user-property/saved-properties/${id}`,
      {
        headers: { Authorization: `Bearer ${raw}` },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getSavedPropertyById");
    const { data } = await response.json();
    return data || null;
  } catch (error) {
    throw toDataServiceError(error, "getSavedPropertyById");
  }
}

export async function getServiceRequestById(token, id) {
  const raw = await getRawToken(token);
  try {
    const response = await safeFetch(`${url}/service/fetch-service/${id}`, {
      headers: { Authorization: `Bearer ${raw}` },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getServiceRequestById");
    const { data } = await response.json();
    return data || null;
  } catch (error) {
    throw toDataServiceError(error, "getServiceRequestById");
  }
}

/* ----------------------------------------------------------------
 * Referrals
 * ---------------------------------------------------------------- */

export async function getReferralLeaderboard() {
  try {
    const response = await safeFetch(`${url}/user/fetch-leaderboard`);
    await logApiFailure(response, "getReferralLeaderboard");
    const { data } = await response.json();
    return data || [];
  } catch (error) {
    console.warn("Error fetching leaderboard:", error);
    return [];
  }
}

export async function getReferralDownline(referralCode) {
  try {
    const response = await safeFetch(
      `${url}/user/fetch-downline/${referralCode}`
    );
    await logApiFailure(response, "getReferralDownline");
    const { data } = await response.json();
    return data || null;
  } catch (error) {
    console.warn("Error fetching downline:", error);
    return null;
  }
}

/* ----------------------------------------------------------------
 * Debug helper
 * ---------------------------------------------------------------- */

export async function debugFetch(urlStr) {
  try {
    const response = await safeFetch(urlStr);
    await logApiFailure(response, "debugFetch");
    const text = await response.text();
    return text;
  } catch (err) {
    console.warn("Debug Fetch Error:", urlStr, err);
    return null;
  }
}


/*
Listings


*/
export async function getListingById(id, passedToken, options = {}) {
  if (!id) return [];
  const token = await getRawToken(passedToken);
  const encodedId = encodeURIComponent(String(id).trim());
  const headers = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  const extractListings = (payload) => {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.listings)) return payload.listings;
    if (Array.isArray(payload?.items)) return payload.items;
    if (Array.isArray(payload?.data?.listings)) return payload.data.listings;
    if (Array.isArray(payload?.data?.items)) return payload.data.items;
    if (Array.isArray(payload?.data?.records)) return payload.data.records;
    return [];
  };
  const fetchListingPages = async (status = "", fatal = true) => {
    const limit = 50;
    const makeUrl = (page) => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        sortBy: "createdAt",
        sortOrder: "desc",
      });
      if (status) params.set("status", status);
      return `${SERVICE_URL}/properties/${encodedId}/listings?${params.toString()}`;
    };
    const firstRes = await safeFetch(makeUrl(1), {
      method: "GET",
      headers,
      cache: "no-store",
    });
    if (!firstRes.ok) {
      if (!fatal) return [];
      await ensureApiSuccess(firstRes, "getListingById");
    }
    const firstPayload = await safeJson(firstRes);
    const items = [...extractListings(firstPayload)];
    const meta =
      firstPayload?.meta ||
      firstPayload?.pagination ||
      firstPayload?.data?.meta ||
      firstPayload?.data?.pagination ||
      null;
    const totalPages = Math.max(1, Number(meta?.totalPages) || 1);
    for (let page = 2; page <= totalPages; page += 1) {
      const pageRes = await safeFetch(makeUrl(page), {
        method: "GET",
        headers,
        cache: "no-store",
      });
      if (!pageRes.ok) break;
      const pagePayload = await safeJson(pageRes);
      const pageItems = extractListings(pagePayload);
      if (pageItems.length === 0) break;
      items.push(...pageItems);
    }
    return items;
  };
  const includeAllStatuses = Boolean(options?.includeAllStatuses);
  const statusFilters = includeAllStatuses ? ["PUBLISHED", "PAUSED", "DRAFT"] : [];
  const [defaultResult, ...statusResults] = await Promise.allSettled([
    fetchListingPages("", true),
    ...statusFilters.map((status) => fetchListingPages(status, false)),
  ]);
  const merged = [];
  const seenIds = new Set();
  const appendUnique = (list) => {
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const key = String(item.id || item._id || "").trim();
      if (key) {
        if (seenIds.has(key)) continue;
        seenIds.add(key);
      }
      merged.push(item);
    }
  };
  if (defaultResult.status === "fulfilled") {
    appendUnique(defaultResult.value);
  }
  for (const res of statusResults) {
    if (res.status === "fulfilled" && Array.isArray(res.value)) {
      appendUnique(res.value);
    }
  }
  if (defaultResult.status === "rejected" && merged.length === 0) {
    throw toDataServiceError(defaultResult.reason, "getListingById");
  }
  return merged;
}

export async function getPublicListingsForProperty(propertyId = "", options = {}) {
  const isFirstArgOptions =
    propertyId && typeof propertyId === "object" && !Array.isArray(propertyId);
  const opts = isFirstArgOptions ? propertyId : options && typeof options === "object" ? options : {};
  const targetPropertyId = String(
    isFirstArgOptions ? opts.propertyId || "" : propertyId || ""
  ).trim();
  const hasExplicitPage = opts.page !== undefined && opts.page !== null && opts.page !== "";
  const requestedPage = hasExplicitPage
    ? Math.max(1, Math.floor(Number(opts.page) || 1))
    : 1;
  const limit = Math.min(100, Math.max(1, Math.floor(Number(opts.limit) || 20)));
  const sortBy = String(opts.sortBy || "createdAt").trim() || "createdAt";
  const sortOrder = String(opts.sortOrder || "desc").trim() || "desc";

  const extractListings = (payload) => {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.listings)) return payload.listings;
    if (Array.isArray(payload?.items)) return payload.items;
    if (Array.isArray(payload?.data?.listings)) return payload.data.listings;
    if (Array.isArray(payload?.data?.records)) return payload.data.records;
    if (Array.isArray(payload?.data?.items)) return payload.data.items;
    if (Array.isArray(payload?.data?.data)) return payload.data.data;
    return [];
  };

  const normalizeMeta = (payload, fallbackPage, fallbackCount) => {
    const raw =
      payload?.meta ||
      payload?.pagination ||
      payload?.data?.meta ||
      payload?.data?.pagination ||
      null;
    const pageNum = Math.max(1, Number(raw?.page) || fallbackPage);
    const limitNum = Math.max(1, Number(raw?.limit) || limit);
    const totalRaw = Number(raw?.total);
    const totalNum =
      Number.isFinite(totalRaw) && totalRaw >= 0 ? totalRaw : fallbackCount;
    const totalPagesRaw = Number(raw?.totalPages);
    const totalPagesNum = Math.max(
      1,
      Number.isFinite(totalPagesRaw) && totalPagesRaw > 0
        ? totalPagesRaw
        : Math.ceil(totalNum / limitNum) || 1
    );
    return {
      page: pageNum,
      limit: limitNum,
      total: totalNum,
      totalPages: totalPagesNum,
    };
  };

  try {
    const token = await getRawToken();
    const headers = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
    const fetchPage = async (page) => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        sortBy,
        sortOrder,
      });
      const endpoint = targetPropertyId
        ? `${SERVICE_URL}/properties/${encodeURIComponent(targetPropertyId)}/listings?${params.toString()}`
        : `${SERVICE_URL}/listings?${params.toString()}`;
      const response = await safeFetch(endpoint, {
        method: "GET",
        headers,
        cache: "no-store",
      });
      await logApiFailure(response, "getPublicListingsForProperty");
      if (!response.ok) return null;
      return safeJson(response);
    };

    if (hasExplicitPage) {
      const payload = await fetchPage(requestedPage);
      if (!payload) {
        return {
          listings: [],
          meta: { page: requestedPage, limit, total: 0, totalPages: 1 },
        };
      }
      const pageListings = extractListings(payload);
      const meta = normalizeMeta(payload, requestedPage, pageListings.length);
      return { listings: pageListings, meta };
    }

    const firstPage = await fetchPage(1);
    if (!firstPage) return { listings: [], meta: null };
    const listings = [...extractListings(firstPage)];
    const meta = normalizeMeta(firstPage, 1, listings.length);
    const totalPages = Math.max(1, Number(meta?.totalPages) || 1);
    for (let page = 2; page <= totalPages; page += 1) {
      const payload = await fetchPage(page);
      listings.push(...extractListings(payload));
    }
    const filteredListings = targetPropertyId
      ? listings.filter((item) => {
          const itemPropertyId =
            item?.propertyId ||
            item?.property_id ||
            item?.property?.id ||
            item?.property?._id ||
            item?.unit?.propertyId ||
            item?.unit?.property_id ||
            "";
          return String(itemPropertyId).trim() === targetPropertyId;
        })
      : listings;
    return { listings: filteredListings, meta };
  } catch (error) {
    console.warn("Error fetching public property listings:", error);
    return { listings: [], meta: null };
  }
}

export async function getAllPublicListings(options = {}, limitArg) {
  const opts =
    typeof options === "number" || typeof options === "string"
      ? { page: options, limit: limitArg }
      : options && typeof options === "object"
        ? options
        : {};
  return getPublicListingsForProperty("", {
    page: opts.page ?? 1,
    limit: opts.limit ?? 20,
    sortBy: opts.sortBy || "createdAt",
    sortOrder: opts.sortOrder || "desc",
  });
}
export async function getListingsById(id, passedToken) {
  const cleanId = String(id || "").trim();
  if (!cleanId) return null;
  const token = await getRawToken(passedToken);
  try {
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/listings/${encodeURIComponent(cleanId)}`,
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
    
    await ensureApiSuccess(response, "getListingsById");
    const json = await safeJson(response);
    return json?.data ?? json?.listing ?? json ?? null;
  } catch (error) {
    throw toDataServiceError(error, "getListingsById");
  }
}

export async function getSingleListing(id, passedToken) {
  return getListingsById(id, passedToken);
}

export async function getTrialPlans(){
   const token = await getRawToken();
  try {
    const response = await safeFetch(`${SERVICE_URL}/subscription-plans/trial`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getTrialPlans");
    const data  = await safeJson(response);
    return data || null;
  } catch (error) {
    throw toDataServiceError(error, "getTrialPlans");
  }
}

export async function getSubscriptionList(){
  const token = await getRawToken();
  try {
    const response = await safeFetch(`${SERVICE_URL}/subscription-plans`,
    {
      method: "GET",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getSubscriptionList");
    const data  = await safeJson(response);
    return data || null;
  } catch (error) {
    throw toDataServiceError(error, "getSubscriptionList");
  }
}

export async function getSubscriptionPlans(){
  const token = await getRawToken();
  try {
    const response = await safeFetch(`${SERVICE_URL}/admin/subscription-plans?page=1&limit=20&sortBy=createdAt&sortOrder=desc`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getSubscriptionPlans");
    const { data } = await safeJson(response);
    return data || null;
  } catch (error) {
    throw toDataServiceError(error, "getSubscriptionPlans");
  }
}

export async function getAccountSubscriptions(){
  const token = await getRawToken();
  try {
    const response = await safeFetch(`${SERVICE_URL}/account/subscription`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getAccountSubscriptions");
    const data = await safeJson(response);
    return data || null;
  } catch (error) {
    throw toDataServiceError(error, "getAccountSubscriptions");
  }
}

function normalizeOrganizationSubscription(rawSub, orgFallback = null) {
  const candidateList = Array.isArray(rawSub?.subscriptions)
    ? rawSub.subscriptions
    : Array.isArray(rawSub?.data?.subscriptions)
      ? rawSub.data.subscriptions
      : Array.isArray(orgFallback?.subscriptions)
        ? orgFallback.subscriptions
        : null;

  const activeFromList = candidateList
    ? candidateList.find((s) =>
        ["ACTIVE", "TRIALING", "TRIAL"].includes(
          String(s?.status || "").toUpperCase()
        )
      ) || candidateList[0]
    : null;

  const sub =
    rawSub?.subscription ??
    rawSub?.data?.subscription ??
    (rawSub?.data && typeof rawSub.data === "object" && !Array.isArray(rawSub.data) && (rawSub.data.status || rawSub.data.plan || rawSub.data.endDate)
      ? rawSub.data
      : null) ??
    (rawSub && typeof rawSub === "object" && (rawSub.status || rawSub.plan || rawSub.endDate) && !rawSub.name
      ? rawSub
      : null) ??
    orgFallback?.subscription ??
    orgFallback?.owner?.subscription ??
    activeFromList ??
    null;

  const explicitFlag =
    rawSub?.hasActiveSubscription ??
    rawSub?.isSubscriptionActive ??
    rawSub?.data?.hasActiveSubscription ??
    orgFallback?.hasActiveSubscription ??
    orgFallback?.isSubscriptionActive;

  const rawStatus =
    sub?.status ??
    rawSub?.subscriptionStatus ??
    rawSub?.data?.subscriptionStatus ??
    orgFallback?.subscriptionStatus ??
    orgFallback?.subscription_status ??
    (explicitFlag === true ? "ACTIVE" : "NONE");

  const statusUpper = String(rawStatus || "NONE").toUpperCase();
  const endDate = sub?.endDate || sub?.expiresAt || sub?.currentPeriodEnd || null;
  const isExpired = endDate ? new Date(endDate).getTime() < Date.now() : false;
  const isActive =
    explicitFlag === true
      ? !isExpired
      : (statusUpper === "ACTIVE" || statusUpper === "TRIALING" || statusUpper === "TRIAL") &&
        !isExpired;

  return {
    data: sub,
    plan: sub?.plan ?? orgFallback?.plan ?? null,
    status: rawStatus || "NONE",
    isActive,
    isExpired,
    endDate,
  };
}

export async function getOrganizationSubscription(organizationId, orgObject = null) {
  const cleanId = String(organizationId || orgObject?.id || "").trim();
  const token = await getRawToken();

  // 1. Check if the organization object already includes subscription details
  if (
    orgObject &&
    (orgObject.subscription ||
      Array.isArray(orgObject.subscriptions) ||
      orgObject.subscriptionStatus ||
      orgObject.subscription_status ||
      typeof orgObject.hasActiveSubscription === "boolean" ||
      typeof orgObject.isSubscriptionActive === "boolean")
  ) {
    const embedded = normalizeOrganizationSubscription(null, orgObject);
    if (embedded.isActive || embedded.data) {
      return embedded;
    }
  }

  if (!cleanId || !token) {
    return normalizeOrganizationSubscription(null, orgObject);
  }

  const headers = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  // 2. Try dedicated organization subscription endpoint first
  try {
    const res = await safeFetch(
      `${SERVICE_URL}/organizations/${encodeURIComponent(cleanId)}/subscription`,
      { method: "GET", headers, cache: "no-store" }
    );
    if (res.ok) {
      const payload = await safeJson(res);
      if (payload) {
        return normalizeOrganizationSubscription(payload, orgObject);
      }
    }
  } catch {
    // fall through to next endpoint
  }

  // 3. Try full organization details endpoint (may embed subscription or owner.subscription)
  try {
    const res = await safeFetch(
      `${SERVICE_URL}/organizations/${encodeURIComponent(cleanId)}`,
      { method: "GET", headers, cache: "no-store" }
    );
    if (res.ok) {
      const payload = await safeJson(res);
      const orgData =
        payload?.organization ?? payload?.data?.organization ?? payload?.data ?? payload;
      if (
        orgData &&
        (orgData.subscription ||
          Array.isArray(orgData.subscriptions) ||
          orgData.subscriptionStatus ||
          orgData.subscription_status ||
          typeof orgData.hasActiveSubscription === "boolean" ||
          typeof orgData.isSubscriptionActive === "boolean" ||
          orgData.owner?.subscription)
      ) {
        return normalizeOrganizationSubscription(null, orgData);
      }
    }
  } catch {
    // fall through
  }

  // 4. Fallback: query /account/subscription?organizationId=...
  try {
    const res = await safeFetch(
      `${SERVICE_URL}/account/subscription?organizationId=${encodeURIComponent(cleanId)}`,
      { method: "GET", headers, cache: "no-store" }
    );
    if (res.ok) {
      const payload = await safeJson(res);
      if (payload) {
        return normalizeOrganizationSubscription(payload, orgObject);
      }
    }
  } catch {
    // fall through
  }

  return normalizeOrganizationSubscription(null, orgObject);
}

export async function getActiveOrganizationRole() {
  try {
    const cookieStore = await cookies();
    return cookieStore.get("organizationRole")?.value || "";
  } catch {
    return "";
  }
}


export async function getWallet() {
   const token = await getRawToken();
  try {
    const response = await safeFetch(`${SERVICE_URL}/wallet`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getWallet");
    const data = await safeJson(response);
    return data || null;
  } catch (error) {
    throw toDataServiceError(error, "getWallet");
  }
}

export async function getWalletTransactions() {
   const token = await getRawToken();
  try {
    const response = await safeFetch(`${SERVICE_URL}/wallet/transactions?page=1&limit=20&sortBy=createdAt&sortOrder=desc`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getWalletTransactions");
    const data = await safeJson(response);
    return data || null;
  } catch (error) {
    throw toDataServiceError(error, "getWalletTransactions");
  }
}

export async function getVirtualAccounts() {
   const token = await getRawToken();
  try {
    const response = await safeFetch(`${SERVICE_URL}/virtual-accounts`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getVirtualAccounts");
    const data = await safeJson(response);
    return data || [];
  } catch (error) {
    throw toDataServiceError(error, "getVirtualAccounts");
  }
}

export async function getAdminVirtualAccounts(params = {}) {
   const token = await getRawToken();
   const page = params?.page || 1;
   const limit = params?.limit || 20;
   const sortBy = params?.sortBy || "createdAt";
   const sortOrder = params?.sortOrder || "desc";
   const searchParam = params?.search ? `&search=${encodeURIComponent(params.search)}` : "";
  try {
    const response = await safeFetch(`${SERVICE_URL}/admin/virtual-accounts?page=${page}&limit=${limit}&sortBy=${sortBy}&sortOrder=${sortOrder}${searchParam}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getAdminVirtualAccounts");
    const data = await safeJson(response);
    return data || [];
  } catch (error) {
    throw toDataServiceError(error, "getAdminVirtualAccounts");
  }
}

export async function getVirtualAccountById(id) {
   const token = await getRawToken();
  try {
    const response = await safeFetch(`${SERVICE_URL}/virtual-accounts/${encodeURIComponent(id)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getVirtualAccountById");
    const data = await safeJson(response);
    return data || [];
  } catch (error) {
    throw toDataServiceError(error, "getVirtualAccountById");
  }
}

export async function getAdminVirtualAccountById(id) {
   const token = await getRawToken();
  try {
    const response = await safeFetch(`${SERVICE_URL}/admin/virtual-accounts/${encodeURIComponent(id)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getAdminVirtualAccountById");
    const data = await safeJson(response);
    (data)
    return data || [];
  } catch (error) {
    throw toDataServiceError(error, "getAdminVirtualAccountById");
  }
}

export async function getVirtualAccountTransactions(id) {
   const token = await getRawToken();
  try {
    const response = await safeFetch(`${SERVICE_URL}/virtual-accounts/${encodeURIComponent(id)}/transactions`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getVirtualAccountTransactions");
    const data = await safeJson(response);
    return data || [];
  } catch (error) {
    throw toDataServiceError(error, "getVirtualAccountTransactions");
  }
}

export async function getAdminVirtualAccountTransactions(id) {
   const token = await getRawToken();
  try {
    const response = await safeFetch(`${SERVICE_URL}/admin/virtual-accounts/${encodeURIComponent(id)}/transactions`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    await ensureApiSuccess(response, "getAdminVirtualAccountTransactions");
    const data = await safeJson(response);
    return data || [];
  } catch (error) {
    throw toDataServiceError(error, "getAdminVirtualAccountTransactions");
  }
}

export async function getSubscriptionPayments(params = {}) {
  const token = await getRawToken();
  const page = params?.page || 1;
  const limit = params?.limit || 20;
  const sortBy = params?.sortBy || "createdAt";
  const sortOrder = params?.sortOrder || "desc";
  try {
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/admin/subscription-payments?page=${encodeURIComponent(page)}&limit=${encodeURIComponent(limit)}&sortBy=${encodeURIComponent(sortBy)}&sortOrder=${encodeURIComponent(sortOrder)}`,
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
    await ensureApiSuccess(response, "getSubscriptionPayments");
    const data = await safeJson(response);
    return data || [];
  } catch (error) {
    throw toDataServiceError(error, "getSubscriptionPayments");
  }
}

export async function getSubscriptionPaymentById(id) {
  const cleanId = String(id || "").trim();
  if (!cleanId) return null;
  const token = await getRawToken();
  try {
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/admin/subscription-payments/${encodeURIComponent(cleanId)}`,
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
    await ensureApiSuccess(response, "getSubscriptionPaymentById");
    const payload = await safeJson(response);
    const unwrapped =
      payload?.data?.payment ??
      payload?.data ??
      payload?.payment ??
      payload;
    if (!unwrapped || typeof unwrapped !== "object" || Array.isArray(unwrapped)) {
      return null;
    }
    return unwrapped;
  } catch (error) {
    throw toDataServiceError(error, "getSubscriptionPaymentById");
  }
}


export async function getManagerDashboard(orgId) {
  const cookieStore = await cookies();
  const raw = await getRawToken();
  if (!raw) return null;

  const resolvedOrgId =
    orgId ||
    cookieStore.get("organizationId")?.value ||
    cookieStore.get("organization_id")?.value ||
    "";
  const query = resolvedOrgId
    ? `?organizationId=${encodeURIComponent(resolvedOrgId)}`
    : "";

  try {
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/dashboard/manager${query}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${raw}`,
          "Content-type": "application/json",
        },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getDashboard");
    const json = await safeJson(response);
    ("manager dashboard",json)

    return json?.data ?? json ?? null;
  } catch (error) {
    throw toDataServiceError(error, "getDashboard");
  }
}

export async function getOwnerDashboard(orgId) {
  const cookieStore = await cookies();
  const raw = await getRawToken();
  if (!raw) return null;

  const resolvedOrgId =
    orgId ||
    cookieStore.get("organizationId")?.value ||
    cookieStore.get("organization_id")?.value ||
    "";
  const query = resolvedOrgId
    ? `?organizationId=${encodeURIComponent(resolvedOrgId)}`
    : "";

  try {
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/dashboard/owner`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${raw}`,
          "Content-type": "application/json",
        },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getDashboard");
    const json = await safeJson(response);
    ("owner dashboard",json)
    return json?.data ?? json ?? null;
  } catch (error) {
    throw toDataServiceError(error, "getDashboard");
  }
}

export async function getTenantDashboard(orgId) {
  const cookieStore = await cookies();
  const raw = await getRawToken();
  if (!raw) return null;

  const resolvedOrgId =
    orgId ||
    cookieStore.get("organizationId")?.value ||
    cookieStore.get("organization_id")?.value ||
    "";
  const query = resolvedOrgId
    ? `?organizationId=${encodeURIComponent(resolvedOrgId)}`
    : "";

  try {
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/dashboard/tenant`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${raw}`,
          "Content-type": "application/json",
        },
        cache: "no-store",
      }
    );
    await ensureApiSuccess(response, "getDashboard");
    const json = await safeJson(response);
    ("tenant dashboard",json)

    return json?.data ?? json ?? null;
  } catch (error) {
    throw toDataServiceError(error, "getDashboard");
  }
}
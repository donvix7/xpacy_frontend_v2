"use server";
import { safeFetch } from "./safe-fetch";
import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { cookies } from "next/headers"
import { revalidatePath, revalidateTag } from "next/cache";
import { getAllOrganization, getOrganizationMembers, getAccountSubscriptions, getOrganizationSubscription, getOrganizationMedia, getAllBuildings, getAllUnits, getAllMedia, getInvoiceById, getUserOverview, getUserProfile, getSingleListing, getPublicListingsForProperty, getPropertyById, getUnitUtilityReadings, getUnitBlockedDates } from "./data-services";
import { hasActiveAccountSubscription } from "./organization-creation";
import { findCurrentUserOrganizationRole, getOrganizationMemberRole, normalizeOrganizationMembers } from "./organization-members";
import { getDashboardPath, getDashboardRole, parseUserFlags, resolveProceedRoleConfig } from "./role-routing";
import { toDataServiceError } from "./api-error";
import { resolveMediaUrl } from "./media-url";
import { decodeJwtPayload, isTokenExpired } from "./auth-guard";

const URL = "https://app.xpacy.com";
const dashboardByRole = {
  user: "/dashboard/user",
  tenant: "/dashboard/user",
  admin: "/dashboard/admin",
  administrator: "/dashboard/admin",
  superadmin: "/dashboard/admin",
  superadministrator: "/dashboard/admin",
  propertyowner: "/dashboard/property-owner",
  organizationadmin: "/dashboard/property-owner",
  organizationadministrator: "/dashboard/property-owner",
  orgadmin: "/dashboard/property-owner",
  propertymanager: "/dashboard/property-manager",
  facilitymanager: "/dashboard/facility-manager",
  owner: "/dashboard/facility-manager",
  organizationowner: "/dashboard/facility-manager",
  orgowner: "/dashboard/facility-manager",
};

const normalizeRole = (role) => String(role || "").trim().toLowerCase().replace(/[\s_-]/g, "");
const isValidOrganizationPlanSlug = (value) => /^[a-z0-9][a-z0-9_-]{0,79}$/i.test(String(value || "").trim());

function setOrganizationPlanSelection(cookieStore, { planId, planSlug } = {}) {
  const normalizedSlug = String(planSlug || "").trim().toLowerCase();
  if (!isValidOrganizationPlanSlug(normalizedSlug)) return false;
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  };
  cookieStore.set("organizationSubscriptionPlan", normalizedSlug, cookieOptions);
  if (planId) cookieStore.set("organizationSubscriptionPlanId", String(planId).trim(), cookieOptions);
  return true;
}

async function hasActiveAccountSubscriptionForPlan(planSlug, planId = "") {
  let raw;
  try {
    raw = await getAccountSubscriptions();
  } catch {
    return false;
  }

  const candidates = [
    raw?.subscription,
    raw?.data?.subscription,
    raw?.data,
    raw,
    ...(Array.isArray(raw?.data) ? raw.data : []),
    ...(Array.isArray(raw?.subscriptions) ? raw.subscriptions : []),
    ...(Array.isArray(raw?.data?.subscriptions) ? raw.data.subscriptions : []),
  ].filter((item) => item && typeof item === "object");
  const targetSlug = String(planSlug || "").trim().toLowerCase();
  const targetId = String(planId || "").trim();

  return candidates.some((subscription) => {
    const status = String(subscription?.status || subscription?.subscriptionStatus || "").trim().toUpperCase();
    const endDate = subscription?.endDate || subscription?.expiresAt || subscription?.currentPeriodEnd;
    const isExpired = endDate && new Date(endDate).getTime() < Date.now();
    if (isExpired || !["ACTIVE", "TRIAL", "TRIALING"].includes(status)) return false;

    const plan = subscription?.plan || subscription?.subscriptionPlan || {};
    const ids = [
      subscription?.planId,
      subscription?.plan_id,
      plan?.id,
      plan?._id,
    ].filter(Boolean).map(String);
    const slugs = [typeof subscription?.plan === "string" ? subscription.plan : "", plan?.slug, plan?.code, plan?.name, subscription?.planSlug, subscription?.planName]
      .filter(Boolean).map((value) => String(value).trim().toLowerCase());
    return (targetId && ids.includes(targetId)) || (targetSlug && slugs.includes(targetSlug));
  });
}

async function isPaymentReferenceConfirmed(reference) {
  if (!reference) return false;
  try {
    const result = await verifyPayment(reference);
    const payment = result?.data?.payment || result?.payment || result?.data?.data || result?.data || result;
    const status = String(
      payment?.status || payment?.paymentStatus || payment?.payment_status || payment?.transactionStatus || ""
    ).trim().toUpperCase();
    return ["PAID", "SUCCESS", "SUCCESSFUL", "SUCCEEDED", "COMPLETED"].includes(status) ||
      payment?.paid === true || payment?.isPaid === true;
  } catch {
    return false;
  }
}
const dashboardByOrganizationRole = {
  facilitymanager: "/dashboard/facility-manager",
  propertymanager: "/dashboard/property-manager",
  propertyowner: "/dashboard/property-owner",
  organizationadmin: "/dashboard/property-owner",
  organizationadministrator: "/dashboard/property-owner",
  organizationowner: "/dashboard/facility-manager",
  orgowner: "/dashboard/facility-manager",
  orgadmin: "/dashboard/property-owner",
  owner: "/dashboard/facility-manager",
  admin: "/dashboard/property-owner",
  tenant: "/dashboard/user",
};

async function getOrganizationMembershipRole(organizationId, token, userId, email) {
  if (!organizationId || !token) return "";
  try {
    const members = extractOrganizationMembers(await getOrganizationMembers(organizationId));
    return getRoleFromMemberList(members, userId, email);
  } catch {
    return "";
  }
}

const extractOrganizationMembers = (payload) =>
  Array.isArray(payload)
        ? payload
        : [
            payload?.members,
            payload?.memberships,
            payload?.items,
            payload?.results,
            payload?.data,
            payload?.data?.members,
            payload?.data?.memberships,
            payload?.data?.items,
            payload?.data?.results,
            payload?.data?.data?.members,
            payload?.data?.data?.items,
          ].find(Array.isArray) || [];

/**
 * Load the members of an organization and keep the API's failure message.
 * Members are used to resolve the current user's role, so callers need to know
 * whether an empty list means "no members" or "the request failed".
 */
async function getOrganizationMemberList(organizationId) {
  try {
    const members = extractOrganizationMembers(await getOrganizationMembers(organizationId));
    return { members, errorMessage: "" };
  } catch (error) {
    return {
      members: [],
      errorMessage: toDataServiceError(error, "Unable to load organization members").message,
    };
  }
}

function getRoleFromMemberList(members, userId, email) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const currentMember = members.find((member) => {
    const ids = [
      member?.userId,
      member?.user_id,
      member?.member?.userId,
      member?.member?.user_id,
      member?.member?.user?.id,
      member?.member?.user?._id,
      member?.user?.id,
      member?.user?._id,
      member?.profile?.id,
      member?.profile?._id,
      member?.member?.profile?.id,
      member?.member?.profile?._id,
    ]
      .filter(Boolean).map(String);
    const memberEmail = String(member?.email || member?.member?.email || member?.user?.email || member?.profile?.email || member?.member?.user?.email || member?.member?.profile?.email || "").trim().toLowerCase();
    return (userId && ids.includes(String(userId))) || (normalizedEmail && memberEmail === normalizedEmail);
  });
  const role = getOrganizationMemberRole(currentMember);
  return typeof role === "string" ? role : "";
}

export async function attachCurrentUserRolesToOrganizations(organizations = []) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  const userId = cookieStore.get("userId")?.value;
  const email = cookieStore.get("userEmail")?.value;

  return Promise.all(organizations.map(async (organization) => {
    const id = organization?.id || organization?._id || organization?.organizationId || organization?.organization_id;
    if (!id || !token) return { ...organization, id: id ? String(id) : "", organizationRole: "", members: [], membersError: "" };

    const { members, errorMessage } = await getOrganizationMemberList(String(id));
    const organizationRole = getRoleFromMemberList(members, userId, email);
    const displayMembers = normalizeOrganizationMembers(members);

    return { ...organization, id: String(id), organizationRole, members: displayMembers, membersError: errorMessage };
  }));
}


export const submitSubscribe = async (formData) => {
  const email = formData.get("email");
  const response = await safeFetch(`${URL}/newsletter/subscribe`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  const data = await response.json();
  if (data.message === "User is already subscribed") {
    return {
      success: false,
      data,
    };
  } else {
    return {
      success: true,
      data,
    };
  }
};


export const handleSearch = async (formData) => {
  const search = {
    purpose: formData.get("purpose"),
    location: formData.get("location") ?? "",
    type: formData.get("type") ?? "",
    minBedrooms: Number(formData.get("minBedrooms")) || "",
    minPrice: Number(formData.get("minPrice")) || "",
    maxPrice: Number(formData.get("maxPrice")) || "",
  }
  const { purpose, type, location, minBedrooms, minPrice, maxPrice } = search
  const params = new URLSearchParams({ purpose, type, state: location, minBedrooms: String(minBedrooms), minPrice: String(minPrice), maxPrice: String(maxPrice) });
  const organizationId = formData.get("organizationId");
  if (organizationId) params.set("organizationId", String(organizationId));
  redirect(`/search?${params.toString()}`)
}

export async function handleUserLogin(userData, requestedRedirectUrl = "") {
  const response = await fetch(`https://services.xpacy.com/api/v1/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ ...userData }),
  });
  const data = await response.json();
  if (!response.ok || data?.success === false) {
    return { success: false, message: data?.message || "Unable to log in. Check your details and try again." };
  }

  const auth = data?.data && typeof data.data === "object" ? data.data : data;
  const user = auth?.user || data?.user || auth?.profile || {};
  const rawRole = user.role || auth.role || data.role || user.user_role || data.user_role;
  const role = normalizeRole(rawRole);
  const userFlags = parseUserFlags(user?.flags || auth?.flags || data?.flags);
  const roleDestination = dashboardByRole[role];
  if (!roleDestination) {
    return { success: false, message: "Your account role is not supported for dashboard access." };
  }

  const accessToken = auth.accessToken || auth.access_token || auth.token || data.accessToken || data.access_token || data.token;
  if (typeof accessToken !== "string" || !accessToken) {
    return { success: false, message: "Login succeeded, but the session token was missing. Please try again." };
  }

  const cookieStore = await cookies();
  cookieStore.delete("organizationAdmin");
  cookieStore.delete("organizationId");
  cookieStore.delete("organizationRole");
  cookieStore.delete("organizationSubscription");
  cookieStore.delete("organizationSubscriptionPlan");
  cookieStore.delete("organizationSubscriptionPlanId");
  cookieStore.delete("organizationSubscriptionPaymentVerified");
  cookieStore.delete("pendingSubscriptionReference");
  cookieStore.set("token", accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24, // 1 day
  });
  cookieStore.set("userRole", role, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24,
  });
  if (userFlags) {
    cookieStore.set("userFlags", JSON.stringify(userFlags), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
  } else {
    cookieStore.delete("userFlags");
  }
  const userId = user.id || user._id || user.userId || user.user_id || auth.userId || auth.user_id;
  const email = user.email || auth.email;
  if (userId) cookieStore.set("userId", String(userId), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 });
  else cookieStore.delete("userId");
  if (email) cookieStore.set("userEmail", String(email), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 });
  else cookieStore.delete("userEmail");
  const refreshToken = auth.refreshToken || auth.refresh_token || data.refreshToken || data.refresh_token;
  if (typeof refreshToken === "string" && refreshToken) {
    cookieStore.set("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
  } else {
    cookieStore.delete("refreshToken");
  }

  const safeRequestedRedirectUrl = typeof requestedRedirectUrl === "string" &&
    requestedRedirectUrl.startsWith("/") &&
    !requestedRedirectUrl.startsWith("//") &&
    role === "user"
    ? requestedRedirectUrl
    : "";

  const isAdminRole = ["admin", "administrator", "superadmin", "superadministrator"].includes(role);
  if (isAdminRole) {
    return {
      success: true,
      message: "Logged in successfully",
      role: rawRole,
      flags: userFlags,
      redirectTo: "/dashboard/admin",
    };
  }

  // Use user.flags as an additional routing signal when not an org owner/manager
  if (userFlags && !userFlags.isOrgOwner && !userFlags.isManager) {
    if (userFlags.isPropertyOwner) {
      return {
        success: true,
        message: "Logged in successfully",
        role: rawRole,
        flags: userFlags,
        redirectTo: "/dashboard/property-owner",
      };
    }
    if (userFlags.isTenant) {
      return {
        success: true,
        message: "Logged in successfully",
        role: rawRole,
        flags: userFlags,
        redirectTo: safeRequestedRedirectUrl || "/dashboard/user",
      };
    }
  }

  const proceedParams = new URLSearchParams({ role });
  if (safeRequestedRedirectUrl) proceedParams.set("returnTo", safeRequestedRedirectUrl);

  return {
    success: true,
    message: "Logged in successfully",
    role: rawRole,
    flags: userFlags,
    redirectTo: `/auth/proceed?${proceedParams.toString()}`,
  };
}

function isRoleAllowedForUser(roleConfig, userFlags, fallbackDashboardRoles = []) {
  if (!roleConfig) return false;
  if (roleConfig.key === "user") return true;
  if (roleConfig.flagKey && Boolean(userFlags?.[roleConfig.flagKey])) return true;
  if (fallbackDashboardRoles.includes(roleConfig.dashboardRole)) return true;
  return false;
}

async function hasActiveSubscriptionForRoleLogin({
  selectedOrganizationId = "",
  isOrganizationOwner = false,
} = {}) {
  if (selectedOrganizationId) {
    const orgSub = await getOrganizationSubscription(selectedOrganizationId).catch(() => null);
    if (orgSub?.isActive) {
      return { isActive: true, isExpired: false };
    }
    if (isOrganizationOwner) {
      return { isActive: false, isExpired: Boolean(orgSub?.isExpired) };
    }
    if (await hasActiveAccountSubscription()) {
      return { isActive: true, isExpired: false };
    }
    return { isActive: false, isExpired: Boolean(orgSub?.isExpired) };
  }

  if (await hasActiveAccountSubscription()) {
    return { isActive: true, isExpired: false };
  }

  const orgsRaw = await getAllOrganization().catch(() => null);
  const organizations =
    [
      orgsRaw,
      orgsRaw?.data,
      orgsRaw?.organizations,
      orgsRaw?.docs,
      orgsRaw?.results,
      orgsRaw?.items,
      orgsRaw?.data?.organizations,
      orgsRaw?.data?.items,
    ].find(Array.isArray) || [];

  for (const org of organizations) {
    const orgId = String(
      org?.id || org?._id || org?.organizationId || org?.organization_id || ""
    ).trim();
    const orgSub = await getOrganizationSubscription(orgId, org).catch(() => null);
    if (orgSub?.isActive) {
      return { isActive: true, isExpired: false };
    }
  }

  return { isActive: false, isExpired: false };
}

export async function completeProceedSelection(organizationId, requestedReturnTo, selectedRole = "") {
  const cookieStore = await cookies();
  const rawLoginRole = cookieStore.get("userRole")?.value || "";
  const role = normalizeRole(rawLoginRole);
  const cookieUserFlags = parseUserFlags(cookieStore.get("userFlags")?.value);
  if (!cookieStore.get("token")?.value) {
    return { success: false, message: "Your session has expired. Please log in again." };
  }

  const overviewRaw = await getUserOverview().catch(() => null);
  const overviewFlagsSource =
    overviewRaw?.flags || overviewRaw?.value?.flags || overviewRaw?.data?.flags || null;
  const userFlags = overviewFlagsSource
    ? {
        isTenant: Boolean(overviewFlagsSource.isTenant),
        isPropertyOwner: Boolean(overviewFlagsSource.isPropertyOwner),
        isManager: Boolean(overviewFlagsSource.isManager),
        isOrgOwner: Boolean(overviewFlagsSource.isOrgOwner),
      }
    : cookieUserFlags;
  if (overviewFlagsSource) {
    cookieStore.set("userFlags", JSON.stringify(userFlags), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
  }

  let redirectTo = "/dashboard/user";

  if (["admin", "administrator", "superadmin", "superadministrator"].includes(role)) {
    cookieStore.delete("organizationId");
    cookieStore.delete("organizationRole");
    return { success: true, redirectTo: "/dashboard/admin" };
  }

  const hasSelectedRole = typeof selectedRole === "string" && Boolean(selectedRole.trim());
  const requestedRoleConfig = hasSelectedRole ? resolveProceedRoleConfig(selectedRole) : null;
  if (hasSelectedRole && !requestedRoleConfig) {
    return { success: false, message: "Invalid role selected. Please try again." };
  }

  const hasSelectedOrg = typeof organizationId === "string" && Boolean(organizationId.trim());

  if (hasSelectedOrg) {
    const selectedOrganizationId = organizationId.trim();

    let currentUserId = String(cookieStore.get("userId")?.value || "").trim();
    let currentUserEmail = String(cookieStore.get("userEmail")?.value || "").trim().toLowerCase();
    let currentUserName = "";

    const [members, profileRaw] = await Promise.all([
      getOrganizationMembers(selectedOrganizationId).catch(() => []),
      !currentUserId || !currentUserEmail
        ? getUserProfile().catch(() => null)
        : Promise.resolve(null),
    ]);

    if (profileRaw) {
      const profile =
        profileRaw?.user ??
        profileRaw?.data?.user ??
        profileRaw?.data ??
        profileRaw ??
        null;
      if (profile && typeof profile === "object") {
        if (!currentUserId) {
          currentUserId = String(profile.id || profile._id || profile.userId || "").trim();
        }
        if (!currentUserEmail) {
          currentUserEmail = String(profile.email || "").trim().toLowerCase();
        }
        currentUserName = [
          profile.firstName || profile.firstname,
          profile.lastName || profile.lastname,
        ]
          .filter(Boolean)
          .join(" ")
          .trim();
      }
    }

    const matchedOrgRole = findCurrentUserOrganizationRole(members, {
      userId: currentUserId,
      email: currentUserEmail,
      fullName: currentUserName,
    });
    const resolvedOrgRole = matchedOrgRole || rawLoginRole || role;
    const normalizedOrgRole = normalizeRole(resolvedOrgRole);
    const orgDashboardRole = getDashboardRole(role, resolvedOrgRole, userFlags);
    const fallbackDashboardRoles = [
      orgDashboardRole,
      getDashboardRole(role, "", null),
    ].filter(Boolean);
    const isOrganizationOwner = matchedOrgRole
      ? ["owner", "organizationowner", "orgowner"].includes(normalizedOrgRole)
      : ["owner", "organizationowner", "orgowner"].includes(role) ||
        Boolean(userFlags?.isOrgOwner);

    if (requestedRoleConfig) {
      if (!isRoleAllowedForUser(requestedRoleConfig, userFlags, fallbackDashboardRoles)) {
        return {
          success: false,
          message: "You do not have permission to proceed with the selected role.",
        };
      }

      if (requestedRoleConfig.key === "user") {
        cookieStore.delete("organizationId");
        cookieStore.set("organizationRole", "user", {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          path: "/",
          maxAge: 60 * 60 * 24,
        });
        redirectTo = "/dashboard/user";
      } else {
        const subCheck = await hasActiveSubscriptionForRoleLogin({
          selectedOrganizationId,
          isOrganizationOwner,
        });
        if (!subCheck.isActive) {
          return {
            success: false,
            requiresSubscription: true,
            redirectTo: `/auth/subscriptions?organizationId=${encodeURIComponent(selectedOrganizationId)}`,
            message: subCheck.isExpired
              ? "Your subscription has expired. Please renew your plan to log in with this role, or continue as a User."
              : "An active subscription is required to log in with this role. Please subscribe or continue as a User.",
          };
        }

        cookieStore.set("organizationId", selectedOrganizationId, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          path: "/",
          maxAge: 60 * 60 * 24,
        });
        cookieStore.set("organizationRole", requestedRoleConfig.orgRoleValue, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          path: "/",
          maxAge: 60 * 60 * 24,
        });
        redirectTo = getDashboardPath(requestedRoleConfig.dashboardRole);
      }
    } else {
      const targetDashboardRole =
        orgDashboardRole || getDashboardRole(role, "", null) || "user";
      if (targetDashboardRole !== "user") {
        const subCheck = await hasActiveSubscriptionForRoleLogin({
          selectedOrganizationId,
          isOrganizationOwner,
        });
        if (!subCheck.isActive) {
          return {
            success: false,
            requiresSubscription: true,
            redirectTo: `/auth/subscriptions?organizationId=${encodeURIComponent(selectedOrganizationId)}`,
            message: subCheck.isExpired
              ? "Your subscription has expired. Please renew your plan to log in with this role, or continue as a User."
              : "An active subscription is required to log in with this role. Please subscribe or continue as a User.",
          };
        }
      }

      cookieStore.set("organizationId", selectedOrganizationId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24,
      });
      cookieStore.set("organizationRole", resolvedOrgRole, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24,
      });

      redirectTo =
        (orgDashboardRole ? getDashboardPath(orgDashboardRole) : null) ||
        dashboardByRole[role] ||
        "/dashboard/user";
    }
  } else {
    cookieStore.delete("organizationId");
    if (requestedRoleConfig) {
      const fallbackDashboardRoles = [getDashboardRole(role, "", null)].filter(Boolean);
      if (!isRoleAllowedForUser(requestedRoleConfig, userFlags, fallbackDashboardRoles)) {
        return {
          success: false,
          message: "Selected role is not enabled for your account.",
        };
      }

      if (requestedRoleConfig.key !== "user") {
        const subCheck = await hasActiveSubscriptionForRoleLogin();
        if (!subCheck.isActive) {
          return {
            success: false,
            requiresSubscription: true,
            redirectTo: "/auth/subscriptions",
            message:
              "An active subscription is required to log in with this role. Please subscribe or continue as a User.",
          };
        }
      }

      cookieStore.set("organizationRole", requestedRoleConfig.orgRoleValue, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24,
      });
      redirectTo = getDashboardPath(requestedRoleConfig.dashboardRole);
    } else {
      cookieStore.delete("organizationRole");
      redirectTo = "/dashboard/user";
    }
  }

  const orgDashboardPrefixes = [
    "/dashboard/facility-manager",
    "/dashboard/property-manager",
    "/dashboard/property-owner",
  ];
  const isOrgScopedReturnTo =
    typeof requestedReturnTo === "string" &&
    orgDashboardPrefixes.some((prefix) => requestedReturnTo.startsWith(prefix));
  const returnTo =
    !hasSelectedOrg &&
    !requestedRoleConfig &&
    typeof requestedReturnTo === "string" &&
    requestedReturnTo.startsWith("/") &&
    !requestedReturnTo.startsWith("//") &&
    !isOrgScopedReturnTo
      ? requestedReturnTo
      : redirectTo;

  return { success: true, redirectTo: returnTo };
}

export async function proceedWithRole(selectedRole, organizationId = "", requestedReturnTo = "") {
  if (typeof selectedRole !== "string" || !selectedRole.trim()) {
    return { success: false, message: "Please select a role to continue." };
  }
  return completeProceedSelection(organizationId, requestedReturnTo, selectedRole.trim());
}

export async function setActiveOrganization(organizationId) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  const role = normalizeRole(cookieStore.get("userRole")?.value);
  if (!token || role !== "propertyowner" || cookieStore.get("organizationAdmin")?.value !== "1") {
    return { success: false, message: "You cannot switch organizations with this account." };
  }
  if (typeof organizationId !== "string" || !organizationId.trim()) {
    return { success: false, message: "Choose an organization." };
  }

  try {
    const response = await safeFetch("https://services.xpacy.com/api/v1/organizations?page=1&limit=100", {
      method: "GET",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) return { success: false, message: "Could not verify your organization access." };
    const payload = await response.json();
    const organizations = [payload, payload?.data, payload?.organizations, payload?.data?.organizations, payload?.items]
      .find(Array.isArray) || [];
    const hasAccess = organizations.some((organization) =>
      String(organization?.id || organization?._id || organization?.organizationId || organization?.organization_id || "") === organizationId.trim()
    );
    if (!hasAccess) return { success: false, message: "You do not have access to that organization." };

    cookieStore.set("organizationId", organizationId.trim(), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    const organizationRole = await getOrganizationMembershipRole(
      organizationId.trim(), token, cookieStore.get("userId")?.value, cookieStore.get("userEmail")?.value
    );
    if (organizationRole) cookieStore.set("organizationRole", organizationRole, {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30,
    });
    else cookieStore.delete("organizationRole");
    revalidatePath("/dashboard/property-owner");
    return { success: true };
  } catch {
    return { success: false, message: "Could not switch organizations. Try again." };
  }
}

export async function createOrganizationForCurrentUser(data) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) return { success: false, message: "Please log in to create an organization." };
  const selectedPlan = cookieStore.get("organizationSubscriptionPlan")?.value;
  const selectedPlanId = cookieStore.get("organizationSubscriptionPlanId")?.value || "";
  const existingActiveSubscription = await hasActiveAccountSubscription();
  if (!existingActiveSubscription && !isValidOrganizationPlanSlug(selectedPlan)) {
    return { success: false, message: "Choose an organization subscription plan before completing setup." };
  }
  const freeActivation = cookieStore.get("organizationSubscriptionPaymentVerified")?.value === "free";
  if (!existingActiveSubscription && !freeActivation && cookieStore.get("organizationSubscriptionPaymentVerified")?.value !== "verified" && !(await isPaymentReferenceConfirmed(cookieStore.get("pendingSubscriptionReference")?.value))) {
    return {
      success: false,
      message: "Payment is not confirmed yet. Complete checkout and try again after the provider confirms it.",
    };
  }
  if (!existingActiveSubscription && !(await hasActiveAccountSubscriptionForPlan(selectedPlan, selectedPlanId))) {
    return {
      success: false,
      message: "We have not confirmed an active subscription for this plan yet. Complete checkout and wait for the payment confirmation before finishing organization setup.",
    };
  }

  const payload = {
    name: String(data?.name || "").trim(),
    slug: String(data?.slug || "").trim(),
    email: String(data?.email || "").trim(),
    phone: String(data?.phone || "").trim(),
    address: String(data?.address || "").trim(),
    city: String(data?.city || "").trim(),
    state: String(data?.state || "").trim(),
    country: String(data?.country || "").trim(),
    timezone: String(data?.timezone || "").trim(),
    currency: String(data?.currency || "").trim(),
  };
  if (!payload.name || !payload.slug) {
    return { success: false, message: "Organization name and slug are required." };
  }

  try {
    const response = await safeFetch("https://services.xpacy.com/api/v1/organizations", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    const result = await response.json();
    if (!response.ok || result?.success === false || result?.error) {
      return { success: false, message: result?.message || result?.error || "Could not create the organization." };
    }
    const organization = result?.data?.organization || result?.organization || result?.data || result;
    const organizationId = organization?.id || organization?._id || organization?.organizationId;
    if (!organizationId) return { success: false, message: "The organization was created, but the response did not include its ID." };

    cookieStore.set("userRole", "propertyowner", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    cookieStore.set("organizationAdmin", "1", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    cookieStore.set("organizationRole", "ADMIN", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    cookieStore.set("organizationId", String(organizationId), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    cookieStore.delete("organizationSubscriptionPlan");
    cookieStore.delete("organizationSubscriptionPlanId");
    cookieStore.delete("organizationSubscriptionPaymentVerified");
    cookieStore.delete("pendingSubscriptionReference");
    revalidatePath("/dashboard/property-owner");
    return { success: true, redirectTo: "/dashboard/property-owner" };
  } catch (error) {
    return { success: false, message: error?.message || "Could not create the organization." };
  }
}

export async function selectOrganizationSubscriptionPlan(formData) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  const planId = String(formData.get("planId") || "");
  const requestedReturnTo = String(formData.get("returnTo") || "");
  const returnTo = requestedReturnTo.startsWith("/admin/add-new-organization")
    ? requestedReturnTo
    : "/admin/add-new-organization";

  if (!token) {
    redirect(`/auth/log-in?redirectUrl=${encodeURIComponent(returnTo)}`);
  }
  if (!isValidOrganizationPlanSlug(planId)) {
    redirect(`/dashboard/user/subscriptions?returnTo=${encodeURIComponent(returnTo)}&error=invalid-plan`);
  }

  setOrganizationPlanSelection(cookieStore, { planId, planSlug: planId });
  redirect(returnTo);
}


function getApiErrorMessage(data, fallback) {
  const message = data?.message ?? data?.error ?? data?.details;
  if (Array.isArray(message)) return message.filter(Boolean).join(". ");
  if (typeof message === "string" && message.trim()) return message;
  return fallback;
}

export async function handleSignup(userData, referralCode) {
  try {
    const email = String(userData?.email || "").trim().toLowerCase();
    const password = String(userData?.password || "");
    const firstName = String(
      userData?.firstName ?? userData?.firstname ?? ""
    ).trim();
    const lastName = String(
      userData?.lastName ?? userData?.lastname ?? ""
    ).trim();
    const phone = String(
      userData?.phone ?? userData?.phoneNumber ?? ""
    ).trim();

    if (!email || !password || !firstName || !lastName) {
      return {
        success: false,
        message: "Email, password, first name, and last name are required.",
      };
    }

    // RegisterDto: { email*, password*, firstName*, lastName*, phone? }
    const payload = {
      email,
      password,
      firstName,
      lastName,
      ...(phone ? { phone } : {}),
    };

    const query = referralCode
      ? `?referralCode=${encodeURIComponent(referralCode)}`
      : "";
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/auth/register${query}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    let data = null;
    try {
      data = await response.json();
    } catch {
      data = { message: response.statusText };
    }

    if (!response.ok) {
      console.error("handleSignup failed:", {
        status: response.status,
        data,
      });
      return {
        success: false,
        message: getApiErrorMessage(
          data,
          "We could not create your account. Please try again."
        ),
      };
    }

    return {
      success: true,
      message:
        data?.message ||
        "Account created. Check your email to verify your address.",
      user: data?.data?.user || data?.user || data?.data || null,
    };
  } catch (error) {
    console.error("handleSignup error:", error);
    return {
      success: false,
      message:
        error?.message || "We could not create your account. Please try again.",
    };
  }
}

export async function handlePropertyOwnerSignup(userData, referralCode) {
  // The dedicated /property-owner/register endpoint was retired with the legacy API.
  // Owner accounts are created through the shared auth register endpoint.
  return handleSignup(userData, referralCode);
}

// ...existing imports...
import { headers } from "next/headers"
import { SERVICES_URL } from "./constants";

// ...

export async function handleCompleteOwnerRegistration(userData, token) {
  try {
    if (!token) return { success: false, message: "Token is missing" }

    const response = await safeFetch(`${URL}/property-owner/complete-registration?token=${token}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ password: userData.password })
    })
    
    let data;
    try {
       data = await response.json();
    } catch (error) {
       return { success: false, message: "Invalid server response" };
    }

    if (!response.ok) {
      return { success: false, message: data.message || "Failed to complete registration" }
    }

    return { success: true, message: data.message }
  } catch (error) {
    return { success: false, message: error.message || "An unexpected error occurred" }
  }
}

export async function resendPropertyOwnerRegistrationEmail(email) {
  const response = await safeFetch(`${URL}/property-owner/resend-registration-email`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email })
  })
  const data = await response.json();

  if (!response.ok) return { success: false, message: data.message }

  return { success: true, message: data.message }
}

export async function handleSaveProperty(id) {
  const cookiesStore = await cookies();
  const token = cookiesStore.get("token")
  if (!token?.value) throw new Error("Please log in to continue")
  
  const body = JSON.stringify({ propertyId: id });

  const response = await safeFetch(`${URL}/user-property/saved-properties`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-type": "application/json",
    },
    body: body
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || data.error || "Failed to save property");
  }
  
  revalidateTag("saved-properties");
  revalidatePath("/dashboard/user/saved-properties");
  return data;
}

export async function handleBookProperty(id) {
  throw new Error("Select a listing, unit and booking dates to continue.");
}



export async function handleDelteSavedProp(savedPropertyId) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  if (!token?.value) throw new Error("Please Log in to continue");
  const response = await safeFetch(`${URL}/user-property/delete-saved-property/${savedPropertyId}`, {
    method: "DELETE",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-type": "application/json",
    }
  });
  const data = await response.json();
  revalidateTag('saved-properties');
  revalidatePath("/dashboard/user/saved-properties");
  return data
}

export async function handleLogOut() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");

  // Best-effort server-side session invalidation with 2.5s timeout — always clear local cookies regardless of result
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500);
    await safeFetch(`https://services.xpacy.com/api/v1/auth/logout`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token?.value}`,
      },
    }).finally(() => clearTimeout(timeout));
  } catch (_) {
    // Swallow network errors — local logout must still proceed
  }

  cookieStore.delete("token");
  cookieStore.delete("refreshToken");
  cookieStore.delete("userRole");
  cookieStore.delete("userFlags");
  cookieStore.delete("organizationAdmin");
  cookieStore.delete("organizationId");
  cookieStore.delete("organizationRole");
  cookieStore.delete("userId");
  cookieStore.delete("userEmail");
  cookieStore.delete("organizationSubscription");
  cookieStore.delete("organizationSubscriptionPlan");
  cookieStore.delete("organizationSubscriptionPlanId");
  cookieStore.delete("organizationSubscriptionPaymentVerified");
  cookieStore.delete("pendingSubscriptionReference");
  redirect("/auth/log-in");
}


export async function uploadDisplayPhoto(formData) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  if (!token?.value) throw new Error("Please Log in to continue");
  const response = await safeFetch(`${URL}/user/upload-display-image`, {
    method: "PUT",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
    },
    body: formData
  });
  const data = await response.json();
  revalidateTag("user-profile");
  return data
}

export async function updateUserProfile(userData) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  if (!token?.value) throw new Error("Please Log in to continue");
  const response = await safeFetch(`https://services.xpacy.com/api/v1/users/${userData.id}`,
   {
    method: "PATCH",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ ...userData })
  });
  const data = await response.json();
  revalidateTag("user-profile");
  return data
}

export async function deleteCurrentUserProfile() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) return { success: false, message: "Please log in to continue." };

  try {
    let userId = cookieStore.get("userId")?.value;
    if (!userId) {
      const profileResponse = await safeFetch("https://services.xpacy.com/api/v1/auth/profile", {
        method: "GET",
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        cache: "no-store",
      });
      if (profileResponse.ok) {
        const profilePayload = await profileResponse.json();
        const profile = profilePayload?.user || profilePayload?.data?.user || profilePayload?.data || profilePayload;
        userId = profile?.id || profile?._id || profile?.userId || profile?.user_id;
      }
    }
    if (!userId) return { success: false, message: "Could not identify your account. Please sign in again and retry." };

    const response = await safeFetch(`https://services.xpacy.com/api/v1/users/${encodeURIComponent(userId)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
    });
    let result = null;
    try { result = await response.json(); } catch {}
    if (!response.ok || result?.success === false || result?.error) {
      return { success: false, message: result?.message || result?.error || "Could not delete your profile." };
    }

    ["token", "refreshToken", "userRole", "userFlags", "userId", "userEmail", "organizationAdmin", "organizationId", "organizationRole", "organizationSubscription", "organizationSubscriptionPlan", "organizationSubscriptionPlanId", "organizationSubscriptionPaymentVerified", "pendingSubscriptionReference"].forEach((name) => cookieStore.delete(name));
    return { success: true };
  } catch {
    return { success: false, message: "Could not delete your profile. Please try again." };
  }
}

export async function updateUserPassword(userData) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  if (!token?.value) throw new Error("Please Log in to continue");
  const response = await safeFetch(`${URL}/user/change-password`, {
    method: "PUT",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ ...userData })
  });
  const data = await response.json();
  return data
}



export async function createBooking(formData) {
  return createPropertyBooking(formData, formData?.propertyId || formData?.property_id || null);
};

export async function getBookingListingOptions(propertyId) {
  if (!propertyId) return [];
  const result = await getPublicListingsForProperty(propertyId);
  return (Array.isArray(result?.listings) ? result.listings : [])
    .map((listing) => ({
      listingId: String(listing?.id || listing?._id || ""),
      unitId: String(listing?.unitId || listing?.unit?.id || listing?.unit?._id || ""),
      label: [listing?.title || listing?.listingType || "Listing", listing?.unit?.unitNumber && `Unit ${listing.unit.unitNumber}`].filter(Boolean).join(" · "),
      status: String(listing?.status || "").toUpperCase(),
    }))
    .filter((listing) => listing.listingId && listing.unitId && (!listing.status || listing.status === "PUBLISHED"));
}

export async function handleBookService(form, propertyIdArg) {
  const raw =
    form instanceof FormData
      ? Object.fromEntries(form.entries())
      : form && typeof form === "object"
        ? form
        : {};

  const resolvedPropertyId = String(
    propertyIdArg || raw.propertyId || raw.property_id || ""
  ).trim();

  let scheduledAt = String(raw.scheduledAt ?? raw.scheduled_at ?? "").trim();
  if (!scheduledAt && raw.scheduled_date) {
    const safeTime = String(raw.scheduled_time || "09:00").trim();
    const parsed = new Date(`${raw.scheduled_date}T${safeTime}:00`);
    if (!Number.isNaN(parsed.getTime())) {
      scheduledAt = parsed.toISOString();
    }
  }

  const payload = {
    title: String(raw.title || raw.service_type || raw.category || "").trim(),
    unitId: String(raw.unitId || raw.unit_id || "").trim(),
    description: raw.description ?? raw.service_description ?? "",
    buildingId: raw.buildingId ?? raw.building_id ?? "",
    priority: raw.priority ?? "",
    category: raw.category ?? raw.service_type ?? "",
    estimatedCost: raw.estimatedCost ?? raw.estimated_cost,
    scheduledAt,
  };

  return await createMaintenanceRequest(payload, resolvedPropertyId);
};

export async function handleContact(formData) {
  const response = await safeFetch(`${URL}/contact/send-mail`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(formData)
  });
  const data = await response.json();
  return data
}

export async function handleRegisterOwner(formData) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`${URL}/admin/register-propertyowner`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(formData)
  });
  const data = await response.json();
  return data;
}


/////////////////////////////////////*INVOICES*/////////////////////////////////////////////////


const INVOICE_TYPE_ENUM = [
  "RENT",
  "BOOKING",
  "MAINTENANCE",
  "SERVICE_CHARGE",
  "UTILITY",
  "OTHER",
];

function normalizeInvoiceType(rawType) {
  const upper = String(rawType || "").trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (upper === "SHORTLET") return "BOOKING";
  if (upper === "SERVICE") return "MAINTENANCE";
  return upper;
}

function normalizeInvoiceDueDate(rawDate) {
  if (!rawDate) return "";
  if (rawDate instanceof Date) {
    return Number.isNaN(rawDate.getTime()) ? "" : rawDate.toISOString().split("T")[0];
  }
  const str = String(rawDate).trim();
  if (!str) return "";
  return str;
}

function unwrapInvoiceRecord(result) {
  return result?.data?.invoice || result?.invoice || result?.data || result;
}

export async function createInvoice(invoice, organisationId) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  const currentUserId = String(cookieStore.get("userId")?.value || "").trim();
  if (!token) {
    return { success: false, message: "Please log in to create an invoice." };
  }

  const propertyId = String(invoice?.propertyId || "").trim();
  if (!propertyId) {
    return {
      success: false,
      message: "Property ID is required to create an invoice.",
    };
  }

  let organizationId = String(
    organisationId || invoice?.organizationId || ""
  ).trim();
  if (!organizationId) {
    try {
      const response = await getPropertyById(propertyId);
      const property =
        response?.data?.property || response?.data || response?.property || response;
      organizationId = String(
        property?.organizationId ||
          property?.organization?.id ||
          property?.organization?._id ||
          ""
      ).trim();
    } catch {
      organizationId = "";
    }
  }
  if (!organizationId) {
    organizationId = String(cookieStore.get("organizationId")?.value || "").trim();
  }
  if (!organizationId) {
    return {
      success: false,
      message: "Organization ID is required to create an invoice.",
    };
  }

  const rawItems = Array.isArray(invoice?.items)
    ? invoice.items
    : invoice?.description
      ? [
          {
            description: invoice.description,
            quantity: invoice.quantity,
            unitPrice: invoice.unitPrice,
          },
        ]
      : [];

  const items = rawItems.map((item) => ({
    description: String(item?.description || "").trim(),
    quantity: Number(item?.quantity),
    unitPrice: Number(item?.unitPrice),
  }));

  if (!items.length) {
    return {
      success: false,
      message: "At least one invoice item is required.",
    };
  }
  if (
    items.some(
      (item) =>
        !item.description ||
        !Number.isFinite(item.quantity) ||
        item.quantity <= 0 ||
        !Number.isFinite(item.unitPrice) ||
        item.unitPrice < 0
    )
  ) {
    return {
      success: false,
      message:
        "Invoice items need a description, positive quantity, and non-negative unit price.",
    };
  }

  const computedSubtotal = items.reduce(
    (sum, item) => sum + item.quantity * item.unitPrice,
    0
  );
  const rawSubtotal = invoice?.subtotal ?? invoice?.subTotal;
  const subtotal =
    rawSubtotal !== undefined && rawSubtotal !== null && rawSubtotal !== ""
      ? Number(rawSubtotal)
      : computedSubtotal;
  const tax =
    invoice?.tax !== undefined && invoice?.tax !== null && invoice?.tax !== ""
      ? Number(invoice.tax)
      : 0;
  const discount =
    invoice?.discount !== undefined && invoice?.discount !== null && invoice?.discount !== ""
      ? Number(invoice.discount)
      : 0;
  const rawTotal = invoice?.total;
  const total =
    rawTotal !== undefined && rawTotal !== null && rawTotal !== ""
      ? Number(rawTotal)
      : Math.max(0, subtotal + tax - discount);

  if (![subtotal, tax, discount, total].every(Number.isFinite)) {
    return {
      success: false,
      message: "Invoice subtotal, tax, discount, and total must be valid numbers.",
    };
  }
  if (subtotal < 0 || tax < 0 || discount < 0 || total < 0) {
    return {
      success: false,
      message: "Invoice amounts cannot be negative.",
    };
  }

  const type = normalizeInvoiceType(invoice?.type || invoice?.invoiceReason);
  const customerId = String(
    invoice?.customerId ||
      invoice?.recipientId ||
      invoice?.recipientID ||
      (type === "BOOKING" ? "" : currentUserId)
  ).trim();
  const unitId = String(invoice?.unitId || "").trim();
  const currency = String(invoice?.currency || "USD").trim().toUpperCase();
  const dueDate = normalizeInvoiceDueDate(invoice?.dueDate);

  if (!customerId) {
    return {
      success: false,
      message: "Customer ID is required to create an invoice.",
    };
  }
  if (!INVOICE_TYPE_ENUM.includes(type)) {
    return {
      success: false,
      message: `Invoice type must be one of: ${INVOICE_TYPE_ENUM.join(", ")}.`,
    };
  }
  if (!dueDate) {
    return {
      success: false,
      message: "Due date is required to create an invoice.",
    };
  }

  const payload = {
    propertyId,
    ...(unitId ? { unitId } : {}),
    customerId,
    type,
    items,
    subtotal,
    tax,
    discount,
    total,
    currency,
    dueDate,
  };

  try {
    const endpoint = new globalThis.URL("https://services.xpacy.com/api/v1/invoices");
    endpoint.searchParams.set("organizationId", organizationId);
    const response = await safeFetch(endpoint.toString(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    const result = await response.json().catch(() => ({}));

    if (!response.ok || result?.success === false || result?.error) {
      const message = Array.isArray(result?.message)
        ? result.message.join(", ")
        : result?.message || result?.error;
      return {
        success: false,
        message: message || `Invoice creation failed (${response.status}).`,
      };
    }

    revalidatePath("/dashboard/admin/payments");
    revalidatePath("/dashboard/user/payments");
    revalidatePath("/dashboard/facility-manager/invoices");
    revalidatePath("/dashboard/facility-manager/payments");
    revalidatePath("/dashboard/property-owner/payments");
    revalidatePath("/dashboard/property-manager/payments");

    const record = unwrapInvoiceRecord(result);
    return {
      ...(record && typeof record === "object" ? record : {}),
      success: true,
      data: record,
    };
  } catch (err) {
    return {
      success: false,
      message: err?.message || "Invoice creation failed.",
    };
  }
}

export async function submitInvoiceAction(invoice, organisationId) {
  return createInvoice(invoice, organisationId);
}




export async function cancelInvoice(id) {
  const cookieStore = await cookies();
const token = cookieStore.get("token");
  const res = await safeFetch(`https://services.xpacy.com/api/v1/invoices/${id}/cancel`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token?.value}`,
      },
      body: JSON.stringify({}),
      cache: "no-store",
    }
  )

  if (!res.ok) {
    let errorMsg = "Invoice creation failed";
    try {
      const errorData = await res.json();
      errorMsg = errorData.message || errorData.error || errorMsg;
    } catch {
      const errorText = await res.text();
      try {
         // Attempt to extract title from HTML if it's an HTML error page
         const titleMatch = errorText.match(/<title>(.*?)<\/title>/);
         if (titleMatch && titleMatch[1]) errorMsg = titleMatch[1];
      } catch (e) {}
    }
    throw new Error(errorMsg);
  }
  return res.json()
}



export async function processInvoice(id) {
  if (!id) throw new Error("Invoice is missing.");
  const invoiceResult = await getInvoiceById(id);
  const invoice = invoiceResult?.data?.invoice || invoiceResult?.data || invoiceResult?.invoice || invoiceResult;
  const amount = invoice?.amount ?? invoice?.totalAmount ?? invoice?.total ?? invoice?.balanceDue;
  if (!(Number(amount) > 0)) throw new Error("Invoice amount is unavailable or already paid.");
  return iniializePayment({
    id: invoice?.id || invoice?._id || id,
    amount: Number(amount),
    currency: invoice?.currency || "NGN",
    method: "CARD",
    idempotencyKey: `invoice-${invoice?.id || invoice?._id || id}`,
  });

}

/////////////////////////////////////*PAYMENTS*/////////////////////////////////////////////////


export async function iniializePayment(invoice){
  const result = await initializeGatewayPayment({
    invoiceId: String(invoice?.id || invoice?.invoiceId || "").trim(),
    amount: invoice?.amount,
    currency: invoice?.currency || "NGN",
    method: invoice?.method || "CARD",
    idempotencyKey: invoice?.idempotencyKey,
  });
  if (!result.success) throw new Error(result.message || "Payment initialization failed.");
  return { ...result.data, checkoutUrl: result.checkoutUrl, authorization_url: result.checkoutUrl };
}

export async function verifyPayment(reference) {
  const cleanReference = String(reference || "").trim();
  if (!cleanReference) throw new Error("Payment reference is required.");
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) throw new Error("Please log in to verify a payment.");

  const response = await safeFetch("https://services.xpacy.com/api/v1/payments/verify", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    body: JSON.stringify({ reference: cleanReference }),
    cache: "no-store",
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result?.success !== true || result?.error) {
    const message = Array.isArray(result?.message) ? result.message.join(", ") : result?.message || result?.error;
    throw new Error(message || `Payment verification failed (${response.status}).`);
  }
  return result;
}

export async function initializeBookingPayment(options) {
  const { invoiceDraft, ...gatewayOptions } = options || {};
  const result = await initializeGatewayPayment(gatewayOptions);
  const data = result.data;
  const reference = data?.reference || data?.paymentReference || data?.transactionReference ||
    data?.transaction?.reference || data?.payment?.reference || result?.reference;
  if (result.success) {
    const cookieStore = await cookies();
    if (reference) {
      cookieStore.set("pendingBookingPaymentReference", String(reference), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24,
      });
    }
    if (
      invoiceDraft &&
      typeof invoiceDraft === "object" &&
      !gatewayOptions.invoiceId
    ) {
      cookieStore.set(
        "pendingBookingInvoice",
        JSON.stringify({
          ...invoiceDraft,
          reference: String(reference || ""),
        }),
        {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          path: "/",
          maxAge: 60 * 60 * 24,
        }
      );
    }
  }
  return result;
}

export async function verifyBookingPaymentAndCreateInvoice(reference) {
  const cookieStore = await cookies();
  const cleanReference = String(
    reference || cookieStore.get("pendingBookingPaymentReference")?.value || ""
  ).trim();

  if (!cleanReference) {
    return {
      status: "unavailable",
      invoiceId: "",
      message:
        "No payment reference was found. Return to your bookings to check your reservation.",
    };
  }

  let status = "unavailable";
  let message = "Payment verification is unavailable. Please try again.";
  let payment = null;

  try {
    const result = await verifyPayment(cleanReference);
    payment =
      result?.data?.payment ||
      result?.payment ||
      result?.data?.data ||
      result?.data ||
      result;
    const state = String(
      payment?.status ||
        payment?.paymentStatus ||
        payment?.payment_status ||
        payment?.transactionStatus ||
        ""
    ).toUpperCase();

    if (
      ["PAID", "SUCCESS", "SUCCESSFUL", "SUCCEEDED", "COMPLETED"].includes(state) ||
      payment?.paid === true ||
      payment?.isPaid === true
    ) {
      status = "paid";
      message = "Your payment has been verified successfully.";
    } else if (
      ["FAILED", "CANCELLED", "CANCELED", "EXPIRED", "REFUNDED"].includes(state)
    ) {
      status = "failed";
      message =
        "The payment service reported that this payment was not completed.";
    } else {
      status = "pending";
      message =
        "Your payment has not been confirmed yet. You can check again shortly.";
    }
  } catch (error) {
    return {
      status: "unavailable",
      invoiceId: "",
      message:
        error?.message || "Payment verification is unavailable. Please try again.",
    };
  }

  if (status !== "paid") {
    return { status, invoiceId: "", message };
  }

  const existingInvoiceId = String(
    payment?.invoiceId || payment?.invoice?.id || payment?.invoice?._id || ""
  ).trim();

  let pendingDraft = null;
  const rawDraft = cookieStore.get("pendingBookingInvoice")?.value;
  if (rawDraft) {
    try {
      const parsed = JSON.parse(rawDraft);
      if (parsed && typeof parsed === "object") {
        pendingDraft = parsed;
      }
    } catch {
      pendingDraft = null;
    }
  }

  if (
    !existingInvoiceId &&
    pendingDraft &&
    (!pendingDraft.reference || pendingDraft.reference === cleanReference)
  ) {
    const customerId = String(
      pendingDraft.customerId || cookieStore.get("userId")?.value || ""
    ).trim();

    try {
      const invRes = await createInvoice(
        {
          propertyId: pendingDraft.propertyId,
          unitId: pendingDraft.unitId,
          customerId,
          type: pendingDraft.type || "BOOKING",
          items: pendingDraft.items,
          subtotal: pendingDraft.subtotal,
          tax: pendingDraft.tax ?? 0,
          discount: pendingDraft.discount ?? 0,
          total: pendingDraft.total,
          currency: pendingDraft.currency || "NGN",
          dueDate:
            pendingDraft.dueDate || new Date().toISOString().split("T")[0],
        },
        pendingDraft.organizationId || undefined
      );

      if (invRes?.success === false) {
        return {
          status: "paid",
          invoiceId: "",
          bookingId: String(pendingDraft.bookingId || ""),
          invoiceError:
            invRes.message || "Invoice could not be created automatically.",
          message:
            invRes.message ||
            "Your Nomba payment was verified, but we could not create the invoice automatically. Please contact support or check your bookings.",
        };
      }

      const createdInvoiceId = String(
        invRes?.id ||
          invRes?._id ||
          invRes?.invoiceId ||
          invRes?.data?.id ||
          invRes?.data?._id ||
          ""
      ).trim();

      cookieStore.delete("pendingBookingInvoice");
      cookieStore.delete("pendingBookingPaymentReference");

      return {
        status: "paid",
        invoiceId: createdInvoiceId,
        bookingId: String(pendingDraft.bookingId || ""),
        message:
          "Your Nomba payment has been verified and your booking invoice has been created.",
      };
    } catch (err) {
      return {
        status: "paid",
        invoiceId: "",
        bookingId: String(pendingDraft.bookingId || ""),
        invoiceError:
          err?.message || "Invoice could not be created automatically.",
        message:
          "Your Nomba payment was verified, but we could not create the invoice automatically. Please contact support or check your bookings.",
      };
    }
  }

  cookieStore.delete("pendingBookingPaymentReference");
  cookieStore.delete("pendingBookingInvoice");

  return {
    status: "paid",
    invoiceId: existingInvoiceId,
    message,
  };
}


/////////////////////////////////////*AUTHENTICATION*/////////////////////////////////////////////////


export async function requestPasswordReset(email) {
  const response = await safeFetch(`${URL}/user/request-password-reset`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email })
  });
  const data = await response.json();
  return data;
}

export async function resetPassword(token, newPassword) {
  const response = await safeFetch(`${URL}/user/reset-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, newPassword })
  });
  const data = await response.json();
  return data;
}

export async function uploadKyc(formData) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  if (!token?.value) throw new Error("Please Log in to continue");

  const response = await safeFetch(`${URL}/user/upload-kyc`, {
    method: "PUT",
    headers: { "Authorization": `Bearer ${token?.value}` },
    body: formData,
  });
  const data = await response.json();
  revalidateTag("user-profile");
  return data;
}

export async function addFeaturedProperty(propertyId) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`${URL}/property/add-featured-property/${propertyId}`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    }
  });
  const {data} = await response.json();
  revalidateTag("featured-properties");
  return data;
}

export async function removeFeaturedProperty(propertyId) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`${URL}/property/remove-featured-property/${propertyId}`, {
    method: "DELETE",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    }
  });
  const data = await response.json();
  revalidateTag("featured-properties");
  return data;
}

export async function deleteProperty(propertyId) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`${URL}/property/delete-property/${propertyId}`, {
    method: "DELETE",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    }
  });
  const data = await response.json();
  return data;
}

export async function rescheduleService(serviceId, scheduled_date, scheduled_time) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`${URL}/user/update-service/${serviceId}`, {
    method: "PUT",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ scheduled_date, scheduled_time })
  });
  const data = await response.json();
  revalidateTag("booked-services");
  return data;
}

export async function cancelService(serviceId) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`${URL}/user/cancel-service/${serviceId}`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    }
  });
  const data = await response.json();
  revalidateTag("booked-services");
  return data;
}

export async function createServiceProvider(formData) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`${URL}/service-provider/create-service-provider`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(formData)
  });
  const data = await response.json();
  return data;
}

export async function updateServiceProvider(id, formData) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`${URL}/service-provider/update-service-provider/${id}`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(formData)
  });
  const data = await response.json();
  return data;
}

export async function deleteServiceProvider(id) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`${URL}/service-provider/delete-service-provider/${id}`, {
    method: "GET",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    }
  });
  const data = await response.json();
  return data;
}

export async function updateInvoice(invoiceId, invoiceData) {
  const cleanId = String(invoiceId || "").trim();
  if (!cleanId) {
    return {
      success: false,
      message: "Invoice ID is required to update an invoice.",
    };
  }

  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) {
    return { success: false, message: "Please log in to update an invoice." };
  }

  const payload = {};
  if (invoiceData?.propertyId !== undefined && String(invoiceData.propertyId).trim()) {
    payload.propertyId = String(invoiceData.propertyId).trim();
  }
  if (invoiceData?.unitId !== undefined && String(invoiceData.unitId).trim()) {
    payload.unitId = String(invoiceData.unitId).trim();
  }
  if (invoiceData?.customerId !== undefined && String(invoiceData.customerId).trim()) {
    payload.customerId = String(invoiceData.customerId).trim();
  }
  if (invoiceData?.type !== undefined && String(invoiceData.type).trim()) {
    const normalizedType = normalizeInvoiceType(invoiceData.type);
    if (!INVOICE_TYPE_ENUM.includes(normalizedType)) {
      return {
        success: false,
        message: `Invoice type must be one of: ${INVOICE_TYPE_ENUM.join(", ")}.`,
      };
    }
    payload.type = normalizedType;
  }
  if (Array.isArray(invoiceData?.items)) {
    const items = invoiceData.items.map((item) => ({
      description: String(item?.description || "").trim(),
      quantity: Number(item?.quantity),
      unitPrice: Number(item?.unitPrice),
    }));
    if (
      items.length === 0 ||
      items.some(
        (item) =>
          !item.description ||
          !Number.isFinite(item.quantity) ||
          item.quantity <= 0 ||
          !Number.isFinite(item.unitPrice) ||
          item.unitPrice < 0
      )
    ) {
      return {
        success: false,
        message:
          "Invoice items need a description, positive quantity, and non-negative unit price.",
      };
    }
    payload.items = items;
  }
  if (invoiceData?.subtotal !== undefined && invoiceData?.subtotal !== null && invoiceData?.subtotal !== "") {
    payload.subtotal = Number(invoiceData.subtotal);
  }
  if (invoiceData?.tax !== undefined && invoiceData?.tax !== null && invoiceData?.tax !== "") {
    payload.tax = Number(invoiceData.tax);
  }
  if (invoiceData?.discount !== undefined && invoiceData?.discount !== null && invoiceData?.discount !== "") {
    payload.discount = Number(invoiceData.discount);
  }
  if (invoiceData?.total !== undefined && invoiceData?.total !== null && invoiceData?.total !== "") {
    payload.total = Number(invoiceData.total);
  }
  if (invoiceData?.currency !== undefined && String(invoiceData.currency).trim()) {
    payload.currency = String(invoiceData.currency).trim().toUpperCase();
  }
  if (invoiceData?.dueDate !== undefined) {
    const dueDate = normalizeInvoiceDueDate(invoiceData.dueDate);
    if (dueDate) payload.dueDate = dueDate;
  }
  if (invoiceData?.status !== undefined && String(invoiceData.status).trim()) {
    payload.status = String(invoiceData.status).trim().toUpperCase();
  }

  try {
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/invoices/${encodeURIComponent(cleanId)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
        cache: "no-store",
      }
    );
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result?.success === false || result?.error) {
      const message = Array.isArray(result?.message)
        ? result.message.join(", ")
        : result?.message || result?.error;
      return {
        success: false,
        message: message || `Invoice update failed (${response.status}).`,
      };
    }

    revalidatePath(`/invoice/${cleanId}`);
    revalidatePath("/dashboard/admin/payments");
    revalidatePath("/dashboard/user/payments");
    revalidatePath("/dashboard/facility-manager/invoices");
    revalidatePath("/dashboard/facility-manager/payments");
    revalidatePath("/dashboard/property-owner/payments");
    revalidatePath("/dashboard/property-manager/payments");

    const record = unwrapInvoiceRecord(result);
    return {
      ...(record && typeof record === "object" ? record : {}),
      success: true,
      data: record,
    };
  } catch (err) {
    return {
      success: false,
      message: err?.message || "Invoice update failed.",
    };
  }
}

export async function deleteInvoice(id) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`${URL}/invoice/delete-invoice/${id}`, {
    method: "DELETE",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    }
  });
  return response.json();
}

export async function issueInvoice(id) {
  const cleanId = String(id || "").trim();
  if (!cleanId) {
    return {
      success: false,
      message: "Invoice ID is required to issue an invoice.",
    };
  }

  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) {
    return { success: false, message: "Please log in to issue an invoice." };
  }

  try {
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/invoices/${encodeURIComponent(cleanId)}/issue`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({}),
        cache: "no-store",
      }
    );
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result?.success === false || result?.error) {
      const message = Array.isArray(result?.message)
        ? result.message.join(", ")
        : result?.message || result?.error;
      return {
        success: false,
        message: message || `Failed to issue invoice (${response.status}).`,
      };
    }

    revalidatePath(`/invoice/${cleanId}`);
    revalidatePath("/dashboard/admin/payments");
    revalidatePath("/dashboard/user/payments");
    revalidatePath("/dashboard/facility-manager/invoices");
    revalidatePath("/dashboard/facility-manager/payments");
    revalidatePath("/dashboard/property-owner/payments");
    revalidatePath("/dashboard/property-manager/payments");

    const record = unwrapInvoiceRecord(result);
    return {
      ...(record && typeof record === "object" ? record : {}),
      success: true,
      data: record,
    };
  } catch (err) {
    return {
      success: false,
      message: err?.message || "Failed to issue invoice.",
    };
  }
}

export async function canceleInvoice(id) {
  const cleanId = String(id || "").trim();
  if (!cleanId) throw new Error("Invoice ID is required to cancel an invoice.");

  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) throw new Error("Please log in to cancel an invoice.");

  const response = await safeFetch(
    `https://services.xpacy.com/api/v1/invoices/${encodeURIComponent(cleanId)}/cancel`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({}),
      cache: "no-store",
    }
  );
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result?.success === false || result?.error) {
    const message = Array.isArray(result?.message)
      ? result.message.join(", ")
      : result?.message || result?.error;
    throw new Error(message || `Failed to cancel invoice (${response.status}).`);
  }

  revalidatePath(`/invoice/${cleanId}`);
  revalidatePath("/dashboard/admin/payments");
  revalidatePath("/dashboard/user/payments");
  revalidatePath("/dashboard/facility-manager/invoices");
  revalidatePath("/dashboard/facility-manager/payments");
  revalidatePath("/dashboard/property-owner/payments");
  revalidatePath("/dashboard/property-manager/payments");

  return result?.data ?? result;
}


export async function updatePropertyOwnerDisplayPicture(formData) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`${URL}/property-owner/upload-display-image`, {
    method: "PUT",
    headers: { "Authorization": `Bearer ${token?.value}` },
    body: formData
  });
  const data = await response.json();
  revalidateTag("property-owner-profile");
  return data;
}

export async function updatePropertyOwnerProfile(formData) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  
  const mappedData = {
    ...formData,
    first_name: formData.firstname,
    last_name: formData.lastname,
    phone: formData.phone_number
  };

  // Remove the old keys if desired, or just send them along (backend typically ignores extras)
  // But to be clean:
  delete mappedData.firstname;
  delete mappedData.lastname;
  delete mappedData.phone_number;

  const response = await safeFetch(`${URL}/property-owner/update-profile`, {
    method: "PUT",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(mappedData)
  });
  const data = await response.json();
  revalidateTag("property-owner-profile");
  return data;
}

export async function createFaq(formData) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`${URL}/faq/create-faq`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(formData)
  });
  return response.json();
}

export async function updateFaq(id, formData) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`${URL}/faq/update-faq/${id}`, {
    method: "PUT",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(formData)
  });
  return response.json();
}

export async function deleteFaq(id) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`${URL}/faq/delete-faq/${id}`, {
    method: "DELETE",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    }
  });
  return response.json();
}

export async function invitePropertyOwner(formData) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const headersList = await headers();
  const host = headersList.get("host") || "app.xpacy.com";
  const protocol = headersList.get("x-forwarded-proto") || "https";
  const origin = `${protocol}://${host}`;
  const name = formData.get("name");
  const email = formData.get("email");

  // Construct the payload
  const payload = {
    name,
    email,
    phone: "0000000000", // Required by endpoint but likely irrelevant for invite
    subject: "Invitation to Join Xpacy as Property Owner",
    message: `${formData.get("message") || "You have been invited to join Xpacy as a property owner. Please sign up to manage your properties."}\n\nAccept your invitation here: ${origin}/auth/accept-invite?email=${encodeURIComponent(email)}&name=${encodeURIComponent(name)}`
  };

  const response = await safeFetch(`${URL}/contact/send-mail`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload)
  });
  
  const data = await response.json();
  return data;
}

export async function invitePropertyManager(formData) {
  const cookieStore = await cookies();
  if (normalizeRole(cookieStore.get("userRole")?.value) !== "propertyowner" || cookieStore.get("organizationAdmin")?.value !== "1") {
    return { success: false, message: "Only organization administrators can add managers." };
  }
  const token = cookieStore.get("token");
  const headersList = await headers();
  const host = headersList.get("host") || "app.xpacy.com";
  const protocol = headersList.get("x-forwarded-proto") || "https";
  const origin = `${protocol}://${host}`;
  const name = formData.get("name");
  const email = formData.get("email");
  const organizationId = cookieStore.get("organizationId")?.value;

  // Construct the payload
  const payload = {
    name,
    email,
    phone: "0000000000", // Required by endpoint but likely irrelevant for invite
    subject: "Invitation to Join Xpacy as Property Manager",
    message: `${formData.get("message") || "You have been invited to join Xpacy as a property manager. Please sign up to start managing properties."}${organizationId ? `\n\nOrganization ID: ${organizationId}` : ""}\n\nAccept your invitation here: ${origin}/auth/accept-invite?email=${encodeURIComponent(email)}&name=${encodeURIComponent(name)}`
  };

  const response = await safeFetch(`${URL}/contact/send-mail`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload)
  });

  const data = await response.json();
  return { ...data, success: response.ok && data?.success !== false && !data?.error };
}

export async function inviteStaffMember(formData) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const headersList = await headers();
  const host = headersList.get("host") || "app.xpacy.com";
  const protocol = headersList.get("x-forwarded-proto") || "https";
  const origin = `${protocol}://${host}`;
  const name = formData.get("name");
  const email = formData.get("email");

  // Construct the payload
  const payload = {
    name,
    email,
    phone: "0000000000", // Required by endpoint but likely irrelevant for invite
    subject: "Invitation to Join Xpacy as Staff",
    message: `${formData.get("message") || "You have been invited to join Xpacy as staff. Please sign up to get started."}\n\nAccept your invitation here: ${origin}/auth/accept-invite?email=${encodeURIComponent(email)}&name=${encodeURIComponent(name)}`
  };

  const response = await safeFetch(`${URL}/contact/send-mail`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload)
  });

  const data = await response.json();
  return data;
}

export async function createProperty(propertyData, token) {
  return addProperty(propertyData, token);
}

export async function createPropertyNew(propertyData, token) {
  return addProperty(propertyData, token);
}


// Blog Actions
export async function createBlog(input) {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get("token")?.value;

        const isFormData = typeof input?.get === "function";
        const getVal = (key) => isFormData ? input.get(key) : input?.[key];

        const payload = {
            title: getVal("title") || "",
            slug: getVal("slug") || "",
            excerpt: getVal("excerpt") || "",
            content: getVal("content") || "",
            coverImage: getVal("coverImage") || "",
            status: getVal("status") || "DRAFT",
        };

        if (process.env.NODE_ENV !== "production") {
            console.log("createBlog payload:", payload);
        }

        const response = await safeFetch(
            "https://services.xpacy.com/api/v1/admin/blogs",
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(payload),
            }
        );
        console.log(response)

        let data;
        try {
            data = await response.json();
        } catch (e) {
            const text = await response.text();
            return { error: `Server returned non-JSON response: ${text}` };
        }

        if (!response.ok) {
            return {
                error: data?.message || data?.error || data?.details || "Failed to create blog post",
            };
        }

        revalidateTag("blogs");
        revalidatePath("/dashboard/admin/blogs");
        revalidatePath("/blog");
        return { success: true, ...data };
    } catch (error) {
        return {
            error:
                error.message ||
                "An unexpected error occurred during creation",
        };
    }
}

export async function updateBlog(id, formData) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("token");

    const response = await safeFetch(`https://services.xpacy.com/api/v1/admin/blogs/${id}`, {
      method: "PATCH",
      headers: {
        "Authorization": `Bearer ${token?.value}`,
      },
      body: JSON.stringify({formData}),
    });

    let data;
    try {
        data = await response.json();
    } catch (e) {
        const text = await response.text();
        return { error: `Server returned non-JSON response: ${text}` };
    }

    if (!response.ok) {
        return { error: data.message || data.error || data.details || "Failed to update blog post" };
    }

    revalidateTag("blogs");
    return data;
  } catch (error) {
    return { error: error.message || "An unexpected error occurred during update" };
  }
}

export async function deleteBlog(id) {
  try {
    if (!id) return { error: "Blog ID is required." };
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/admin/blogs/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          Accept: "application/json",
        },
        cache: "no-store",
      }
    );

    const text = await response.text();
    let data = {};
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        if (!response.ok) {
          return { error: `Failed to delete blog post (${response.status}).` };
        }
      }
    }

    if (!response.ok) {
      const errMsg = Array.isArray(data?.message)
        ? data.message.join(", ")
        : data?.message || data?.error || data?.details;
      return { error: errMsg || "Failed to delete blog post" };
    }

    revalidateTag("blogs");
    revalidatePath("/dashboard/admin/blogs");
    revalidatePath("/blogs");
    return { success: true, ...data };
  } catch (error) {
    return { error: error.message || "An unexpected error occurred during deletion" };
  }
}

//////////////////////////////////////////////////////

export async function refreshToken() {
  try {
    const cookieStore = await cookies();
    const refToken = cookieStore.get("refreshToken");

    if (!refToken?.value) return { success: false, message: "No refresh token found" };

    const response = await safeFetch(`https://services.xpacy.com/api/v1/auth/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        refreshToken: refToken.value
      })
    });

    const data = await response.json();

    if (!response.ok) {
      return { success: false, message: data.message || "Token refresh failed" };
    }

    const newAccessToken =
      data?.accessToken ||
      data?.token ||
      data?.data?.accessToken ||
      data?.data?.token;
    const newRefreshToken =
      data?.refreshToken ||
      data?.data?.refreshToken;

    // Persist the new tokens into cookies
    if (newAccessToken) {
      cookieStore.set("token", newAccessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/",
        maxAge: 60 * 60 * 24, // 1 day
      });
    }

    if (newRefreshToken) {
      cookieStore.set("refreshToken", newRefreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/",
        maxAge: 60 * 60 * 24 * 7, // 7 days
      });
    }

    let expiresInMs = null;
    let exp = null;
    if (newAccessToken) {
      try {
        const parts = newAccessToken.split(".");
        if (parts.length === 3) {
          const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
          const jsonStr = Buffer.from(base64, "base64").toString("utf-8");
          const decoded = JSON.parse(jsonStr);
          if (decoded && typeof decoded.exp === "number") {
            exp = decoded.exp * 1000;
            expiresInMs = Math.max(0, exp - Date.now());
          }
        }
      } catch (_) {}
    }

    return { 
      success: true, 
      accessToken: newAccessToken,
      expiresInMs,
      expiresAt: exp,
      message: "Session refreshed successfully"
    };
  } catch (error) {
    console.warn("Error refreshing token:", error);
    return { success: false, message: error.message };
  }
}

export async function checkTokenStatus() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("token");
    const refToken = cookieStore.get("refreshToken");

    // If neither token exists, user is not logged in
    if (!token?.value && !refToken?.value) {
      return { isAuthenticated: false, isExpired: false, hasRefreshToken: false, expiresInMs: null, expiresAt: null };
    }

    // If refresh token exists but access token is missing, access token has expired
    if (!token?.value && refToken?.value) {
      return { isAuthenticated: true, isExpired: true, hasRefreshToken: true, expiresInMs: 0, expiresAt: 0 };
    }

    const decoded = decodeJwtPayload(token.value);
    const exp =
      decoded && typeof decoded.exp === "number" && Number.isFinite(decoded.exp)
        ? decoded.exp * 1000
        : null;

    const now = Date.now();
    const isExpired = isTokenExpired(token.value, now);
    const expiresInMs = exp ? Math.max(0, exp - now) : null;

    return {
      isAuthenticated: true,
      isExpired,
      hasRefreshToken: !!refToken?.value,
      expiresInMs,
      expiresAt: exp,
    };
  } catch (error) {
    console.warn("Error checking token status:", error);
    return { isAuthenticated: false, isExpired: false, hasRefreshToken: false, expiresInMs: null, expiresAt: null };
  }
}

export async function getUserProfileAction() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("token");
    if (!token?.value) return null;

    const response = await safeFetch(`https://services.xpacy.com/api/v1/auth/profile`, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${token?.value}`,
        "Content-type": "application/json",
      },
    });

    if (!response.ok) return null;
    const data = await response.json();
    return data;
  } catch (error) {
    console.warn("Error fetching user profile:", error);
    return null;
  }
}



/////////////////////////////////////*DOCUMENTS*/////////////////////////////////////////////////

const ALLOWED_DOCUMENT_TYPES = new Set([
  "PROPERTY_DOCUMENT",
  "LEASE_AGREEMENT",
  "INSPECTION_REPORT",
  "MAINTENANCE_DOCUMENT",
  "COMPLIANCE_DOCUMENT",
  "RECEIPT",
  "IDENTITY_DOCUMENT",
  "OTHER",
]);

export async function createDocument(data) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;

    if (!tokenVal) {
      return {
        success: false,
        message: "Please log in to create a document.",
        status: 401,
      };
    }

    const name = String(data?.name || "").trim();
    if (!name) {
      return {
        success: false,
        message: "Document name is required.",
        status: 400,
      };
    }

    const url = String(data?.url || "").trim();
    if (!url) {
      return {
        success: false,
        message: "Document URL is required.",
        status: 400,
      };
    }

    const rawType =
      data?.type !== undefined && data?.type !== null
        ? String(data.type).trim().toUpperCase()
        : "";
    if (rawType && !ALLOWED_DOCUMENT_TYPES.has(rawType)) {
      return {
        success: false,
        message:
          "Document type must be one of: PROPERTY_DOCUMENT, LEASE_AGREEMENT, INSPECTION_REPORT, MAINTENANCE_DOCUMENT, COMPLIANCE_DOCUMENT, RECEIPT, IDENTITY_DOCUMENT, OTHER.",
        status: 400,
      };
    }

    const propertyId = String(data?.propertyId || "").trim();
    const cookieOrgId =
      cookieStore.get("organizationId")?.value ||
      cookieStore.get("organization_id")?.value ||
      "";
    const resolvedOrgId = String(
      data?.organizationId || cookieOrgId || ""
    ).trim();

    let fileSize;
    if (
      data?.fileSize !== undefined &&
      data?.fileSize !== null &&
      data?.fileSize !== ""
    ) {
      const parsedSize = Number(data.fileSize);
      if (!Number.isFinite(parsedSize) || parsedSize < 0) {
        return {
          success: false,
          message: "File size must be a non-negative number.",
          status: 400,
        };
      }
      fileSize = parsedSize;
    }

    const mimeType = String(data?.mimeType || "").trim();

    const payload = {
      name,
      url,
      ...(rawType ? { type: rawType } : {}),
      ...(propertyId ? { propertyId } : {}),
      ...(resolvedOrgId ? { organizationId: resolvedOrgId } : {}),
      ...(fileSize !== undefined ? { fileSize } : {}),
      ...(mimeType ? { mimeType } : {}),
    };

    const response = await safeFetch(
      "https://services.xpacy.com/api/v1/documents",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      console.error("createDocument failed:", {
        status: response.status,
        payload,
        resData,
      });
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to create document (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    revalidatePath("/dashboard/property-owner/documents");
    revalidatePath("/dashboard/property-manager/documents");
    revalidatePath("/dashboard/facility-manager/documents");
    if (payload.propertyId) {
      revalidatePath(
        `/dashboard/property-owner/properties/${payload.propertyId}/documents`
      );
      revalidatePath(
        `/dashboard/property-manager/properties/${payload.propertyId}/documents`
      );
      revalidatePath(
        `/dashboard/facility-manager/properties/${payload.propertyId}/documents`
      );
    }

    return {
      success: true,
      data: resData?.data ?? resData?.document ?? resData,
      message: resData?.message || "Document added successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to create document.",
    };
  }
}

export async function deleteDocument(id, propertyId = null) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;

    if (!tokenVal) {
      return {
        success: false,
        message: "Please log in to delete this document.",
        status: 401,
      };
    }

    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/documents/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({}),
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      console.error("deleteDocument failed:", {
        status: response.status,
        resData,
      });
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to delete document (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    revalidatePath("/dashboard/property-owner/documents");
    revalidatePath("/dashboard/property-manager/documents");
    if (propertyId) {
      revalidatePath(
        `/dashboard/property-owner/properties/${propertyId}/documents`
      );
      revalidatePath(
        `/dashboard/property-manager/properties/${propertyId}/documents`
      );
    }

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Document deleted successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to delete document.",
    };
  }
}

export async function getUploadedMediaAction(options = {}) {
  try {
    const propertyId = String(options?.propertyId || "").trim();
    const unitId = String(options?.unitId || "").trim();
    if (propertyId) {
      const media = await getAllMedia(propertyId, unitId);
      return { success: true, media, properties: [] };
    }
    const { media, properties } = await getOrganizationMedia();
    return { success: true, media, properties };
  } catch (error) {
    return {
      success: false,
      media: [],
      properties: [],
      message: error?.message || "Failed to load media library.",
    };
  }
}

export async function getPropertyUnitsAction(propertyId) {
  try {
    const cleanId = String(propertyId || "").trim();
    if (!cleanId) return { success: true, units: [] };
    const units = await getAllUnits(cleanId);
    return { success: true, units: Array.isArray(units) ? units : [] };
  } catch (error) {
    return {
      success: false,
      units: [],
      message: error?.message || "Failed to load property units.",
    };
  }
}

function unwrapArray(value, key) {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.data)) return value.data;
  if (key && Array.isArray(value?.data?.[key])) return value.data[key];
  if (key && Array.isArray(value?.[key])) return value[key];
  if (Array.isArray(value?.items)) return value.items;
  return [];
}

export async function getPropertyUnitsAndBuildingsAction(propertyId) {
  try {
    const cleanId = String(propertyId || "").trim();
    if (!cleanId) return { success: true, units: [], buildings: [] };
    const [unitsRes, buildingsRes] = await Promise.allSettled([
      getAllUnits(cleanId),
      getAllBuildings(cleanId),
    ]);
    return {
      success: true,
      units:
        unitsRes.status === "fulfilled"
          ? unwrapArray(unitsRes.value, "units")
          : [],
      buildings:
        buildingsRes.status === "fulfilled"
          ? unwrapArray(buildingsRes.value, "buildings")
          : [],
    };
  } catch (error) {
    return {
      success: false,
      units: [],
      buildings: [],
      message: error?.message || "Failed to load property units and buildings.",
    };
  }
}

const MEDIA_KIND_ENUM = new Set(["IMAGE", "VIDEO", "FLOOR_PLAN", "DOCUMENT"]);

function normalizeMediaKind(value, fallback = "IMAGE") {
  const cleaned = String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
  const aliased = cleaned === "VIDE" ? "VIDEO" : cleaned;
  return MEDIA_KIND_ENUM.has(aliased) ? aliased : fallback;
}

export async function uploadMediaFile(formData) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;
    if (!tokenVal) {
      return { success: false, message: "Please log in to upload files.", status: 401 };
    }

    const rawFiles = [
      ...(typeof formData?.getAll === "function" ? formData.getAll("files") : []),
      ...(typeof formData?.getAll === "function" ? formData.getAll("file") : []),
    ];
    const files = rawFiles.filter(
      (f) => f && typeof f === "object" && typeof f.arrayBuffer === "function" && f.size >= 0
    );

    if (files.length === 0) {
      return { success: false, message: "Select at least one file to upload.", status: 400 };
    }

    const rawKind = normalizeMediaKind(formData.get("kind"), "");
    const orgId =
      String(formData.get("organizationId") || "").trim() ||
      cookieStore.get("organizationId")?.value ||
      "";

    const inferKind = (file) => {
      if (rawKind === "FLOOR_PLAN" || rawKind === "DOCUMENT") return rawKind;
      if (files.length === 1 && rawKind) return rawKind;
      const fileMime = String(file?.type || "").toLowerCase();
      if (fileMime.startsWith("video/")) return "VIDEO";
      if (
        fileMime === "application/pdf" ||
        fileMime.includes("word") ||
        fileMime === "text/plain"
      ) {
        return "DOCUMENT";
      }
      return rawKind || "IMAGE";
    };

    const uploadSingle = async (file) => {
      const resolvedKind = inferKind(file);
      const endpoint = `https://services.xpacy.com/api/v1/media?kind=${encodeURIComponent(resolvedKind)}`;

      const uploadBody = new FormData();
      // Append scalar fields BEFORE file so Multer fileFilter sees req.body.kind
      uploadBody.append("kind", resolvedKind);
      if (orgId) uploadBody.append("organizationId", orgId);
      uploadBody.append("file", file);

      const response = await safeFetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          Accept: "application/json",
        },
        body: uploadBody,
      });

      const resData = await response.json().catch(() => ({}));
      if (response.ok) {
        const record = resData?.data?.media || resData?.data || resData?.media || resData || {};
        const mediaId = String(record?.id || record?._id || record?.mediaId || "").trim();
        const rawUrl = record?.url || record?.secureUrl || record?.fileUrl || "";
        const resolvedUrl = resolveMediaUrl(rawUrl);
        return {
          success: true,
          item: {
            mediaId,
            rawUrl,
            url: resolvedUrl,
            fileName: record?.fileName || record?.originalName || file.name || "",
            fileSize: record?.fileSize ?? record?.size ?? file.size ?? 0,
            mimeType: record?.mimeType || file.type || "",
            kind: record?.kind || resolvedKind,
            uploadedById: record?.uploadedById || "",
            createdAt: record?.createdAt || "",
            updatedAt: record?.updatedAt || "",
            data: {
              ...record,
              rawUrl,
              url: resolvedUrl || rawUrl,
            },
          },
          message: resData?.message || "File uploaded successfully!",
        };
      }

      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message || resData?.error || `Upload failed (${response.status}).`;
      return {
        success: false,
        fileName: file.name || "file",
        message: errorMessage,
        status: response.status,
      };
    };

    const items = [];
    const failed = [];
    let successMessage = "";

    for (const file of files) {
      const res = await uploadSingle(file);
      if (res.success && res.item) {
        items.push(res.item);
        if (!successMessage) successMessage = res.message;
      } else {
        failed.push({
          fileName: res.fileName || file.name || "file",
          message: res.message || "Failed to upload file.",
          status: res.status || 400,
        });
      }
    }

    if (items.length === 0) {
      return {
        success: false,
        items: [],
        failed,
        message: failed[0]?.message || "Failed to upload file.",
        status: failed[0]?.status || 400,
      };
    }

    revalidatePath("/dashboard/facility-manager/media");
    revalidatePath("/dashboard/property-owner/media");
    revalidatePath("/dashboard/property-manager/media");

    const first = items[0];
    return {
      success: true,
      items,
      failed,
      mediaId: first.mediaId,
      rawUrl: first.rawUrl,
      url: first.url,
      fileName: first.fileName,
      fileSize: first.fileSize,
      mimeType: first.mimeType,
      kind: first.kind,
      uploadedById: first.uploadedById,
      createdAt: first.createdAt,
      updatedAt: first.updatedAt,
      data: files.length > 1 ? items.map((i) => i.data) : first.data,
      message:
        failed.length > 0
          ? `Uploaded ${items.length} file${items.length === 1 ? "" : "s"}; ${failed.length} failed.`
          : items.length > 1
            ? `${items.length} files uploaded successfully!`
            : successMessage || "File uploaded successfully!",
    };
  } catch (error) {
    return {
      success: false,
      items: [],
      failed: [],
      message: error?.message || "Failed to upload media file.",
    };
  }
}

export async function createMedia(data) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;

    if (!tokenVal) {
      return {
        success: false,
        items: [],
        failed: [],
        message: "Please log in to add media.",
        status: 401,
      };
    }

    const parseSortOrder = (val, fallback = 0) =>
      val !== undefined && val !== null && val !== "" && Number.isFinite(Number(val))
        ? Number(val)
        : fallback;

    let rawItems = [];
    let isBatch = false;

    if (Array.isArray(data)) {
      isBatch = true;
      rawItems = data;
    } else if (Array.isArray(data?.items)) {
      isBatch = true;
      const basePropId = String(data?.propertyId || "").trim();
      const baseUnitId = String(data?.unitId || "").trim();
      const baseSortOrder = parseSortOrder(data?.sortOrder, 0);
      rawItems = data.items.map((item, idx) =>
        typeof item === "string"
          ? {
              propertyId: basePropId,
              unitId: baseUnitId,
              mediaId: item,
              sortOrder: baseSortOrder + idx,
            }
          : {
              propertyId: String(item?.propertyId || basePropId).trim(),
              unitId: String(item?.unitId ?? baseUnitId).trim(),
              mediaId: String(item?.mediaId || item?.id || "").trim(),
              caption: item?.caption ?? data?.caption ?? "",
              sortOrder: parseSortOrder(item?.sortOrder, baseSortOrder + idx),
            }
      );
    } else if (Array.isArray(data?.mediaIds)) {
      isBatch = true;
      const basePropId = String(data?.propertyId || "").trim();
      const baseUnitId = String(data?.unitId || "").trim();
      const baseSortOrder = parseSortOrder(data?.sortOrder, 0);
      rawItems = data.mediaIds.map((mId, idx) => ({
        propertyId: basePropId,
        unitId: baseUnitId,
        mediaId: String(mId || "").trim(),
        caption: data?.caption || "",
        sortOrder: baseSortOrder + idx,
      }));
    } else {
      rawItems = [data || {}];
    }

    const payloads = rawItems.map((entry, idx) => ({
      propertyId: String(entry?.propertyId || "").trim(),
      unitId: String(entry?.unitId || "").trim(),
      mediaId: String(entry?.mediaId || "").trim(),
      caption: String(entry?.caption || "").trim(),
      sortOrder: parseSortOrder(entry?.sortOrder, idx),
    }));

    if (payloads.length === 0) {
      return {
        success: false,
        items: [],
        failed: [],
        message: "Select at least one media item to attach.",
        status: 400,
      };
    }

    const missingProp = payloads.find((p) => !p.propertyId);
    if (missingProp) {
      return {
        success: false,
        items: [],
        failed: [],
        message: "Property ID is required.",
        status: 400,
      };
    }

    const validPayloads = payloads.filter((p) => Boolean(p.mediaId));
    if (validPayloads.length === 0) {
      return {
        success: false,
        items: [],
        failed: [],
        message: "Media ID is required. Select an uploaded media asset or upload a file first.",
        status: 400,
      };
    }

    const created = [];
    const failed = [];
    let lastSuccessMessage = "";
    const touchedPropertyIds = new Set();
    const touchedUnitPairs = [];

    for (const item of validPayloads) {
      const payload = {
        propertyId: item.propertyId,
        ...(item.unitId ? { unitId: item.unitId } : {}),
        mediaId: item.mediaId,
        ...(item.caption ? { caption: item.caption } : {}),
        sortOrder: item.sortOrder,
      };

      const response = await safeFetch(
        "https://services.xpacy.com/api/v1/property-media",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${tokenVal}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(payload),
        }
      );

      let resData = null;
      try {
        resData = await response.json();
      } catch {
        resData = { message: response.statusText };
      }

      if (response.ok) {
        created.push(resData?.data ?? resData?.media ?? resData);
        if (!lastSuccessMessage && resData?.message) {
          lastSuccessMessage = resData.message;
        }
        touchedPropertyIds.add(item.propertyId);
        if (item.unitId) {
          touchedUnitPairs.push({ propertyId: item.propertyId, unitId: item.unitId });
        }
      } else {
        console.error("createMedia failed:", {
          status: response.status,
          payload,
          resData,
        });
        const errorMessage = Array.isArray(resData?.message)
          ? resData.message.join(", ")
          : resData?.message ||
            resData?.error ||
            `Failed to add media (${response.status}).`;
        failed.push({
          mediaId: item.mediaId,
          message: errorMessage,
          status: response.status,
        });
      }
    }

    if (created.length === 0) {
      return {
        success: false,
        items: [],
        failed,
        message: failed[0]?.message || "Failed to add media.",
        status: failed[0]?.status || 400,
      };
    }

    for (const propId of touchedPropertyIds) {
      revalidatePath(`/dashboard/property-owner/properties/${propId}`);
      revalidatePath(`/dashboard/property-owner/properties/${propId}/media`);
      revalidatePath(`/dashboard/property-manager/properties/${propId}`);
      revalidatePath(`/dashboard/property-manager/properties/${propId}/media`);
      revalidatePath(`/dashboard/facility-manager/properties/${propId}`);
      revalidatePath(`/dashboard/facility-manager/properties/${propId}/media`);
    }
    for (const { propertyId: propId, unitId } of touchedUnitPairs) {
      revalidatePath(`/dashboard/property-owner/properties/${propId}/units/${unitId}`);
      revalidatePath(`/dashboard/property-manager/properties/${propId}/units/${unitId}`);
      revalidatePath(`/dashboard/facility-manager/properties/${propId}/units/${unitId}`);
    }
    revalidatePath("/dashboard/facility-manager/media");
    revalidatePath("/dashboard/property-owner/media");
    revalidatePath("/dashboard/property-manager/media");

    return {
      success: true,
      data: isBatch ? created : created[0],
      items: created,
      failed,
      message:
        failed.length > 0
          ? `Attached ${created.length} media item${created.length === 1 ? "" : "s"}; ${failed.length} failed.`
          : created.length > 1
            ? `${created.length} media items attached successfully!`
            : lastSuccessMessage || "Media added successfully!",
    };
  } catch (error) {
    return {
      success: false,
      items: [],
      failed: [],
      message: error?.message || "Failed to add media.",
    };
  }
}

export async function updateMedia(id, data, propertyId = null) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;

    if (!tokenVal) {
      return {
        success: false,
        message: "Please log in to update this media item.",
        status: 401,
      };
    }

    const resolvedPropertyId = String(
      data?.propertyId || propertyId || ""
    ).trim();
    const unitId = String(data?.unitId || "").trim();
    const mediaId = String(data?.mediaId || "").trim();
    const caption =
      data?.caption !== undefined ? String(data.caption).trim() : undefined;
    const hasSortOrder =
      data?.sortOrder !== undefined &&
      data?.sortOrder !== null &&
      data?.sortOrder !== "" &&
      Number.isFinite(Number(data.sortOrder));

    const payload = {
      ...(resolvedPropertyId ? { propertyId: resolvedPropertyId } : {}),
      ...(unitId ? { unitId } : {}),
      ...(mediaId ? { mediaId } : {}),
      ...(caption !== undefined ? { caption } : {}),
      ...(hasSortOrder ? { sortOrder: Number(data.sortOrder) } : {}),
    };

    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/property-media/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      console.error("updateMedia failed:", {
        status: response.status,
        payload,
        resData,
      });
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to update media (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    if (resolvedPropertyId) {
      revalidatePath(
        `/dashboard/property-owner/properties/${resolvedPropertyId}/media`
      );
      revalidatePath(
        `/dashboard/property-owner/properties/${resolvedPropertyId}/media/${id}`
      );
      revalidatePath(
        `/dashboard/property-manager/properties/${resolvedPropertyId}/media`
      );
      revalidatePath(
        `/dashboard/property-manager/properties/${resolvedPropertyId}/media/${id}`
      );
      revalidatePath(
        `/dashboard/facility-manager/properties/${resolvedPropertyId}/media`
      );
      revalidatePath(
        `/dashboard/facility-manager/properties/${resolvedPropertyId}/media/${id}`
      );
    }
    revalidatePath("/dashboard/facility-manager/media");
    revalidatePath("/dashboard/property-owner/media");
    revalidatePath("/dashboard/property-manager/media");

    return {
      success: true,
      data: resData?.data ?? resData?.media ?? resData,
      message: resData?.message || "Media updated successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to update media.",
    };
  }
}

export async function deleteMedia(id, propertyId = null) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;

    if (!tokenVal) {
      return {
        success: false,
        message: "Please log in to delete this media item.",
        status: 401,
      };
    }

    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/property-media/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({}),
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to delete media (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    if (propertyId) {
      revalidatePath(
        `/dashboard/property-owner/properties/${propertyId}/media`
      );
      revalidatePath(
        `/dashboard/property-manager/properties/${propertyId}/media`
      );
      revalidatePath(
        `/dashboard/facility-manager/properties/${propertyId}/media`
      );
    }
    revalidatePath("/dashboard/facility-manager/media");
    revalidatePath("/dashboard/property-owner/media");
    revalidatePath("/dashboard/property-manager/media");

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Media deleted successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to delete media.",
    };
  }
}

export async function deleteUploadedMedia(id) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;

    if (!tokenVal) {
      return {
        success: false,
        message: "Please log in to delete this media item.",
        status: 401,
      };
    }

    const cleanId = String(id || "").trim();
    if (!cleanId) {
      return {
        success: false,
        message: "Media ID is required to delete.",
        status: 400,
      };
    }

    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/media/${encodeURIComponent(cleanId)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          Accept: "application/json",
        },
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to delete media (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    revalidatePath("/dashboard/facility-manager/media");
    revalidatePath("/dashboard/property-owner/media");
    revalidatePath("/dashboard/property-manager/media");

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Media deleted successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to delete media.",
    };
  }
}

/////////////////////////////////////*PROPERTIES*/////////////////////////////////////////////////


export async function addProperty(propertyData) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;

    const cookieOrgId =
      cookieStore.get("organizationId")?.value ||
      cookieStore.get("organization_id")?.value ||
      "";
    const resolvedOrgId = String(propertyData?.organizationId || cookieOrgId || "").trim();

    if (!resolvedOrgId) {
      return {
        success: false,
        message: "Organization ID is required. Please select an organization.",
        error: "Organization ID is required.",
        status: 400,
      };
    }

    // CreatePropertyDto expects owners: [string] (array of owner IDs)
    const ownersPayload = Array.isArray(propertyData?.owners)
      ? propertyData.owners
          .map((o) => {
            if (typeof o === "string") return o.trim();
            if (o && typeof o === "object") {
              return String(o.id || o._id || o.ownerId || o.userId || "").trim();
            }
            return "";
          })
          .filter(Boolean)
      : typeof propertyData?.owners === "string" && propertyData.owners.trim()
      ? [propertyData.owners.trim()]
      : [];

    const description = String(propertyData?.description || "").trim();
    const postalCode = String(propertyData?.postalCode || "").trim();
    const hasLat =
      propertyData?.latitude !== undefined &&
      propertyData?.latitude !== null &&
      propertyData?.latitude !== "" &&
      Number.isFinite(Number(propertyData.latitude));
    const hasLng =
      propertyData?.longitude !== undefined &&
      propertyData?.longitude !== null &&
      propertyData?.longitude !== "" &&
      Number.isFinite(Number(propertyData.longitude));

    if (hasLat) {
      const lat = Number(propertyData.latitude);
      if (lat < -90 || lat > 90) {
        return {
          success: false,
          message: "Latitude must be between -90 and 90.",
          error: "Latitude must be between -90 and 90.",
          status: 400,
        };
      }
    }
    if (hasLng) {
      const lng = Number(propertyData.longitude);
      if (lng < -180 || lng > 180) {
        return {
          success: false,
          message: "Longitude must be between -180 and 180.",
          error: "Longitude must be between -180 and 180.",
          status: 400,
        };
      }
    }
    const yearBuilt = Number(propertyData?.yearBuilt);
    const totalFloors = Number(propertyData?.totalFloors);
    const totalUnits = Number(propertyData?.totalUnits);

    const payload = {
      name: String(propertyData?.name || "").trim(),
      propertyType: propertyData?.propertyType || "RESIDENTIAL",
      address: String(propertyData?.address || "").trim(),
      city: String(propertyData?.city || "").trim(),
      state: String(propertyData?.state || "").trim(),
      country: String(propertyData?.country || "Nigeria").trim(),
      organizationId: resolvedOrgId,
      ...(description ? { description } : {}),
      ...(postalCode ? { postalCode } : {}),
      ...(hasLat ? { latitude: Number(propertyData.latitude) } : {}),
      ...(hasLng ? { longitude: Number(propertyData.longitude) } : {}),
      ...(Number.isFinite(yearBuilt) && yearBuilt > 0 ? { yearBuilt } : {}),
      ...(Number.isFinite(totalFloors) && totalFloors > 0 ? { totalFloors } : {}),
      ...(Number.isFinite(totalUnits) && totalUnits > 0 ? { totalUnits } : {}),
    };
    console.log("addProperty payload:", payload);

    const response = await safeFetch(`https://services.xpacy.com/api/v1/properties`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenVal}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    let resData;
    try {
      resData = await response.json();
    } catch (_) {
      resData = { message: response.statusText };
    }
    console.log("addProperty response:", resData);
    

    if (!response.ok) {
      const detailedErrors = Array.isArray(resData?.errors)
        ? resData.errors
            .map((e) =>
              typeof e === "string"
                ? e
                : [e?.field || e?.property, e?.message].filter(Boolean).join(": ")
            )
            .filter(Boolean)
            .join(", ")
        : "";
      const errorMessage =
        detailedErrors ||
        (Array.isArray(resData?.message)
          ? resData.message.join(", ")
          : resData?.message || resData?.error || `Failed to create property (${response.status})`);
      return {
        success: false,
        message: errorMessage,
        error: errorMessage,
        status: response.status,
      };
    }

    const createdProperty = resData?.data || resData;
    const createdPropertyId = String(
      createdProperty?.id || createdProperty?._id || ""
    ).trim();

    // Assign selected owners via POST /api/v1/properties/:id/owners
    let failedOwnerAssignments = 0;
    if (createdPropertyId && ownersPayload.length > 0) {
      const basePct = Math.floor(100 / ownersPayload.length);
      const remainder = 100 - basePct * ownersPayload.length;

      for (let i = 0; i < ownersPayload.length; i++) {
        const ownerProfileId = ownersPayload[i];
        const ownershipPercentage = basePct + (i === 0 ? remainder : 0);
        try {
          const assignRes = await safeFetch(
            `https://services.xpacy.com/api/v1/properties/${encodeURIComponent(createdPropertyId)}/owners`,
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${tokenVal}`,
                "Content-Type": "application/json",
                Accept: "application/json",
              },
              body: JSON.stringify({
                ownerProfileId,
                ownershipPercentage,
              }),
            }
          );
          if (!assignRes.ok) {
            failedOwnerAssignments += 1;
            const errText = await assignRes.text().catch(() => "");
            console.warn("addProperty owner assignment failed:", {
              propertyId: createdPropertyId,
              ownerProfileId,
              status: assignRes.status,
              body: errText,
            });
          }
        } catch (assignErr) {
          failedOwnerAssignments += 1;
          console.warn("addProperty owner assignment error:", assignErr);
        }
      }
    }

    revalidatePath("/dashboard/property-owner/properties");
    revalidatePath("/dashboard/property-manager/properties");
    revalidatePath("/dashboard/facility-manager/properties");

    return {
      success: true,
      data: createdProperty,
      message:
        failedOwnerAssignments > 0
          ? `Property created, but ${failedOwnerAssignments} owner assignment(s) could not be completed. You can assign owners from the property page.`
          : resData?.message || "Property created successfully!",
    };
  } catch (error) {
    console.warn("addProperty error:", error);
    return {
      success: false,
      message: error?.message || "Failed to create property. Please try again.",
    };
  }
}

export async function addOwner(payload, propertyId = null) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;

    if (!tokenVal) {
      return {
        success: false,
        message: "Please log in to create an owner profile.",
        status: 401,
      };
    }

    const cookieOrgId =
      cookieStore.get("organizationId")?.value ||
      cookieStore.get("organization_id")?.value ||
      "";
    const resolvedOrgId = String(
      payload?.organizationId || cookieOrgId || ""
    ).trim();

    if (!resolvedOrgId) {
      return {
        success: false,
        message: "Organization ID is required to create an owner profile.",
        status: 400,
      };
    }

    const body = {
      organizationId: resolvedOrgId,
      firstName: String(payload?.firstName || "").trim(),
      lastName: String(payload?.lastName || "").trim(),
      email: String(payload?.email || "").trim(),
      ...(payload?.phone?.trim() ? { phone: payload.phone.trim() } : {}),
      ...(payload?.address?.trim() ? { address: payload.address.trim() } : {}),
      ...(payload?.companyName?.trim()
        ? { companyName: payload.companyName.trim() }
        : {}),
      ...(payload?.notes?.trim() ? { notes: payload.notes.trim() } : {}),
    };

    const response = await safeFetch("https://services.xpacy.com/api/v1/owners", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenVal}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
    });

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      console.error("addOwner failed:", {
        status: response.status,
        body,
        resData,
      });
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to create owner profile (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    revalidatePath("/dashboard/admin/users");
    if (propertyId) {
      revalidatePath(`/dashboard/property-owner/properties/${propertyId}`);
      revalidatePath(`/dashboard/property-manager/properties/${propertyId}`);
    }

    return {
      success: true,
      data: resData?.data ?? resData?.owner ?? resData,
      message: resData?.message || "Owner profile created successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to create owner profile.",
    };
  }
}

/////////////////////////////////////*EXPENSES*/////////////////////////////////////////////////

export async function createExpense(data, organizationId = null) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;

    if (!tokenVal) {
      return {
        success: false,
        message: "Please log in to create an expense.",
        status: 401,
      };
    }

    const cookieOrgId =
      cookieStore.get("organizationId")?.value ||
      cookieStore.get("organization_id")?.value ||
      "";
    const resolvedOrgId = String(
      organizationId || data?.organizationId || cookieOrgId || ""
    ).trim();

    const ALLOWED_EXPENSE_CATEGORIES = [
      "REPAIRS",
      "ELECTRICITY",
      "WATER",
      "SECURITY",
      "CLEANING",
      "STAFF",
      "MAINTENANCE",
      "UTILITIES",
      "PROPERTY_TAX",
      "INSURANCE",
      "OTHER",
    ];

    const propertyId = String(data?.propertyId || "").trim();
    if (!propertyId) {
      return {
        success: false,
        message: "Please select a property for this expense.",
        status: 400,
      };
    }

    const normalizedCategory = String(data?.category || "OTHER")
      .trim()
      .toUpperCase();
    const category = ALLOWED_EXPENSE_CATEGORIES.includes(normalizedCategory)
      ? normalizedCategory
      : "OTHER";

    const payload = {
      propertyId,
      ...(data?.buildingId?.trim()
        ? { buildingId: data.buildingId.trim() }
        : {}),
      ...(data?.unitId?.trim() ? { unitId: data.unitId.trim() } : {}),
      category,
      ...(data?.vendor?.trim() ? { vendor: data.vendor.trim() } : {}),
      amount: Number(data?.amount ?? 0),
      currency: String(data?.currency || "NGN").trim().toUpperCase(),
      date: data?.date || new Date().toISOString(),
      ...(data?.description?.trim()
        ? { description: data.description.trim() }
        : {}),
      ...(data?.receipt?.trim() ? { receipt: data.receipt.trim() } : {}),
    };

    const query = resolvedOrgId
      ? `?organizationId=${encodeURIComponent(resolvedOrgId)}`
      : "";

    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/expenses${query}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      console.error("createExpense failed:", {
        status: response.status,
        payload,
        resData,
      });
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to create expense (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    revalidatePath("/dashboard/property-owner/expenses");
    revalidatePath("/dashboard/property-manager/expenses");

    return {
      success: true,
      data: resData?.data ?? resData?.expense ?? resData,
      message: resData?.message || "Expense recorded successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to create expense.",
    };
  }
}

export async function updateExpense(id, data, organizationId = null) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;

    if (!tokenVal) {
      return {
        success: false,
        message: "Please log in to update this expense.",
        status: 401,
      };
    }

    const payload = {
      ...(data?.category ? { category: String(data.category).trim() } : {}),
      ...(data?.vendor?.trim() ? { vendor: data.vendor.trim() } : {}),
      ...(data?.amount !== undefined && data?.amount !== "" && data?.amount !== null
        ? { amount: Number(data.amount) }
        : {}),
      ...(data?.date ? { date: data.date } : {}),
      ...(data?.description?.trim()
        ? { description: data.description.trim() }
        : {}),
      ...(data?.receipt?.trim() ? { receipt: data.receipt.trim() } : {}),
    };

    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/expenses/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      console.error("updateExpense failed:", {
        status: response.status,
        payload,
        resData,
      });
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to update expense (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    revalidatePath("/dashboard/property-owner/expenses");
    revalidatePath(`/dashboard/property-owner/expenses/${id}`);
    revalidatePath("/dashboard/property-manager/expenses");
    revalidatePath(`/dashboard/property-manager/expenses/${id}`);

    return {
      success: true,
      data: resData?.data ?? resData?.expense ?? resData,
      message: resData?.message || "Expense updated successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to update expense.",
    };
  }
}



/////////////////////////////////////*LEASES*/////////////////////////////////////////////////

export async function createLease(data, organizationId = null, propertyId = null) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;

    if (!tokenVal) {
      return {
        success: false,
        message: "Please log in to create a lease.",
        status: 401,
      };
    }

    const cookieOrgId =
      cookieStore.get("organizationId")?.value ||
      cookieStore.get("organization_id")?.value ||
      "";
    const resolvedOrgId = String(
      organizationId || data?.organizationId || cookieOrgId || ""
    ).trim();

    const tenantProfileId = String(data?.tenantProfileId || "").trim();
    const unitId = String(data?.unitId || "").trim();

    if (!tenantProfileId || !unitId) {
      return {
        success: false,
        message: !unitId
          ? "Please select a unit for this lease."
          : "Please select a tenant for this lease.",
        status: 400,
      };
    }

    const ALLOWED_BILLING_CYCLES = ["MONTHLY", "QUARTERLY", "YEARLY", "CUSTOM"];
    const normalizedCycle = String(data?.billingCycle || "MONTHLY").toUpperCase();
    const billingCycle = ALLOWED_BILLING_CYCLES.includes(normalizedCycle)
      ? normalizedCycle
      : "MONTHLY";

    const payload = {
      tenantProfileId,
      unitId,
      startDate: data.startDate,
      endDate: data.endDate,
      rentAmount: Number(data.rentAmount),
      billingCycle,
      securityDeposit:
        data.securityDeposit !== "" && data.securityDeposit != null
          ? Number(data.securityDeposit)
          : 0,
      ...(data.renewalDate ? { renewalDate: data.renewalDate } : {}),
      ...(data.terms?.trim() ? { terms: data.terms.trim() } : {}),
    };

    const query = resolvedOrgId
      ? `?organizationId=${encodeURIComponent(resolvedOrgId)}`
      : "";

    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/properties/${propertyId}/leases`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }
    if (!response.ok) {
      console.error("createLease failed:", {
        status: response.status,
        payload,
        resData,
      });
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to create lease (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    if (propertyId) {
      revalidatePath(`/dashboard/property-owner/properties/${propertyId}`);
      revalidatePath(`/dashboard/property-owner/properties/${propertyId}/leases`);
      revalidatePath(`/dashboard/facility-manager/properties/${propertyId}`);
      revalidatePath(`/dashboard/facility-manager/properties/${propertyId}/leases`);
      revalidatePath(`/dashboard/property-manager/properties/${propertyId}`);
      revalidatePath(`/dashboard/property-manager/properties/${propertyId}/leases`);
    }
    revalidatePath("/dashboard/property-manager/leases");

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Lease created successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to create lease.",
    };
  }
}

export async function updateLease(data, id, organizationId = null, propertyId = null) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;

    if (!tokenVal) {
      return {
        success: false,
        message: "Please log in to update this lease.",
        status: 401,
      };
    }

    const payload = {
      ...(data.startDate ? { startDate: data.startDate } : {}),
      ...(data.endDate ? { endDate: data.endDate } : {}),
      ...(data.rentAmount !== "" && data.rentAmount != null
        ? { rentAmount: Number(data.rentAmount) }
        : {}),
      ...(data.billingCycle ? { billingCycle: data.billingCycle } : {}),
      ...(data.securityDeposit !== "" && data.securityDeposit != null
        ? { securityDeposit: Number(data.securityDeposit) }
        : {}),
      ...(data.renewalDate ? { renewalDate: data.renewalDate } : {}),
      ...(data.terms?.trim() ? { terms: data.terms.trim() } : {}),
      ...(data.status ? { status: data.status } : {}),
    };

    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/leases/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      console.error("updateLease failed:", {
        status: response.status,
        payload,
        resData,
      });
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to update lease (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    if (propertyId) {
      revalidatePath(`/dashboard/property-owner/properties/${propertyId}`);
      revalidatePath(`/dashboard/property-owner/properties/${propertyId}/leases`);
      revalidatePath(
        `/dashboard/property-owner/properties/${propertyId}/leases/${id}`
      );
    }
    revalidatePath("/dashboard/property-manager/leases");

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Lease updated successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to update lease.",
    };
  }
}

export async function activateLease(id, organizationId = null, propertyId = null) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;
    const cookieOrgId =
      cookieStore.get("organizationId")?.value ||
      cookieStore.get("organization_id")?.value ||
      "";
    const resolvedOrgId = String(organizationId || cookieOrgId || "").trim();
    const query = resolvedOrgId
      ? `?organizationId=${encodeURIComponent(resolvedOrgId)}`
      : "";

    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/leases/${encodeURIComponent(id)}/activate${query}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({}),
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      return {
        success: false,
        message: Array.isArray(resData?.message)
          ? resData.message.join(", ")
          : resData?.message || `Failed to activate lease (${response.status}).`,
        status: response.status,
      };
    }

    if (propertyId) {
      revalidatePath(`/dashboard/property-owner/properties/${propertyId}/leases`);
      revalidatePath(
        `/dashboard/property-owner/properties/${propertyId}/leases/${id}`
      );
    }

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Lease activated successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to activate lease.",
    };
  }
}

export async function terminateLease(id, organizationId = null, propertyId = null) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;

    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/leases/${encodeURIComponent(id)}/terminate`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({}),
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      return {
        success: false,
        message: Array.isArray(resData?.message)
          ? resData.message.join(", ")
          : resData?.message || `Failed to terminate lease (${response.status}).`,
        status: response.status,
      };
    }

    if (propertyId) {
      revalidatePath(`/dashboard/property-owner/properties/${propertyId}/leases`);
      revalidatePath(
        `/dashboard/property-owner/properties/${propertyId}/leases/${id}`
      );
    }

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Lease terminated successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to terminate lease.",
    };
  }
}

/////////////////////////////////////*TENANTS*/////////////////////////////////////////////////


export async function createTenant(data){
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`https://services.xpacy.com/api/v1/tenants`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(data)
  });
  let json = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }
  if (response.ok) {
    revalidatePath("/dashboard/property-owner/tenants");
    revalidatePath("/dashboard/property-manager/tenants");
  }
  return json ?? { success: response.ok, message: response.ok ? "Tenant created." : "Failed to create tenant." };
} 

function pruneEmptyFields(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return obj;
  const cleaned = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined || value === null || value === "") continue;
    if (typeof value === "object" && !Array.isArray(value)) {
      const nested = pruneEmptyFields(value);
      if (nested && Object.keys(nested).length > 0) {
        cleaned[key] = nested;
      }
    } else {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

export async function updateTenant(id, data){
  const cookieStore = await cookies();
  const token = cookieStore.get("token");

  const identification = pruneEmptyFields(data.identification);
  const emergencyContact = pruneEmptyFields(data.emergencyContact);
  const employmentInformation = pruneEmptyFields(data.employmentInformation);

  const payload = pruneEmptyFields({
    firstName: data.firstName,
    lastName: data.lastName,
    email: data.email,
    phone: data.phone || data.phoneNumber,
    dateOfBirth: data.dateOfBirth,
    identification:
      identification && Object.keys(identification).length > 0
        ? identification
        : undefined,
    emergencyContact:
      emergencyContact && Object.keys(emergencyContact).length > 0
        ? emergencyContact
        : undefined,
    occupation: data.occupation,
    employmentInformation:
      employmentInformation && Object.keys(employmentInformation).length > 0
        ? employmentInformation
        : undefined,
  });

  try {
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/tenants/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: {
          "Authorization": `Bearer ${token?.value}`,
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify(payload)
      }
    );

    let json = null;
    try {
      json = await response.json();
    } catch {
      json = null;
    }

    if (!response.ok) {
      console.error("updateTenant failed:", {
        status: response.status,
        payload,
        json,
      });
      const errorMessage = Array.isArray(json?.message)
        ? json.message.join(", ")
        : json?.message ||
          json?.errors?.[0]?.message ||
          `Failed to update tenant (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        data: json,
      };
    }

    revalidatePath("/dashboard/property-owner/tenants");
    revalidatePath(`/dashboard/property-owner/tenants/${id}`);
    revalidatePath("/dashboard/property-manager/tenants");
    revalidatePath(`/dashboard/property-manager/tenants/${id}`);

    if (json && typeof json === "object" && "success" in json) {
      return json;
    }
    return { success: true, data: json?.data ?? json };
  } catch (err) {
    return {
      success: false,
      message: err?.message || "Network error while updating tenant.",
    };
  }
} 

export async function linkTenant(id, data = null){
  const cookieStore = await cookies();
  const token = cookieStore.get("token");

  const hasBody =
    data &&
    typeof data === "object" &&
    Object.values(data).some((v) => v !== undefined && v !== null && v !== "");

  try {
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/tenants/${encodeURIComponent(id)}/link-user`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token?.value}`,
          "Content-Type": "application/json",
        },
        ...(hasBody ? { body: JSON.stringify(data) } : {}),
      }
    );

    let json = null;
    try {
      json = await response.json();
    } catch {
      json = null;
    }

    if (!response.ok) {
      return {
        success: false,
        message:
          json?.message ||
          json?.errors?.[0]?.message ||
          `Failed to link tenant to user (${response.status}).`,
        data: json,
      };
    }

    revalidatePath("/dashboard/property-owner/tenants");
    revalidatePath(`/dashboard/property-owner/tenants/${id}`);
    revalidatePath("/dashboard/property-manager/tenants");
    revalidatePath(`/dashboard/property-manager/tenants/${id}`);

    if (json && typeof json === "object" && "success" in json) {
      return json;
    }
    return {
      success: true,
      message: json?.message || "Tenant linked to user account successfully.",
      data: json?.data ?? json,
    };
  } catch (err) {
    return {
      success: false,
      message: err?.message || "Network error while linking tenant to user.",
    };
  }
}

/////////////////////////////////////*MAINTENANCE*/////////////////////////////////////////////////

const MAINTENANCE_PRIORITIES = new Set(["LOW", "MEDIUM", "HIGH", "URGENT"]);

export async function createMaintenanceRequest(data, propertyId) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;

    if (!tokenVal) {
      return {
        success: false,
        message: "Please log in to create a maintenance request.",
        status: 401,
      };
    }

    if (!propertyId) {
      return {
        success: false,
        message: "Property ID is required to create a maintenance request.",
        status: 400,
      };
    }

    const title = String(data?.title || "").trim();
    if (!title) {
      return {
        success: false,
        message: "Title is required to create a maintenance request.",
        status: 400,
      };
    }

    const unitId = String(data?.unitId || "").trim();
    if (!unitId) {
      return {
        success: false,
        message: "Unit ID is required to create a maintenance request.",
        status: 400,
      };
    }

    const rawPriority =
      data?.priority !== undefined && data?.priority !== null
        ? String(data.priority).trim().toUpperCase()
        : "";
    if (rawPriority && !MAINTENANCE_PRIORITIES.has(rawPriority)) {
      return {
        success: false,
        message: "Priority must be one of: LOW, MEDIUM, HIGH, URGENT.",
        status: 400,
      };
    }

    const description =
      typeof data?.description === "string" ? data.description.trim() : "";
    const buildingId =
      typeof data?.buildingId === "string" ? data.buildingId.trim() : "";
    const category =
      typeof data?.category === "string" ? data.category.trim() : "";
    const scheduledAt =
      typeof data?.scheduledAt === "string" ? data.scheduledAt.trim() : "";

    const estimatedCost =
      data?.estimatedCost !== undefined &&
      data?.estimatedCost !== null &&
      data?.estimatedCost !== "" &&
      Number.isFinite(Number(data.estimatedCost))
        ? Number(data.estimatedCost)
        : undefined;

    const payload = {
      title,
      unitId,
      ...(description ? { description } : {}),
      ...(buildingId ? { buildingId } : {}),
      ...(rawPriority ? { priority: rawPriority } : {}),
      ...(category ? { category } : {}),
      ...(estimatedCost !== undefined ? { estimatedCost } : {}),
      ...(scheduledAt ? { scheduledAt } : {}),
    };

    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/properties/${encodeURIComponent(propertyId)}/maintenance`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      console.error("createMaintenanceRequest failed:", {
        status: response.status,
        payload,
        resData,
      });
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to create maintenance request (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    revalidatePath(`/dashboard/property-owner/properties/${propertyId}`);
    revalidatePath(`/dashboard/property-manager/properties/${propertyId}`);
    revalidatePath(`/dashboard/facility-manager/properties/${propertyId}`);
    revalidatePath(`/dashboard/facility-manager/properties/${propertyId}/maintenance`);
    revalidatePath("/dashboard/facility-manager/maintenance");
    revalidatePath("/dashboard/property-manager/maintenance");
    revalidatePath("/dashboard/admin/maintenance");
    revalidatePath("/dashboard/facility-manager/overview");
    revalidatePath("/dashboard/property-manager/overview");
    revalidatePath("/dashboard/property-owner/overview");
    revalidatePath("/dashboard/facility-manager/services");
    revalidatePath("/dashboard/property-manager/services");
    revalidatePath("/dashboard/property-owner/services");
    revalidatePath("/dashboard/admin/services");

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Maintenance request created successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to create maintenance request.",
    };
  }
}

export async function updateMaintenanceRequest(data, id, propertyId = null) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;

    if (!tokenVal) {
      return {
        success: false,
        message: "Please log in to update this maintenance request.",
        status: 401,
      };
    }

    const numOrUndef = (v) =>
      v !== undefined && v !== null && v !== "" && Number.isFinite(Number(v))
        ? Number(v)
        : undefined;

    const estimatedCost = numOrUndef(data?.estimatedCost);
    const actualCost = numOrUndef(data?.actualCost);

    const ALLOWED_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"];
    const ALLOWED_STATUSES = [
      "OPEN",
      "ASSIGNED",
      "IN_PROGRESS",
      "ON_HOLD",
      "RESOLVED",
      "CLOSED",
      "CANCELLED",
    ];

    const normalizedPriority = data?.priority
      ? String(data.priority).toUpperCase()
      : undefined;
    const normalizedStatus = data?.status
      ? String(data.status).toUpperCase()
      : undefined;

    const payload = {
      ...(data?.title?.trim() ? { title: data.title.trim() } : {}),
      ...(data?.description?.trim()
        ? { description: data.description.trim() }
        : {}),
      ...(normalizedPriority && ALLOWED_PRIORITIES.includes(normalizedPriority)
        ? { priority: normalizedPriority }
        : {}),
      ...(normalizedStatus && ALLOWED_STATUSES.includes(normalizedStatus)
        ? { status: normalizedStatus }
        : {}),
      ...(data?.assignedTo?.trim()
        ? { assignedTo: data.assignedTo.trim() }
        : {}),
      ...(estimatedCost !== undefined ? { estimatedCost } : {}),
      ...(actualCost !== undefined ? { actualCost } : {}),
      ...(data?.scheduledAt ? { scheduledAt: data.scheduledAt } : {}),
      ...(data?.completedAt ? { completedAt: data.completedAt } : {}),
    };

    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/maintenance/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      console.error("updateMaintenanceRequest failed:", {
        status: response.status,
        payload,
        resData,
      });
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to update maintenance request (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    if (propertyId) {
      revalidatePath(`/dashboard/property-owner/properties/${propertyId}`);
      revalidatePath(
        `/dashboard/property-owner/properties/${propertyId}/maintenance/${id}`
      );
      revalidatePath(`/dashboard/property-manager/properties/${propertyId}`);
      revalidatePath(
        `/dashboard/property-manager/properties/${propertyId}/maintenance/${id}`
      );
    }
    revalidatePath(`/dashboard/admin/maintenance/${id}`);

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Maintenance request updated successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to update maintenance request.",
    };
  }
}

export async function assignStaffToMaintenance(id, data, propertyId = null) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;

    if (!tokenVal) {
      return {
        success: false,
        message: "Please log in to assign staff.",
        status: 401,
      };
    }

    const assignedTo = String(
      data?.assignedTo || data?.staffId || data?.userId || ""
    ).trim();

    if (!assignedTo) {
      return {
        success: false,
        message: "Please select a staff member to assign.",
        status: 400,
      };
    }

    const payload = { assignedTo };

    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/maintenance/${encodeURIComponent(id)}/assign`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      console.error("assignStaffToMaintenance failed:", {
        status: response.status,
        payload,
        resData,
      });
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to assign staff (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    if (propertyId) {
      revalidatePath(`/dashboard/property-owner/properties/${propertyId}`);
      revalidatePath(
        `/dashboard/property-owner/properties/${propertyId}/maintenance/${id}`
      );
      revalidatePath(`/dashboard/property-manager/properties/${propertyId}`);
      revalidatePath(
        `/dashboard/property-manager/properties/${propertyId}/maintenance/${id}`
      );
    }
    revalidatePath(`/dashboard/admin/maintenance/${id}`);

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Staff assigned successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to assign staff.",
    };
  }
}

export async function commentOnMaintenanceRequest(id, data, propertyId = null) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;

    if (!tokenVal) {
      return {
        success: false,
        message: "Please log in to add a comment.",
        status: 401,
      };
    }

    const content = String(
      data?.content || data?.comment || data?.message || ""
    ).trim();

    if (!content) {
      return {
        success: false,
        message: "Comment cannot be empty.",
        status: 400,
      };
    }

    const payload = { content };

    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/maintenance/${encodeURIComponent(id)}/comments`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      console.error("commentOnMaintenanceRequest failed:", {
        status: response.status,
        payload,
        resData,
      });
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to add comment (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    if (propertyId) {
      revalidatePath(
        `/dashboard/property-owner/properties/${propertyId}/maintenance/${id}`
      );
      revalidatePath(
        `/dashboard/property-manager/properties/${propertyId}/maintenance/${id}`
      );
    }
    revalidatePath(`/dashboard/admin/maintenance/${id}`);

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Comment added!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to add comment.",
    };
  }
}

/////////////////////////////////////*UNITS*/////////////////////////////////////////////////


export async function createUnit(data, propertyId) {
  try {
    if (!propertyId) {
      return {
        success: false,
        message: "Property ID is required to create a unit.",
      };
    }

    const numOrUndef = (v) =>
      v !== undefined && v !== null && v !== "" && Number.isFinite(Number(v))
        ? Number(v)
        : undefined;

    const floor = numOrUndef(data?.floor);
    const bedrooms = numOrUndef(data?.bedrooms);
    const bathrooms = numOrUndef(data?.bathrooms);
    const squareMeters = numOrUndef(data?.squareMeters);
    const monthlyRent = numOrUndef(data?.monthlyRent);
    const salePrice = numOrUndef(data?.salePrice);
    const shortletPrice = numOrUndef(data?.shortletPrice);
    const securityDeposit = numOrUndef(data?.securityDeposit);
    const buildingId = String(data?.buildingId || "").trim();
    const description = String(data?.description || "").trim();
    const videoUrl = String(data?.videoUrl || "").trim();

    const payload = {
      unitNumber: String(data?.unitNumber || "").trim(),
      unitType: data?.unitType || "APARTMENT",
      furnished: Boolean(data?.furnished),
      ...(buildingId ? { buildingId } : {}),
      ...(floor !== undefined ? { floor } : {}),
      ...(bedrooms !== undefined ? { bedrooms } : {}),
      ...(bathrooms !== undefined ? { bathrooms } : {}),
      ...(squareMeters !== undefined ? { squareMeters } : {}),
      ...(monthlyRent !== undefined ? { monthlyRent } : {}),
      ...(salePrice !== undefined ? { salePrice } : {}),
      ...(shortletPrice !== undefined ? { shortletPrice } : {}),
      ...(securityDeposit !== undefined ? { securityDeposit } : {}),
      ...(description ? { description } : {}),
      ...(videoUrl ? { videoUrl } : {}),
    };

    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/properties/${encodeURIComponent(propertyId)}/units`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      const detailedErrors = Array.isArray(resData?.errors)
        ? resData.errors
            .map((e) =>
              typeof e === "string"
                ? e
                : [e?.field || e?.property, e?.message].filter(Boolean).join(": ")
            )
            .filter(Boolean)
            .join(", ")
        : "";
      const errorMessage =
        detailedErrors ||
        (Array.isArray(resData?.message)
          ? resData.message.join(", ")
          : resData?.message ||
            resData?.error ||
            `Failed to create unit (${response.status}).`);
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    for (const base of [
      "/dashboard/property-owner",
      "/dashboard/facility-manager",
      "/dashboard/property-manager",
    ]) {
      revalidatePath(`${base}/properties/${propertyId}`);
      revalidatePath(`${base}/properties/${propertyId}/units`);
      if (buildingId) {
        revalidatePath(
          `${base}/properties/${propertyId}/buildings/${buildingId}`
        );
      }
    }

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Unit created successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to create unit.",
    };
  }
}

export async function updateUnit(id, data, propertyId = null) {
  try {
    const numOrUndef = (v) =>
      v !== undefined && v !== null && v !== "" && Number.isFinite(Number(v))
        ? Number(v)
        : undefined;

    const floor = numOrUndef(data?.floor);
    const bedrooms = numOrUndef(data?.bedrooms);
    const bathrooms = numOrUndef(data?.bathrooms);
    const squareMeters = numOrUndef(data?.squareMeters);
    const monthlyRent = numOrUndef(data?.monthlyRent);
    const salePrice = numOrUndef(data?.salePrice);
    const shortletPrice = numOrUndef(data?.shortletPrice);
    const securityDeposit = numOrUndef(data?.securityDeposit);
    const buildingId = String(data?.buildingId || "").trim();

    const payload = {
      ...(buildingId ? { buildingId } : {}),
      ...(floor !== undefined ? { floor } : {}),
      ...(data?.unitType ? { unitType: data.unitType } : {}),
      ...(bedrooms !== undefined ? { bedrooms } : {}),
      ...(bathrooms !== undefined ? { bathrooms } : {}),
      ...(squareMeters !== undefined ? { squareMeters } : {}),
      ...(data?.furnished !== undefined ? { furnished: Boolean(data.furnished) } : {}),
      ...(data?.status ? { status: data.status } : {}),
      ...(monthlyRent !== undefined ? { monthlyRent } : {}),
      ...(salePrice !== undefined ? { salePrice } : {}),
      ...(shortletPrice !== undefined ? { shortletPrice } : {}),
      ...(securityDeposit !== undefined ? { securityDeposit } : {}),
      ...(data?.description?.trim()
        ? { description: String(data.description).trim() }
        : {}),
      ...(data?.videoUrl === null
        ? { videoUrl: null }
        : typeof data?.videoUrl === "string" && data.videoUrl.trim()
          ? { videoUrl: data.videoUrl.trim() }
          : {}),
    };

    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/units/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }
    if (!response.ok) {
      console.error("updateUnit failed:", {
        status: response.status,
        payload,
        resData,
      });
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to update unit (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    if (propertyId) {
      for (const base of [
        "/dashboard/property-owner",
        "/dashboard/facility-manager",
        "/dashboard/property-manager",
      ]) {
        revalidatePath(`${base}/properties/${propertyId}`);
        revalidatePath(`${base}/properties/${propertyId}/units`);
        revalidatePath(`${base}/properties/${propertyId}/units/${id}`);
      }
    }

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Unit updated successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to update unit.",
    };
  }
}

export async function deleteUnit(id, propertyId = null) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/units/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({})
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to delete unit (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    if (propertyId) {
      for (const base of [
        "/dashboard/property-owner",
        "/dashboard/facility-manager",
        "/dashboard/property-manager",
      ]) {
        revalidatePath(`${base}/properties/${propertyId}`);
        revalidatePath(`${base}/properties/${propertyId}/units`);
      }
    }

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Unit deleted successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to delete unit.",
    };
  }
} 

/////////////////////////////////////*BUILDING*/////////////////////////////////////////////////

export async function createBuilding(data, propertyId) {
  try {
    if (!propertyId) {
      return {
        success: false,
        message: "Property ID is required to create a building.",
      };
    }

    const totalFloors = Number(data?.totalFloors);
    const payload = {
      name: String(data?.name || "").trim(),
      ...(data?.description ? { description: String(data.description).trim() } : {}),
      ...(Number.isFinite(totalFloors) && totalFloors > 0 ? { totalFloors } : {}),
    };

    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/properties/${encodeURIComponent(propertyId)}/buildings`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to create building (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    revalidatePath(`/dashboard/property-owner/properties/${propertyId}`);
    revalidatePath(`/dashboard/property-owner/properties/${propertyId}/buildings`);
    revalidatePath(`/dashboard/property-manager/properties/${propertyId}`);
    revalidatePath(`/dashboard/admin/properties/${propertyId}`);

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Building created successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to create building.",
    };
  }
} 

export async function updateBuilding(id, data, propertyId = null) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;
    const totalFloors = Number(data?.totalFloors);
    const payload = {
      ...(data?.name ? { name: String(data.name).trim() } : {}),
      ...(data?.description !== undefined
        ? { description: String(data.description).trim() }
        : {}),
      ...(Number.isFinite(totalFloors) && totalFloors >= 0 ? { totalFloors } : {}),
    };

    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/buildings/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to update building (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    if (propertyId) {
      revalidatePath(`/dashboard/property-owner/properties/${propertyId}`);
      revalidatePath(`/dashboard/property-owner/properties/${propertyId}/buildings`);
      revalidatePath(`/dashboard/property-owner/properties/${propertyId}/buildings/${id}`);
    }

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Building updated successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to update building.",
    };
  }
}

export async function deleteBuilding(id, propertyId = null) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/buildings/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({})
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to delete building (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    if (propertyId) {
      revalidatePath(`/dashboard/property-owner/properties/${propertyId}`);
      revalidatePath(`/dashboard/property-owner/properties/${propertyId}/buildings`);
    }

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Building deleted successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to delete building.",
    };
  }
} 

/////////////////////////////////////*PROPERTYOWNERS*/////////////////////////////////////////////////

export async function createPropertyOwner(data){
  
  const payload = {
  "firstName": data.firstName,
  "lastName": data.lastName,
  "email": data.email,
  "phone": data.phone,
  "companyName": data.companyName,
  "address": data.address,
  "notes": data.notes
}
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`${SERVICES_URL}/owners`,
  {
  method: "POST",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });
  return response.json(); 
} 

export async function updatePropertyOwner(id,data){

  const payload = {
  "firstName": data.firstName,
  "lastName": data.lastName,
  "email": data.email,
  "phone": data.phone,
  "companyName": data.companyName,
  "address": data.address,
  "notes": data.notes
}
  
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`https://services.xpacy.com/api/v1/owners/${id}`,
  {
  method: "PATCH",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });
  return response.json(); 
} 

export async function deletePropertyOwner(id){
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`https://services.xpacy.com/api/v1/owners/${id}`,
  {
  method: "DELETE",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    }
  });
  return response.json(); 
} 

export async function linkOwnerToUser(id){


  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`https://services.xpacy.com/api/v1/owners/${id}/link-user
`,
  {
  method: "POST",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    },
  });
  return response.json(); 
} 



export async function unlinkOwnerToUser(id, data){

  const payload = {
  "user": {
    "userId": "string"
  },
  "owner": {
    "ownerId": "string"
  }
}
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`https://services.xpacy.com/api/v1/owners/${id}/unlink-to-user`,
  {
  method: "POST",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });
  return response.json(); 
} 

/////////////////////////////////////*USER MANAGEMENTS*/////////////////////////////////////////////////

export async function updateUser(id,data){

  const payload = {
  "firstName": data.firstName,
  "lastName": data.lastName,
  "email": data.email,
  "phone": data.phone,
  "companyName": data.companyName,
  "address": data.address,
  "notes": data.notes
}

  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`https://services.xpacy.com/api/v1/users/${id}`,
  {
  method: "PATCH",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });
  return response.json(); 
} 

/////////////////////////////////////*ORGANIZATION MANAGEMENTS*/////////////////////////////////////////////////


export async function createOrganization(data){

  const payload = {
  "name": data.name,
  "slug": data.slug,
  "email": data.email,
  "phone": data.phone,
  "address": data.address,
  "city": data.city,
  "state": data.state,
  "country": data.country,
  "timezone": data.timezone,
  "currency": data.currency
}

  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`https://services.xpacy.com/api/v1/organizations
`,
  {
  method: "POST",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });
  console.log(response)
  return response.json(); 
}

export async function updateOrganization(id, data){
  const payload = {
  "name": data.name,
  "phone": data.phone,
  "address": data.address,
  "city": data.city,
  "state": data.state,
  "country": data.country,
  "timezone": data.timezone,
  "currency": data.currency,
  "logo": data.logo,
  "settings": data.settings
}

  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`https://services.xpacy.com/api/v1/organizations/${id}`,
  {
  method: "PATCH",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });
  return response.json(); 
}

export async function deleteOrganization(id, dto = {}) {
  const cleanId = String(id || "").trim();
  if (!cleanId) {
    return {
      success: false,
      message: "Organization ID is required.",
      status: 400,
    };
  }

  const confirm = String(dto?.confirm || "").trim();
  if (!confirm) {
    return {
      success: false,
      message: "Organization confirmation slug is required.",
      status: 400,
    };
  }

  const VALID_MODES = ["auto", "soft", "hard"];
  const rawMode = String(dto?.mode || "auto").trim().toLowerCase();
  const mode = VALID_MODES.includes(rawMode) ? rawMode : "auto";

  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;
    if (!tokenVal) {
      return {
        success: false,
        message: "Please log in to delete an organization.",
        status: 401,
      };
    }

    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/organizations/${encodeURIComponent(cleanId)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ confirm, mode }),
        cache: "no-store",
      }
    );

    let resData = null;
    if (response.status !== 204) {
      const text = await response.text().catch(() => "");
      if (text) {
        try {
          resData = JSON.parse(text);
        } catch {
          resData = { message: text };
        }
      }
    }

    if (!response.ok) {
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to delete organization (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    const dataObj = resData?.data && typeof resData.data === "object" ? resData.data : resData;
    const responseMode = String(
      dataObj?.mode || dataObj?.deletedMode || resData?.mode || ""
    )
      .trim()
      .toLowerCase();
    const responseStatus = String(
      dataObj?.status || dataObj?.organization?.status || ""
    )
      .trim()
      .toUpperCase();
    const responseMsg = String(resData?.message || dataObj?.message || "")
      .trim()
      .toLowerCase();

    let isSoftDeleted = true;
    if (mode === "hard") {
      isSoftDeleted = false;
    } else if (mode === "soft") {
      isSoftDeleted = true;
    } else {
      const explicitlyPermanent =
        responseMode === "hard" ||
        dataObj?.permanent === true ||
        resData?.permanent === true ||
        responseMsg.includes("permanently");
      const explicitlySoft =
        dataObj?.archived === true ||
        resData?.archived === true ||
        dataObj?.softDeleted === true ||
        resData?.softDeleted === true ||
        responseMode === "soft" ||
        responseStatus === "ARCHIVED" ||
        responseStatus === "DELETED" ||
        Boolean(dataObj?.deletedAt || dataObj?.archivedAt) ||
        responseMsg.includes("archiv") ||
        responseMsg.includes("soft");
      isSoftDeleted = explicitlyPermanent ? false : explicitlySoft ? true : true;
    }

    if (!isSoftDeleted) {
      const activeOrgId = String(cookieStore.get("organizationId")?.value || "").trim();
      const activeOrgIdAlt = String(cookieStore.get("organization_id")?.value || "").trim();
      if (activeOrgId === cleanId) {
        cookieStore.delete("organizationId");
      }
      if (activeOrgIdAlt === cleanId) {
        cookieStore.delete("organization_id");
      }
    }

    for (const base of [
      "/dashboard/facility-manager/organizations",
      "/dashboard/property-manager/organizations",
      "/dashboard/property-owner/organizations",
      "/dashboard/admin/organizations",
      "/dashboard/user/organizations",
    ]) {
      revalidatePath(base);
      revalidatePath(`${base}/${cleanId}`);
    }
    revalidatePath("/auth/proceed");

    return {
      success: true,
      softDeleted: isSoftDeleted,
      data: resData?.data ?? resData,
      message:
        resData?.message ||
        (isSoftDeleted
          ? "Organization archived successfully!"
          : "Organization deleted successfully!"),
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to delete organization.",
    };
  }
}

export async function restoreOrganization(id) {
  const cleanId = String(id || "").trim();
  if (!cleanId) {
    return {
      success: false,
      message: "Organization ID is required.",
      status: 400,
    };
  }

  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;
    if (!tokenVal) {
      return {
        success: false,
        message: "Please log in to restore an organization.",
        status: 401,
      };
    }

    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/organizations/${encodeURIComponent(cleanId)}/restore`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({}),
        cache: "no-store",
      }
    );

    let resData = null;
    if (response.status !== 204) {
      const text = await response.text().catch(() => "");
      if (text) {
        try {
          resData = JSON.parse(text);
        } catch {
          resData = { message: text };
        }
      }
    }

    if (!response.ok) {
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to restore organization (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    for (const base of [
      "/dashboard/facility-manager/organizations",
      "/dashboard/property-manager/organizations",
      "/dashboard/property-owner/organizations",
      "/dashboard/admin/organizations",
      "/dashboard/user/organizations",
    ]) {
      revalidatePath(base);
      revalidatePath(`${base}/${cleanId}`);
    }
    revalidatePath("/auth/proceed");

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Organization restored successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to restore organization.",
    };
  }
}

/////////////////////////////////////*PROPERTY MANAGEMENTS*/////////////////////////////////////////////////


export async function createNewProperty(data, token){
  return addProperty(data, token);
}

export async function updateProperty(id, data) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;

    const hasLat =
      data?.latitude !== undefined &&
      data?.latitude !== null &&
      data?.latitude !== "" &&
      Number.isFinite(Number(data.latitude));
    const hasLng =
      data?.longitude !== undefined &&
      data?.longitude !== null &&
      data?.longitude !== "" &&
      Number.isFinite(Number(data.longitude));

    if (hasLat) {
      const lat = Number(data.latitude);
      if (lat < -90 || lat > 90) {
        return {
          success: false,
          message: "Latitude must be between -90 and 90.",
          error: "Latitude must be between -90 and 90.",
          status: 400,
        };
      }
    }
    if (hasLng) {
      const lng = Number(data.longitude);
      if (lng < -180 || lng > 180) {
        return {
          success: false,
          message: "Longitude must be between -180 and 180.",
          error: "Longitude must be between -180 and 180.",
          status: 400,
        };
      }
    }

    const description = String(data?.description || "").trim();
    const postalCode = String(data?.postalCode || "").trim();
    const yearBuilt = Number(data?.yearBuilt);
    const totalFloors = Number(data?.totalFloors);
    const totalUnits = Number(data?.totalUnits);

    const payload = {
      ...(data?.name ? { name: String(data.name).trim() } : {}),
      ...(description ? { description } : {}),
      ...(data?.propertyType ? { propertyType: data.propertyType } : {}),
      ...(data?.address ? { address: String(data.address).trim() } : {}),
      ...(data?.city ? { city: String(data.city).trim() } : {}),
      ...(data?.state ? { state: String(data.state).trim() } : {}),
      ...(data?.country ? { country: String(data.country).trim() } : {}),
      ...(postalCode ? { postalCode } : {}),
      ...(hasLat ? { latitude: Number(data.latitude) } : {}),
      ...(hasLng ? { longitude: Number(data.longitude) } : {}),
      ...(data?.status ? { status: data.status } : {}),
      ...(Number.isFinite(yearBuilt) && yearBuilt > 0 ? { yearBuilt } : {}),
      ...(Number.isFinite(totalFloors) && totalFloors > 0 ? { totalFloors } : {}),
      ...(Number.isFinite(totalUnits) && totalUnits > 0 ? { totalUnits } : {}),
    };

    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/properties/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    let resData;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      const detailedErrors = Array.isArray(resData?.errors)
        ? resData.errors
            .map((e) =>
              typeof e === "string"
                ? e
                : [e?.field || e?.property, e?.message].filter(Boolean).join(": ")
            )
            .filter(Boolean)
            .join(", ")
        : "";
      const errorMessage =
        detailedErrors ||
        (Array.isArray(resData?.message)
          ? resData.message.join(", ")
          : resData?.message || resData?.error || `Failed to update property (${response.status})`);
      return {
        success: false,
        message: errorMessage,
        error: errorMessage,
        status: response.status,
      };
    }

    revalidatePath("/dashboard/admin/properties");
    revalidatePath(`/dashboard/admin/properties/${id}`);
    revalidatePath("/dashboard/property-owner/properties");
    revalidatePath(`/dashboard/property-owner/properties/${id}`);
    revalidatePath("/dashboard/property-manager/properties");
    revalidatePath(`/dashboard/property-manager/properties/${id}`);

    return {
      success: true,
      data: resData?.data || resData,
      message: resData?.message || "Property updated successfully!",
    };
  } catch (error) {
    console.warn("updateProperty error:", error);
    return {
      success: false,
      message: error?.message || "Failed to update property. Please try again.",
    };
  }
}

export async function archiveProperty(id) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/properties/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({})
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      return {
        success: false,
        message:
          resData?.message ||
          resData?.error ||
          `Failed to delete property (${response.status}).`,
        status: response.status,
      };
    }

    revalidatePath("/dashboard/admin/properties");
    revalidatePath("/dashboard/property-owner");
    revalidatePath("/dashboard/property-owner/overview");
    revalidatePath("/dashboard/property-owner/properties");
    revalidatePath("/dashboard/property-manager/overview");
    revalidatePath("/dashboard/property-manager/properties");
    revalidatePath("/dashboard/facility-manager/overview");
    revalidatePath("/dashboard/facility-manager/properties");

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Property deleted successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to delete property.",
    };
  }
}

export async function addManagerTOProperty(id, data) {
  try {
    const cleanPropertyId = String(id || "").trim();
    if (!cleanPropertyId) {
      return {
        success: false,
        message: "Property ID is required.",
        status: 400,
      };
    }

    const userId = String(data?.userId || "").trim();
    const role = String(data?.role || "FACILITY_MANAGER").trim().toUpperCase();

    if (!userId) {
      return {
        success: false,
        message: "Please select or enter a user to assign as manager.",
        status: 400,
      };
    }

    const payload = {
      userId,
      role,
    };

    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/properties/${encodeURIComponent(cleanPropertyId)}/managers`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
        cache: "no-store",
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to add manager (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    for (const base of [
      "/dashboard/admin",
      "/dashboard/facility-manager",
      "/dashboard/property-owner",
      "/dashboard/property-manager",
    ]) {
      revalidatePath(`${base}/properties/${cleanPropertyId}`);
    }

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Manager added to property!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to add manager to property.",
    };
  }
}

export async function deleteManagerFromProperty(id, managerId) {
  try {
    const cleanPropertyId = String(id || "").trim();
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/properties/${encodeURIComponent(cleanPropertyId)}/managers/${encodeURIComponent(managerId)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({}),
        cache: "no-store",
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to remove manager (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    for (const base of [
      "/dashboard/admin",
      "/dashboard/facility-manager",
      "/dashboard/property-owner",
      "/dashboard/property-manager",
    ]) {
      revalidatePath(`${base}/properties/${cleanPropertyId}`);
    }

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Manager removed from property!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to remove manager.",
    };
  }
}

export async function assignOwnerToProperty(id, data) {
  try {
    const cleanPropertyId = String(id || "").trim();
    if (!cleanPropertyId) {
      return {
        success: false,
        message: "Property ID is required.",
        status: 400,
      };
    }

    const ownerProfileId = String(data?.ownerProfileId || "").trim();
    if (!ownerProfileId) {
      return {
        success: false,
        message: "Please select or enter an owner profile ID.",
        status: 400,
      };
    }

    const rawPercentage = data?.ownershipPercentage;
    const ownershipPercentage =
      rawPercentage === "" || rawPercentage === null || rawPercentage === undefined
        ? 0
        : Number(rawPercentage);

    if (
      !Number.isFinite(ownershipPercentage) ||
      ownershipPercentage < 0 ||
      ownershipPercentage > 100
    ) {
      return {
        success: false,
        message: "Ownership percentage must be between 0 and 100.",
        status: 400,
      };
    }

    const payload = {
      ownerProfileId,
      ownershipPercentage,
    };

    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/properties/${encodeURIComponent(cleanPropertyId)}/owners`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
        cache: "no-store",
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to assign owner (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    for (const base of [
      "/dashboard/admin",
      "/dashboard/facility-manager",
      "/dashboard/property-owner",
      "/dashboard/property-manager",
    ]) {
      revalidatePath(`${base}/properties/${cleanPropertyId}`);
    }

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Owner assigned to property!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to assign owner to property.",
    };
  }
}



const NOTIFICATION_CHANNELS = ["EMAIL", "SMS", "PUSH", "IN_APP"];
const NOTIFICATION_PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT"];

function revalidateNotificationPaths() {
  for (const path of [
    "/dashboard/admin",
    "/dashboard/admin/notifications",
    "/dashboard/facility-manager/overview",
    "/dashboard/facility-manager/notifications",
    "/dashboard/property-manager/overview",
    "/dashboard/property-manager/notifications",
    "/dashboard/property-owner",
    "/dashboard/property-owner/overview",
    "/dashboard/property-owner/notifications",
    "/dashboard/user",
    "/dashboard/user/notifications",
  ]) {
    revalidatePath(path);
  }
  for (const layoutPath of [
    "/dashboard/admin",
    "/dashboard/facility-manager",
    "/dashboard/property-manager",
    "/dashboard/property-owner",
    "/dashboard/user",
  ]) {
    revalidatePath(layoutPath, "layout");
  }
}

export async function createNotification(data) {
  try {
    const channel = String(data?.channel || "IN_APP").trim().toUpperCase();
    const title = String(data?.title || "").trim();
    const message = String(data?.message || "").trim();
    const priority = String(data?.priority || "NORMAL").trim().toUpperCase();

    if (!NOTIFICATION_CHANNELS.includes(channel)) {
      return {
        success: false,
        message: "Channel must be one of EMAIL, SMS, PUSH, or IN_APP.",
        status: 400,
      };
    }
    if (!title) {
      return {
        success: false,
        message: "Notification title is required.",
        status: 400,
      };
    }
    if (!message) {
      return {
        success: false,
        message: "Notification message is required.",
        status: 400,
      };
    }
    if (!NOTIFICATION_PRIORITIES.includes(priority)) {
      return {
        success: false,
        message: "Priority must be one of LOW, NORMAL, HIGH, or URGENT.",
        status: 400,
      };
    }

    const rawUserIds = Array.isArray(data?.userIds)
      ? data.userIds
      : data?.user_id
        ? [data.user_id]
        : [];
    const userIds = Array.from(
      new Set(rawUserIds.map((id) => String(id || "").trim()).filter(Boolean))
    );

    const hasBroadcast = typeof data?.broadcast === "boolean";
    const broadcast = hasBroadcast ? data.broadcast : undefined;

    if (!broadcast && userIds.length === 0) {
      return {
        success: false,
        message: "Select at least one user or enable broadcast.",
        status: 400,
      };
    }

    let scheduledAt;
    if (data?.scheduledAt) {
      const parsed = new Date(data.scheduledAt);
      if (Number.isNaN(parsed.getTime())) {
        return {
          success: false,
          message: "Invalid scheduledAt date-time.",
          status: 400,
        };
      }
      scheduledAt = parsed.toISOString();
    }

    let expiresAt;
    if (data?.expiresAt) {
      const parsed = new Date(data.expiresAt);
      if (Number.isNaN(parsed.getTime())) {
        return {
          success: false,
          message: "Invalid expiresAt date-time.",
          status: 400,
        };
      }
      expiresAt = parsed.toISOString();
    }

    if (scheduledAt && expiresAt && new Date(expiresAt) <= new Date(scheduledAt)) {
      return {
        success: false,
        message: "expiresAt must be after scheduledAt.",
        status: 400,
      };
    }

    const plainData =
      data?.data && typeof data.data === "object" && !Array.isArray(data.data)
        ? data.data
        : undefined;

    const payload = {
      channel,
      title,
      message,
      priority,
      ...(plainData ? { data: plainData } : {}),
      ...(userIds.length > 0 && !broadcast ? { userIds } : {}),
      ...(broadcast !== undefined ? { broadcast } : {}),
      ...(scheduledAt ? { scheduledAt } : {}),
      ...(expiresAt ? { expiresAt } : {}),
    };

    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;
    if (!tokenVal) {
      return {
        success: false,
        message: "Please log in to create a notification.",
        status: 401,
      };
    }

    const response = await safeFetch(
      "https://services.xpacy.com/api/v1/notifications",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
        cache: "no-store",
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to create notification (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    revalidateNotificationPaths();
    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Notification created successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to create notification.",
    };
  }
}

export async function sendBulkNotification(data) {
  try {
    const channel = String(data?.channel || "IN_APP").trim().toUpperCase();
    const title = String(data?.title || "").trim();
    const message = String(data?.message || "").trim();
    const priority = String(data?.priority || "NORMAL").trim().toUpperCase();

    if (!NOTIFICATION_CHANNELS.includes(channel)) {
      return {
        success: false,
        message: "Channel must be one of EMAIL, SMS, PUSH, or IN_APP.",
        status: 400,
      };
    }
    if (!title) {
      return {
        success: false,
        message: "Notification title is required.",
        status: 400,
      };
    }
    if (!message) {
      return {
        success: false,
        message: "Notification message is required.",
        status: 400,
      };
    }
    if (!NOTIFICATION_PRIORITIES.includes(priority)) {
      return {
        success: false,
        message: "Priority must be one of LOW, NORMAL, HIGH, or URGENT.",
        status: 400,
      };
    }

    const plainData =
      data?.data && typeof data.data === "object" && !Array.isArray(data.data)
        ? data.data
        : undefined;

    const payload = {
      title,
      message,
      channel,
      priority,
      ...(plainData ? { data: plainData } : {}),
    };

    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;
    if (!tokenVal) {
      return {
        success: false,
        message: "Please log in to send a bulk notification.",
        status: 401,
      };
    }

    const response = await safeFetch(
      "https://services.xpacy.com/api/v1/notifications/broadcast",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
        cache: "no-store",
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to send bulk notification (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    revalidateNotificationPaths();
    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Bulk notification sent successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to send bulk notification.",
    };
  }
}

export async function sedBroadcast(data) {
  return sendBulkNotification(data);
}

export async function markNotificationRead(id) {
  const notificationId = String(id || "").trim();
  if (!notificationId) {
    return {
      success: false,
      message: "Notification ID is required.",
    };
  }

  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) {
    return {
      success: false,
      message: "Please log in to update notifications.",
    };
  }

  try {
    const endpoint = `https://services.xpacy.com/api/v1/notifications/${encodeURIComponent(notificationId)}/read`;
    const response = await safeFetch(endpoint, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({}),
      cache: "no-store",
    });
    const resData = await response.json().catch(() => null);
    if (!response.ok) {
      console.error("markNotificationRead failed:", {
        url: endpoint,
        status: response.status,
        notificationId,
        resData,
      });
      const message = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to mark notification as read (${response.status}).`;
      return { success: false, status: response.status, message };
    }

    revalidateNotificationPaths();
    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Notification marked as read.",
    };
  } catch (error) {
    console.warn("Error marking notification as read:", error);
    return {
      success: false,
      message: error?.message || "Failed to mark notification as read.",
    };
  }
}


export async function markAllAsRead() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) {
    return {
      success: false,
      message: "Please log in to update notifications.",
    };
  }

  try {
    const endpoint = "https://services.xpacy.com/api/v1/notifications/read-all";
    const response = await safeFetch(endpoint, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({}),
      cache: "no-store",
    });
    const resData = await response.json().catch(() => null);
    if (!response.ok) {
      console.error("markAllAsRead failed:", {
        url: endpoint,
        status: response.status,
        resData,
      });
      const message = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to mark all notifications as read (${response.status}).`;
      return { success: false, status: response.status, message };
    }

    revalidateNotificationPaths();
    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "All notifications marked as read.",
    };
  } catch (error) {
    console.warn("Error marking all notifications as read:", error);
    return {
      success: false,
      message: error?.message || "Failed to mark all notifications as read.",
    };
  }
}

export async function saveSubscriptionPlan(formData) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  const role = normalizeRole(cookieStore.get("userRole")?.value);
  if (!token || !["admin", "administrator", "superadmin", "superadministrator"].includes(role)) {
    return { success: false, message: "Only an administrator can manage subscription plans." };
  }

  const id = String(formData.get("id") || "").trim();
  const parseNullableNumber = (key) => {
    const raw = String(formData.get(key) ?? "").trim();
    if (raw === "") return null;
    const num = Number(raw);
    return Number.isFinite(num) ? num : NaN;
  };

  const isActive = formData.get("isActive") === "on";
  const planType = String(formData.get("planType") || "STANDARD").trim().toUpperCase();
  const interval = String(formData.get("interval") || "MONTHLY").trim().toUpperCase();

  let features;
  try {
    features = JSON.parse(String(formData.get("features") || "{}"));
  } catch {
    return { success: false, message: "Features must be a valid JSON object." };
  }
  if (!features || typeof features !== "object" || Array.isArray(features)) {
    return { success: false, message: "Features must be a JSON object." };
  }

  const monthlyPrice = parseNullableNumber("monthlyPrice");
  const quarterlyPrice = parseNullableNumber("quarterlyPrice");
  const yearlyPrice = parseNullableNumber("yearlyPrice");
  const durationDays = parseNullableNumber("durationDays");
  const maxOrganizations = parseNullableNumber("maxOrganizations");
  const maxProperties = parseNullableNumber("maxProperties");
  const maxBuildings = parseNullableNumber("maxBuildings");
  const maxUnits = parseNullableNumber("maxUnits");
  const sortOrder = Number(formData.get("sortOrder") || 0);

  const name = String(formData.get("name") || "").trim();
  const slug = String(formData.get("slug") || "").trim().toLowerCase();

  if (!name) return { success: false, message: "Enter a name for this plan." };
  if (!["STANDARD", "TRIAL", "LIFETIME"].includes(planType)) {
    return { success: false, message: "Choose a valid plan type (STANDARD, TRIAL, or LIFETIME)." };
  }
  if (!["MONTHLY", "QUARTERLY", "YEARLY"].includes(interval)) {
    return { success: false, message: "Choose a valid billing interval (MONTHLY, QUARTERLY, or YEARLY)." };
  }

  for (const [label, val] of [
    ["Monthly price", monthlyPrice],
    ["Quarterly price", quarterlyPrice],
    ["Yearly price", yearlyPrice],
  ]) {
    if (val !== null && (!Number.isFinite(val) || val < 0)) {
      return { success: false, message: `${label} must be a valid non-negative number.` };
    }
  }

  for (const [label, val] of [
    ["Maximum organizations", maxOrganizations],
    ["Maximum properties", maxProperties],
    ["Maximum buildings", maxBuildings],
    ["Maximum units", maxUnits],
  ]) {
    if (val !== null && (!Number.isInteger(val) || val < 0)) {
      return { success: false, message: `${label} must be a non-negative whole number or left blank for unlimited.` };
    }
  }

  if (!Number.isInteger(sortOrder) || sortOrder < 0) {
    return { success: false, message: "Sort order must be a non-negative whole number." };
  }

  if (planType === "TRIAL" && durationDays !== null && (!Number.isInteger(durationDays) || durationDays <= 0)) {
    return { success: false, message: "Trial duration days must be a positive whole number." };
  }

  const payload = {
    name,
    ...(slug ? { slug } : {}),
    description: String(formData.get("description") || "").trim(),
    planType,
    ...(planType === "TRIAL" ? { durationDays: durationDays ?? 14 } : {}),
    monthlyPrice,
    quarterlyPrice,
    yearlyPrice,
    currency: String(formData.get("currency") || "NGN").trim().toUpperCase(),
    interval,
    features,
    maxOrganizations,
    maxProperties,
    maxBuildings,
    maxUnits,
    isActive,
    sortOrder,
  };

  try {
    const endpoint = "https://services.xpacy.com/api/v1/admin/subscription-plans";
    const response = await fetch(id ? `${endpoint}/${encodeURIComponent(id)}` : endpoint, {
      method: id ? "PATCH" : "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    console.log(response)
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result?.success === false || result?.error) {
      const errMsg = Array.isArray(result?.message)
        ? result.message.join(", ")
        : result?.message || result?.error;
      return { success: false, message: errMsg || "The subscription plan could not be saved." };
    }
    revalidatePath("/dashboard/admin/subscriptions");
    revalidatePath("/subscriptions");
    return { success: true };
  } catch {
    return { success: false, message: "The subscription service could not be reached. Try again." };
  }
}

export async function assignUserSubscription(formData) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  const role = normalizeRole(cookieStore.get("userRole")?.value);
  if (!token || !["admin", "administrator", "superadmin", "superadministrator"].includes(role)) {
    return { success: false, message: "Only an administrator can assign subscriptions." };
  }

  const userId = String(formData.get("userId") || "").trim();
  const planId = String(formData.get("planId") || "").trim();
  const billingInterval = String(formData.get("billingInterval") || "").trim().toUpperCase();
  const rawStartDate = String(formData.get("startDate") || "").trim();
  const rawEndDate = String(formData.get("endDate") || "").trim();

  if (!userId) return { success: false, message: "Select a user account to assign this plan to." };
  if (!planId) return { success: false, message: "Select a subscription plan to assign." };
  if (billingInterval && !["MONTHLY", "QUARTERLY", "YEARLY"].includes(billingInterval)) {
    return { success: false, message: "Choose a valid billing interval (MONTHLY, QUARTERLY, or YEARLY)." };
  }

  const payload = { userId, planId };
  if (billingInterval) payload.billingInterval = billingInterval;

  if (rawStartDate) {
    const start = new Date(rawStartDate);
    if (Number.isNaN(start.getTime())) {
      return { success: false, message: "Start date must be a valid date." };
    }
    payload.startDate = start.toISOString();
  }

  if (rawEndDate) {
    const end = new Date(rawEndDate);
    if (Number.isNaN(end.getTime())) {
      return { success: false, message: "End date must be a valid date." };
    }
    payload.endDate = end.toISOString();
  }

  try {
    const response = await fetch("https://services.xpacy.com/api/v1/admin/subscriptions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result?.success === false || result?.error) {
      const errMsg = Array.isArray(result?.message)
        ? result.message.join(", ")
        : result?.message || result?.error;
      return { success: false, message: errMsg || "Could not assign subscription to this user." };
    }
    revalidatePath("/dashboard/admin/subscriptions");
    revalidatePath("/dashboard/admin/payments");
    return { success: true, message: "Subscription assigned successfully." };
  } catch {
    return { success: false, message: "The subscription service could not be reached. Try again." };
  }
}

export async function searchAdminBlogsBySlug(slug) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  const role = normalizeRole(cookieStore.get("userRole")?.value);
  if (!token || !["admin", "administrator", "superadmin", "superadministrator"].includes(role)) {
    return { success: false, message: "Only an administrator can search blogs." };
  }

  const normalizedSlug = String(slug || "").trim().replace(/^\/+|\/+$/g, "");
  if (!normalizedSlug) return { success: false, message: "Enter a blog slug to search." };

  try {
    const query = new URLSearchParams({ slug: normalizedSlug });
    const response = await safeFetch(`https://services.xpacy.com/api/v1/blogs/s?${query.toString()}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result?.success === false || result?.error) {
      return { success: false, message: result?.message || result?.error || "Could not search blogs by slug." };
    }

    const data = result?.data ?? result?.blog ?? result?.result ?? result;
    const nestedBlogs = data?.blogs ?? data?.items ?? data?.results;
    const blogs = Array.isArray(data) ? data : Array.isArray(nestedBlogs) ? nestedBlogs : data ? [data] : [];
    return { success: true, blogs };
  } catch {
    return { success: false, message: "The blog service could not be reached. Try again." };
  }
}
export async function deleteUser(id){
  
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`https://services.xpacy.com/api/v1/admin/users/${id}/deactivate`,
  {
  method: "POST",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({})

  });
  return response.json(); 

}
export async function activateUser(id){
  
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`https://services.xpacy.com/api/v1/admin/users/${id}/activate`,
  {
  method: "POST",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({})
  });
  return response.json(); 

}
export async function syncWallet(){
  
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`https://services.xpacy.com/api/v1/wallet/sync`,
  {
  method: "POST",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({})
  });
  return response.json(); 

}


export async function createVirtualAccount(){
  
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`https://services.xpacy.com/api/v1/virtual-accounts`,
  {
  method: "POST",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({})
  });
  return response.json(); 

}

export async function refreshVirtualAccount(id){
  
  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`https://services.xpacy.com/api/v1/virtual-accounts${id}/refresh`,
  {
  method: "POST",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({})
  });
  return response.json(); 

}


export async function expireVirtualAccount( accountId ) {
   const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const response = await safeFetch(`https://services.xpacy.com/api/v1/virtual-accounts/${accountId}`,
  {
  method: "DELETE",
    headers: {
      "Authorization": `Bearer ${token?.value}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({})
  });
  console.log(response)
  return response.json(); 
}

export async function manageSubscription(payload) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) return { success: false, message: "Please log in to manage your subscription." };

  const planId = String(payload?.planId || "").trim();
  const billingInterval = String(payload?.billingInterval || "MONTHLY").trim().toUpperCase();
  const paymentMethod = String(payload?.paymentMethod || "GATEWAY").trim().toUpperCase();
  if (!planId || !["MONTHLY", "QUARTERLY", "YEARLY"].includes(billingInterval) ||
      !["WALLET", "GATEWAY"].includes(paymentMethod)) {
    return { success: false, message: "Choose a valid plan, billing interval and payment method." };
  }
  const endpoint = "https://services.xpacy.com/api/v1/account/subscription";

  try {
    const response = await safeFetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        planId,
        billingInterval,
        paymentMethod,
      }),
      cache: "no-store",
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok || result?.success === false || result?.error) {
      const message = Array.isArray(result?.message) ? result.message.join(", ") : result?.message || result?.error;
      return { success: false, status: response.status, message: message || "Could not update the subscription." };
    }
    if (payload?.organizationSetup) {
      const saved = setOrganizationPlanSelection(cookieStore, {
        planId: payload?.planId,
        planSlug: payload?.planSlug,
      });
      if (!saved) return { success: false, status: 400, message: "The selected organization plan is invalid." };
      if (payload?.planIsFree || String(payload?.action || "").toUpperCase() === "TRIAL") {
        cookieStore.set("organizationSubscriptionPaymentVerified", "free", {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          path: "/",
          maxAge: 60 * 60 * 24 * 30,
        });
        cookieStore.delete("pendingSubscriptionReference");
      }
    }
    revalidatePath("/dashboard/user/subscriptions");
    revalidatePath("/dashboard/property-owner/subscriptions");
    revalidatePath("/dashboard/facility-manager/subscriptions");
    revalidatePath("/dashboard/property-manager/subscriptions");
    return { success: true, data: result?.data ?? result, message: result?.message || "Subscription updated successfully." };
  } catch {
    return { success: false, message: "The subscription service could not be reached. Try again." };
  }
}


export async function recordSubscription(payload) {
  try {
    const store = await cookies();
    const token = store.get("token")?.value;
    const role = normalizeRole(store.get("userRole")?.value);
    if (
      !token ||
      !["admin", "administrator", "superadmin", "superadministrator"].includes(
        role
      )
    ) {
      return {
        success: false,
        status: 403,
        message: "Only administrators can record subscription payments.",
      };
    }

    const subscriptionId = String(payload?.subscriptionId || "").trim();
    const amount = Number(payload?.amount);
    if (!subscriptionId) {
      return {
        success: false,
        status: 400,
        message: "Subscription ID is required.",
      };
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return {
        success: false,
        status: 400,
        message: "Enter a valid payment amount greater than 0.",
      };
    }

    const currency = String(payload?.currency || "").trim().toUpperCase();
    const reference = String(payload?.reference || "").trim();
    const channel = String(payload?.channel || "").trim();
    const statusRaw = String(payload?.status || "").trim().toUpperCase();
    const allowedStatuses = ["PENDING", "SUCCESSFUL", "FAILED", "REFUNDED"];
    if (statusRaw && !allowedStatuses.includes(statusRaw)) {
      return {
        success: false,
        status: 400,
        message: `Invalid payment status. Expected one of: ${allowedStatuses.join(", ")}.`,
      };
    }

    let paidAt;
    const rawPaidAt = String(payload?.paidAt || "").trim();
    if (rawPaidAt) {
      const parsedDate = new Date(rawPaidAt);
      if (Number.isNaN(parsedDate.getTime())) {
        return {
          success: false,
          status: 400,
          message: "Enter a valid paid date and time.",
        };
      }
      paidAt = parsedDate.toISOString();
    }

    const notes = String(payload?.notes || "").trim();

    const body = {
      subscriptionId,
      amount,
      ...(currency ? { currency } : {}),
      ...(reference ? { reference } : {}),
      ...(channel ? { channel } : {}),
      ...(statusRaw ? { status: statusRaw } : {}),
      ...(paidAt ? { paidAt } : {}),
      ...(notes ? { notes } : {}),
    };

    const response = await safeFetch(
      "https://services.xpacy.com/api/v1/admin/subscription-payments",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(body),
        cache: "no-store",
      }
    );
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.success === false || result?.error) {
      const message = Array.isArray(result?.message)
        ? result.message.join(", ")
        : result?.message ||
          result?.error ||
          `Could not record payment (${response.status}).`;
      return {
        success: false,
        status: response.status,
        message,
      };
    }

    revalidatePath("/dashboard/admin/payments");
    revalidatePath("/dashboard/admin/reports-analytics");
    revalidatePath("/dashboard/admin");

    return {
      success: true,
      data: result?.data ?? result,
      message: result?.message || "Payment recorded successfully.",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Could not record payment.",
    };
  }
}

export async function createAdminSubscriptionCheckout(payload) {
  try {
    const store = await cookies();
    const token = store.get("token")?.value;
    const role = normalizeRole(store.get("userRole")?.value);
    if (
      !token ||
      !["admin", "administrator", "superadmin", "superadministrator"].includes(
        role
      )
    ) {
      return {
        success: false,
        status: 403,
        message: "Only administrators can initiate subscription checkouts.",
      };
    }

    const subscriptionId = String(payload?.subscriptionId || "").trim();
    if (!subscriptionId) {
      return {
        success: false,
        status: 400,
        message: "Subscription ID is required.",
      };
    }

    const allowedMethods = ["GATEWAY", "WALLET"];
    const paymentMethod = String(payload?.paymentMethod || "GATEWAY")
      .trim()
      .toUpperCase();
    if (!allowedMethods.includes(paymentMethod)) {
      return {
        success: false,
        status: 400,
        message: `Invalid payment method. Expected one of: ${allowedMethods.join(", ")}.`,
      };
    }

    const allowedIntervals = ["MONTHLY", "QUARTERLY", "YEARLY"];
    const billingInterval = String(payload?.billingInterval || "MONTHLY")
      .trim()
      .toUpperCase();
    if (!allowedIntervals.includes(billingInterval)) {
      return {
        success: false,
        status: 400,
        message: `Invalid billing interval. Expected one of: ${allowedIntervals.join(", ")}.`,
      };
    }

    const response = await safeFetch(
      "https://services.xpacy.com/api/v1/admin/subscription-payments/checkout",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          subscriptionId,
          paymentMethod,
          billingInterval,
        }),
        cache: "no-store",
      }
    );

    const result = await response.json().catch(() => null);
    if (!response.ok || result?.success === false || result?.error) {
      const message = Array.isArray(result?.message)
        ? result.message.join(", ")
        : result?.message ||
          result?.error ||
          `Could not initialize subscription checkout (${response.status}).`;
      return {
        success: false,
        status: response.status,
        message,
      };
    }

    const data = result?.data ?? result ?? {};
    const layers = [
      data,
      data?.data,
      data?.payment,
      data?.checkout,
      result,
    ].filter((item) => item && typeof item === "object");

    const rawCheckoutUrl = layers
      .map(
        (layer) =>
          layer?.checkoutUrl ||
          layer?.checkoutLink ||
          layer?.paymentUrl ||
          layer?.paymentLink ||
          layer?.authorization_url ||
          layer?.authorizationUrl ||
          layer?.checkout?.url ||
          null
      )
      .find(Boolean);

    let checkoutUrl = null;
    if (rawCheckoutUrl) {
      try {
        const parsed = new globalThis.URL(rawCheckoutUrl);
        if (parsed.protocol === "https:" || parsed.protocol === "http:") {
          checkoutUrl = parsed.toString();
        }
      } catch {
        checkoutUrl = null;
      }
    }

    const reference =
      layers
        .map(
          (layer) =>
            layer?.reference ||
            layer?.paymentReference ||
            layer?.transactionRef ||
            null
        )
        .find(Boolean) || null;

    revalidatePath("/dashboard/admin/payments");
    revalidatePath("/dashboard/admin/reports-analytics");
    revalidatePath("/dashboard/admin");

    return {
      success: true,
      data,
      checkoutUrl,
      reference,
      message:
        result?.message || "Subscription checkout initialized successfully.",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Could not initialize subscription checkout.",
    };
  }
}

export async function updateSubscriptionPayment(id, payload = {}) {
  try {
    const store = await cookies();
    const token = store.get("token")?.value;
    const role = normalizeRole(store.get("userRole")?.value);
    if (
      !token ||
      !["admin", "administrator", "superadmin", "superadministrator"].includes(
        role
      )
    ) {
      return {
        success: false,
        status: 403,
        message: "Only administrators can update subscription payments.",
      };
    }

    const paymentId = String(id || "").trim();
    if (!paymentId) {
      return {
        success: false,
        status: 400,
        message: "Payment ID is required.",
      };
    }

    const allowedStatuses = ["PENDING", "SUCCESSFUL", "FAILED", "REFUNDED"];
    const body = {};

    if (payload?.status !== undefined && String(payload.status).trim() !== "") {
      const normalizedStatus = String(payload.status).trim().toUpperCase();
      if (!allowedStatuses.includes(normalizedStatus)) {
        return {
          success: false,
          status: 400,
          message: `Invalid payment status. Expected one of: ${allowedStatuses.join(", ")}.`,
        };
      }
      body.status = normalizedStatus;
    }

    if (payload?.channel !== undefined && String(payload.channel).trim() !== "") {
      body.channel = String(payload.channel).trim();
    }

    if (payload?.paidAt !== undefined && String(payload.paidAt).trim() !== "") {
      const parsedDate = new Date(String(payload.paidAt).trim());
      if (Number.isNaN(parsedDate.getTime())) {
        return {
          success: false,
          status: 400,
          message: "Enter a valid paid date and time.",
        };
      }
      body.paidAt = parsedDate.toISOString();
    }

    if (payload?.notes !== undefined) {
      const trimmedNotes = String(payload.notes || "").trim();
      if (trimmedNotes !== "") body.notes = trimmedNotes;
    }

    if (Object.keys(body).length === 0) {
      return {
        success: false,
        status: 400,
        message: "Provide at least one field to update.",
      };
    }

    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/admin/subscription-payments/${encodeURIComponent(paymentId)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(body),
        cache: "no-store",
      }
    );

    const result = await response.json().catch(() => null);
    if (!response.ok || result?.success === false || result?.error) {
      const message = Array.isArray(result?.message)
        ? result.message.join(", ")
        : result?.message ||
          result?.error ||
          `Could not update payment (${response.status}).`;
      return {
        success: false,
        status: response.status,
        message,
      };
    }

    revalidatePath("/dashboard/admin/payments");
    revalidatePath(`/dashboard/admin/payments/${encodeURIComponent(paymentId)}`);
    revalidatePath("/dashboard/admin/reports-analytics");
    revalidatePath("/dashboard/admin");

    return {
      success: true,
      data: result?.data ?? result,
      message: result?.message || "Subscription payment updated successfully.",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Could not update payment.",
    };
  }
}

export async function refundSubscriptionPayment(id, payload) {
  const paymentId = typeof id === "string" ? id : id?.paymentId;
  const notes = typeof id === "object" ? id?.reason : payload?.notes;
  const res = await updateSubscriptionPayment(paymentId, {
    status: "REFUNDED",
    ...(notes ? { notes: String(notes) } : {}),
  });
  if (!res?.success) {
    throw new Error(res?.message || "Could not update payment.");
  }
  return res;
}

/////////////////////////////////////*LISTINGS*/////////////////////////////////////////////////

export async function createListing(data, propertyId) {
  try {
    const cleanPropertyId = String(propertyId || "").trim();
    if (!cleanPropertyId) {
      return {
        success: false,
        message: "Property ID is required to create a listing.",
        status: 400,
      };
    }

    const numOrUndef = (v) =>
      v !== undefined && v !== null && v !== "" && Number.isFinite(Number(v))
        ? Number(v)
        : undefined;

    const VALID_LISTING_TYPES = ["RENT", "SHORTLET", "SALE"];
    const unitId = String(data?.unitId || "").trim();
    const title = String(data?.title || "").trim();
    const listingType = String(data?.listingType || "RENT")
      .trim()
      .toUpperCase();
    const price = numOrUndef(data?.price);
    const deposit = numOrUndef(data?.deposit);
    const maxGuests = numOrUndef(data?.maxGuests);
    const currency = String(data?.currency || "USD")
      .trim()
      .toUpperCase();
    const description = String(data?.description || "").trim();
    const location = String(data?.location || "").trim();

    if (!unitId) {
      return {
        success: false,
        message: "Please select a unit for this listing.",
        status: 400,
      };
    }
    if (!title) {
      return {
        success: false,
        message: "Listing title is required.",
        status: 400,
      };
    }
    if (!VALID_LISTING_TYPES.includes(listingType)) {
      return {
        success: false,
        message: "Listing type must be one of RENT, SHORTLET, or SALE.",
        status: 400,
      };
    }
    if (price === undefined || price < 0) {
      return {
        success: false,
        message: "Price is required and must be a valid non-negative number.",
        status: 400,
      };
    }
    if (
      maxGuests !== undefined &&
      (!Number.isInteger(maxGuests) || maxGuests < 1)
    ) {
      return {
        success: false,
        message: "Max guests must be a whole number of at least 1.",
        status: 400,
      };
    }

    const payload = {
      unitId,
      title,
      ...(description ? { description } : {}),
      listingType,
      price,
      currency: currency || "USD",
      ...(deposit !== undefined ? { deposit } : {}),
      ...(maxGuests !== undefined ? { maxGuests } : {}),
      availability:
        data?.availability &&
        typeof data.availability === "object" &&
        !Array.isArray(data.availability)
          ? data.availability
          : {},
      amenities:
        data?.amenities &&
        typeof data.amenities === "object" &&
        !Array.isArray(data.amenities)
          ? data.amenities
          : {},
      ...(location ? { location } : {}),
    };

    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/properties/${encodeURIComponent(cleanPropertyId)}/listings`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      const detailedErrors = Array.isArray(resData?.errors)
        ? resData.errors
            .map((e) =>
              typeof e === "string"
                ? e
                : [e?.field || e?.property, e?.message].filter(Boolean).join(": ")
            )
            .filter(Boolean)
            .join(", ")
        : "";
      const errorMessage =
        detailedErrors ||
        (Array.isArray(resData?.message)
          ? resData.message.join(", ")
          : resData?.message ||
            resData?.error ||
            `Failed to create listing (${response.status}).`);
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    for (const base of [
      "/dashboard/property-owner",
      "/dashboard/facility-manager",
      "/dashboard/property-manager",
    ]) {
      revalidatePath(`${base}/properties/${cleanPropertyId}`);
      revalidatePath(`${base}/properties/${cleanPropertyId}/listings`);
    }
    revalidatePath("/listings");

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Listing created successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to create listing.",
    };
  }
}

export async function updateListing(id, data, propertyId = null) {
  try {
    const numOrUndef = (v) =>
      v !== undefined && v !== null && v !== "" && Number.isFinite(Number(v))
        ? Number(v)
        : undefined;

    const price = numOrUndef(data?.price);
    const deposit = numOrUndef(data?.deposit);
    const maxGuests = numOrUndef(data?.maxGuests);
    const location = String(data?.location || "").trim();
    const description =
      data?.description !== undefined ? String(data.description).trim() : "";

    if (
      maxGuests !== undefined &&
      (!Number.isInteger(maxGuests) || maxGuests < 1)
    ) {
      return {
        success: false,
        message: "Max guests must be a whole number of at least 1.",
        status: 400,
      };
    }

    const payload = {
      ...(data?.title ? { title: String(data.title).trim() } : {}),
      ...(description ? { description } : {}),
      ...(data?.listingType ? { listingType: data.listingType } : {}),
      ...(price !== undefined ? { price } : {}),
      ...(data?.currency ? { currency: data.currency } : {}),
      ...(deposit !== undefined ? { deposit } : {}),
      ...(maxGuests !== undefined ? { maxGuests } : {}),
      ...(data?.availability &&
      typeof data.availability === "object" &&
      !Array.isArray(data.availability)
        ? { availability: data.availability }
        : {}),
      ...(data?.amenities &&
      typeof data.amenities === "object" &&
      !Array.isArray(data.amenities)
        ? { amenities: data.amenities }
        : {}),
      ...(location ? { location } : {}),
    };
    console.log("updateListing payload:", payload);

    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/listings/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }
    console.log("updateListing response:", resData);

    if (!response.ok) {
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to update listing (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    if (propertyId) {
      for (const base of [
        "/dashboard/property-owner",
        "/dashboard/facility-manager",
        "/dashboard/property-manager",
      ]) {
        revalidatePath(`${base}/properties/${propertyId}`);
        revalidatePath(`${base}/properties/${propertyId}/listings`);
        revalidatePath(`${base}/properties/${propertyId}/listings/${id}`);
      }
    }
    revalidatePath("/listings");
    revalidatePath(`/listings/${id}`);

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Listing updated successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to update listing.",
    };
  }
}

export async function deleteListing(id, propertyId = null) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/listings/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${tokenVal}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({})
      }
    );

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }
    console.timeLog()

    if (!response.ok) {
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to delete listing (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    if (propertyId) {
      revalidatePath(`/dashboard/property-owner/properties/${propertyId}`);
      revalidatePath(`/dashboard/property-owner/properties/${propertyId}/listings`);
    }
    revalidatePath("/listings");

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Listing deleted successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to delete listing.",
    };
  }
}

async function runListingLifecycleAction(id, action, fallbackStatus, propertyId = null) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;
    const headers = {
      Authorization: `Bearer ${tokenVal}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    };

    let response = await safeFetch(
      `https://services.xpacy.com/api/v1/listings/${encodeURIComponent(id)}/${action}`,
      { method: "POST", headers,body: JSON.stringify({}) }
    );

    if (response.status === 404 || response.status === 405) {
      response = await safeFetch(
        `https://services.xpacy.com/api/v1/listings/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          headers,
          body: JSON.stringify({ status: fallbackStatus }),
        },
      );
    }

    let resData = null;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to ${action} listing (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    if (propertyId) {
      for (const base of [
        "/dashboard/property-owner",
        "/dashboard/facility-manager",
        "/dashboard/property-manager",
      ]) {
        revalidatePath(`${base}/properties/${propertyId}`);
        revalidatePath(`${base}/properties/${propertyId}/listings`);
        revalidatePath(`${base}/properties/${propertyId}/listings/${id}`);
      }
    }
    revalidatePath("/listings");
    revalidatePath(`/listings/${id}`);

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || `Listing ${fallbackStatus.toLowerCase()} successfully!`,
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || `Failed to ${action} listing.`,
    };
  }
}

export async function publishListing(id, propertyId = null) {
  return runListingLifecycleAction(id, "publish", "PUBLISHED", propertyId);
}

export async function pauseListing(id, propertyId = null) {
  return runListingLifecycleAction(id, "pause", "PAUSED", propertyId);
}

export async function archiveListing(id, propertyId = null) {
  return runListingLifecycleAction(id, "archive", "ARCHIVED", propertyId);
}

/////////////////////////////////////*BOOKINGS (V1)*/////////////////////////////////////////////////
export async function createPropertyBooking(bookingData, propertyId = null) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;

    if (!tokenVal) {
      return {
        success: false,
        message: "Please log in to create a booking.",
        status: 401,
      };
    }

    const unitId = String(bookingData?.unitId || "").trim();
    const listingId = String(bookingData?.listingId || "").trim();
    const rawCheckIn = String(bookingData?.checkIn || "").trim();
    const rawCheckOut = String(bookingData?.checkOut || "").trim();

    if (!unitId || !listingId || !rawCheckIn || !rawCheckOut) {
      return {
        success: false,
        message: !unitId
          ? "Unit ID is required to create a booking."
          : !listingId
            ? "Listing ID is required to create a booking."
            : "Check-in and check-out dates are required to create a booking.",
        status: 400,
      };
    }

    const checkInDate = new Date(rawCheckIn);
    const checkOutDate = new Date(rawCheckOut);
    if (
      Number.isNaN(checkInDate.getTime()) ||
      Number.isNaN(checkOutDate.getTime()) ||
      checkOutDate <= checkInDate
    ) {
      return {
        success: false,
        message: "Check-out date must be a valid date after check-in date.",
        status: 400,
      };
    }

    const parsedAdults = Number(bookingData?.numberOfAdults);
    const numberOfAdults =
      Number.isFinite(parsedAdults) && parsedAdults >= 1
        ? Math.floor(parsedAdults)
        : 1;

    const parsedChildren = Number(bookingData?.numberOfChildren);
    const numberOfChildren =
      Number.isFinite(parsedChildren) && parsedChildren >= 0
        ? Math.floor(parsedChildren)
        : 0;

    const hasExplicitGuests =
      bookingData?.numberOfGuests !== undefined &&
      bookingData?.numberOfGuests !== "" &&
      bookingData?.numberOfGuests !== null;
    const parsedGuests = Number(bookingData?.numberOfGuests);
    const numberOfGuests = hasExplicitGuests
      ? Number.isFinite(parsedGuests) && parsedGuests >= 1
        ? Math.floor(parsedGuests)
        : 1
      : Math.max(1, numberOfAdults + numberOfChildren);

    const specialRequests =
      typeof bookingData?.specialRequests === "string"
        ? bookingData.specialRequests.trim()
        : "";

    const rawPropId = String(propertyId || bookingData?.propertyId || "").trim();
    let resolvedPropertyId =
      rawPropId && rawPropId !== "null" && rawPropId !== "undefined"
        ? rawPropId
        : "";
    if (!resolvedPropertyId && listingId) {
      const fetchedListing = await getSingleListing(listingId).catch(() => null);
      const fallbackPropId = String(
        fetchedListing?.propertyId ||
          fetchedListing?.property?.id ||
          fetchedListing?.property?._id ||
          fetchedListing?.unit?.propertyId ||
          ""
      ).trim();
      if (
        fallbackPropId &&
        fallbackPropId !== "null" &&
        fallbackPropId !== "undefined"
      ) {
        resolvedPropertyId = fallbackPropId;
      }
    }

    if (!resolvedPropertyId) {
      return {
        success: false,
        message: "Property ID is required to create a booking.",
        status: 400,
      };
    }

    const payload = {
      unitId,
      listingId,
      checkIn: checkInDate.toISOString(),
      checkOut: checkOutDate.toISOString(),
      numberOfGuests,
      numberOfAdults,
      numberOfChildren,
      ...(specialRequests ? { specialRequests } : {}),
    };

    const headers = {
      Authorization: `Bearer ${tokenVal}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    };

    const endpoint = `https://services.xpacy.com/api/v1/properties/${encodeURIComponent(resolvedPropertyId)}/bookings`;
    const response = await safeFetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });

    let resData;
    try {
      resData = await response.json();
    } catch {
      resData = { message: response.statusText };
    }

    if (!response.ok) {
      console.error("createPropertyBooking failed:", {
        endpoint,
        propertyId: resolvedPropertyId,
        status: response.status,
        payload,
        resData,
      });
      const errorMessage = Array.isArray(resData?.message)
        ? resData.message.join(", ")
        : resData?.message ||
          resData?.error ||
          `Failed to create booking (${response.status}).`;
      return {
        success: false,
        message: errorMessage,
        status: response.status,
      };
    }

    revalidatePath("/dashboard/user/bookings");
    if (resolvedPropertyId) {
      revalidatePath(`/dashboard/property-owner/properties/${resolvedPropertyId}`);
      revalidatePath(`/dashboard/property-owner/properties/${resolvedPropertyId}/bookings`);
      revalidatePath(`/dashboard/facility-manager/properties/${resolvedPropertyId}`);
      revalidatePath(`/dashboard/facility-manager/properties/${resolvedPropertyId}/bookings`);
      revalidatePath(`/dashboard/property-manager/properties/${resolvedPropertyId}`);
      revalidatePath(`/dashboard/property-manager/properties/${resolvedPropertyId}/bookings`);
    }

    return {
      success: true,
      data: resData?.data ?? resData,
      message: resData?.message || "Booking created successfully!",
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || "Failed to create booking.",
    };
  }
}

export async function triggerNombaWebhook(payload, options = {}) {
  try {
    const cookieStore = await cookies();
    const tokenVal = cookieStore.get("token")?.value;
    const role = normalizeRole(cookieStore.get("userRole")?.value);
    if (!tokenVal || !["admin", "administrator", "superadmin", "superadministrator"].includes(role)) {
      return { success: false, status: 403, message: "Only an administrator can send a simulated webhook event." };
    }
    if (!options?.isSimulated) {
      return { success: false, status: 400, message: "Only marked test events can be sent from the dashboard." };
    }
    const endpoint = "https://services.xpacy.com/api/v1/webhooks/nomba";

    const signatureValue = options?.signature || options?.nombaSignature || "";
    const sigValueHeader =
      options?.sigValue ||
      options?.nombaSigValue ||
      "";
    const signatureAlgorithm =
      options?.signatureAlgorithm ||
      options?.nombaSignatureAlgorithm ||
      "";
    const signatureVersion =
      options?.signatureVersion ||
      options?.nombaSignatureVersion ||
      "";
    const signatureTimestamp =
      options?.timestamp ||
      options?.nombaTimestamp ||
      "";

    const response = await safeFetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(tokenVal ? { Authorization: `Bearer ${tokenVal}` } : {}),
        ...(signatureValue ? { "nomba-signature": signatureValue, "x-nomba-signature": signatureValue } : {}),
        ...(sigValueHeader ? { "nomba-sig-value": sigValueHeader } : {}),
        ...(signatureAlgorithm ? { "nomba-signature-algorithm": signatureAlgorithm } : {}),
        ...(signatureVersion ? { "nomba-signature-version": signatureVersion } : {}),
        ...(signatureTimestamp ? { "nomba-timestamp": signatureTimestamp } : {}),
        ...(options?.isSimulated ? { "x-simulated-event": "true" } : {}),
      },
      body: JSON.stringify(payload || {}),
    });

    const rawText = await response.text();
    let resData = null;
    try {
      resData = rawText ? JSON.parse(rawText) : null;
    } catch {
      resData = rawText;
    }

    if (!response.ok) {
      const errorMessage =
        (resData &&
          typeof resData === "object" &&
          (Array.isArray(resData.message)
            ? resData.message.join(", ")
            : resData.message || resData.error)) ||
        (typeof resData === "string" && resData.trim()) ||
        `Webhook endpoint returned ${response.status}.`;
      return {
        success: false,
        status: response.status,
        data: resData,
        message: errorMessage,
      };
    }

    for (const path of [
      "/dashboard/user/wallet",
      "/dashboard/property-owner/wallet",
      "/dashboard/facility-manager/wallet",
      "/dashboard/property-manager/wallet",
      "/dashboard/admin/wallet",
      "/dashboard/admin/payments",
      "/admin/fund-wallet",
      "/auth/fund-wallet",
      "/dashboard/user/subscriptions",
      "/dashboard/facility-manager/subscriptions",
      "/dashboard/property-owner/subscriptions",
      "/dashboard/admin/subscriptions",
      "/auth/subscriptions",
      "/subscriptions",
      "/auth/proceed",
    ]) {
      revalidatePath(path);
    }

    return {
      success: true,
      status: response.status,
      data: resData,
      message:
        (resData && typeof resData === "object" && resData.message) ||
        "Nomba webhook processed successfully!",
    };
  } catch (error) {
    return {
      success: false,
      status: 500,
      data: null,
      message: error?.message || "Failed to reach Nomba webhook endpoint.",
    };
  }
}

function normalizePaymentMethod(rawMethod) {
  const normalized = String(rawMethod || "CARD")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
  if (["CARD", "NOMBA", "PAYSTACK", "GATEWAY"].includes(normalized)) return "CARD";
  if (["BANK_TRANSFER", "BANK", "TRANSFER", "VIRTUAL_ACCOUNT"].includes(normalized)) {
    return "BANK_TRANSFER";
  }
  if (normalized === "CASH") return "CASH";
  if (["MOBILE_MONEY", "USSD"].includes(normalized)) return "MOBILE_MONEY";
  if (normalized === "OTHER") return "OTHER";
  return "CARD";
}

export async function initializeGatewayPayment({
  amount,
  currency = "NGN",
  method = "CARD",
  invoiceId = "",
  idempotencyKey = "",
  allowNoCheckoutUrl = false,
} = {}) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) return { success: false, status: 401, message: "Please log in before starting a payment." };

  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    return { success: false, status: 400, message: "Enter a valid payment amount." };
  }

  const resolvedMethod = normalizePaymentMethod(method);
  const paymentKey = String(
    idempotencyKey ||
      globalThis.crypto?.randomUUID?.() ||
      `xpacy-${Date.now()}-${Math.random().toString(36).slice(2)}`
  ).trim();

  const resolvedInvoiceId = String(invoiceId || "").trim();
  if (!resolvedInvoiceId) {
    return { success: false, status: 400, message: "Invoice ID is required to initialize payment." };
  }

  const payload = {
    invoiceId: resolvedInvoiceId,
    amount: numericAmount,
    currency: String(currency || "NGN").trim().toUpperCase(),
    method: resolvedMethod,
    idempotencyKey: paymentKey,
  };

  try {
    const response = await safeFetch("https://services.xpacy.com/api/v1/payments/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    
    const result = await response.json().catch(() => ({}));
    console.log(response,result)
    if (!response.ok || result?.success === false || result?.error) {
      const message = Array.isArray(result?.message) ? result.message.join(", ") : result?.message || result?.error;
      return { success: false, status: response.status, data: result, message: message || "Payment could not be initialized." };
    }

    const data = result?.data ?? result;
    const returnedCheckoutUrl =
      data?.checkoutUrl || data?.checkoutLink || data?.paymentUrl || data?.authorization_url || data?.authorizationUrl ||
      data?.checkout?.url || data?.data?.checkoutUrl || data?.data?.checkoutLink || data?.data?.paymentUrl || data?.data?.authorization_url || data?.data?.authorizationUrl || data?.data?.checkout?.url || null;
    let checkoutUrl = null;
    try {
      const parsedUrl = new globalThis.URL(returnedCheckoutUrl);
      if (parsedUrl.protocol === "https:") checkoutUrl = parsedUrl.toString();
    } catch {}
    if (!checkoutUrl && !allowNoCheckoutUrl && resolvedMethod !== "BANK_TRANSFER") {
      return { success: false, status: 502, data: result, message: "The payment service did not return a checkout link." };
    }

    revalidatePath("/dashboard/user/wallet");
    revalidatePath("/dashboard/user/subscriptions");
    revalidatePath("/dashboard/property-owner/wallet");
    revalidatePath("/dashboard/property-owner/subscriptions");
    revalidatePath("/dashboard/facility-manager/wallet");
    revalidatePath("/dashboard/facility-manager/subscriptions");
    revalidatePath("/dashboard/property-manager/wallet");
    revalidatePath("/dashboard/property-manager/subscriptions");
    return {
      success: true,
      status: response.status,
      data,
      checkoutUrl,
      message: result?.message || "Payment initialized successfully.",
      reference: data?.reference || data?.paymentReference || data?.transactionReference || data?.paymentId || data?.transaction?.reference || data?.payment?.reference || data?.id || resolvedInvoiceId,
    };
  } catch (error) {
    return { success: false, status: 500, message: error?.message || "The payment service could not be reached." };
  }
}

export async function purchaseSubscriptionViaNombaWebhook({
  planId = "",
  planSlug = "",
  amount = 0,
  currency = "NGN",
  billingCycle = "MONTHLY",
  organizationId = "",
  subscriptionId = "",
  paymentMethod = "CARD",
  organizationSetup = false,
} = {}) {
  const cleanPlanId = String(planId || "").trim();
  if (!cleanPlanId) return { success: false, status: 400, message: "Select a subscription plan first." };
  const setupCookieStore = organizationSetup ? await cookies() : null;
  const persistSetupCheckoutReference = (checkout) => {
    if (!setupCookieStore) return null;
    const normalizedSlug = String(planSlug || "").trim().toLowerCase();
    if (!setOrganizationPlanSelection(setupCookieStore, { planId: cleanPlanId, planSlug: normalizedSlug })) {
      return { success: false, status: 400, message: "This organization plan has no supported setup slug." };
    }
    setupCookieStore.set("pendingSubscriptionReference", String(checkout?.reference || ""), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return null;
  };
  if (setupCookieStore) {
    setupCookieStore.delete("organizationSubscriptionPaymentVerified");
    setupCookieStore.delete("pendingSubscriptionReference");
  }
  const token = (await cookies()).get("token")?.value;
  if (!token) return { success: false, message: "Please log in to continue." };
  const preparedPlan = await manageSubscription({
    planId: cleanPlanId,
    billingInterval: billingCycle,
    paymentMethod: ["WALLET", "GATEWAY"].includes(String(paymentMethod).toUpperCase())
      ? String(paymentMethod).toUpperCase() : "GATEWAY",
    accountSubscription: true,
  });
  if (!preparedPlan?.success) return preparedPlan;
  if (String(paymentMethod).toUpperCase() === "WALLET") {
    if (organizationSetup) {
      const setupError = persistSetupCheckoutReference(preparedPlan);
      if (setupError) return setupError;
    }
    return { success: true, data: preparedPlan.data, message: preparedPlan.message || "Subscription paid from wallet." };
  }
  const planData = preparedPlan.data?.subscription || preparedPlan.data?.data?.subscription || preparedPlan.data;
  let resolvedSubscriptionId = String(subscriptionId || "").trim();
  resolvedSubscriptionId = String(planData?.id || planData?._id || resolvedSubscriptionId).trim();
  if (!resolvedSubscriptionId) {
    try {
      const account = await getAccountSubscriptions();
      const sub = account?.subscription || account?.data?.subscription || account?.data || account;
      resolvedSubscriptionId = String(sub?.id || sub?._id || "").trim();
    } catch {}
  }
  const subscribeCheckout = preparedPlan.data?.checkoutUrl || preparedPlan.data?.checkoutLink ||
    preparedPlan.data?.paymentUrl || preparedPlan.data?.authorization_url ||
    preparedPlan.data?.checkout?.url || preparedPlan.data?.payment?.checkoutUrl;
  let prepared = subscribeCheckout ? { success: true, data: preparedPlan.data, message: preparedPlan.message } : null;
  if (!prepared && !resolvedSubscriptionId) {
    return { success: false, message: "The subscription service did not return a subscription ID for checkout." };
  }
  if (!prepared) {
  try {
    const response = await safeFetch("https://services.xpacy.com/api/v1/subscription-payments/checkout", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        ...(resolvedSubscriptionId ? { subscriptionId: resolvedSubscriptionId } : {}),
        paymentMethod: "GATEWAY",
        billingInterval: String(billingCycle).toUpperCase(),
      }),
      cache: "no-store",
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result?.success === false || result?.error) {
      const message = Array.isArray(result?.message) ? result.message.join(", ") : result?.message || result?.error;
      return { success: false, status: response.status, message: message || "Could not start subscription checkout." };
    }
    prepared = { success: true, data: result?.data ?? result, message: result?.message };
  } catch {
    return { success: false, message: "Subscription checkout could not be reached." };
  }
  }
  if (!prepared?.success) return prepared;

  const preparedData = prepared?.data || {};
  const preparedSubscription = preparedData?.subscription || preparedData?.data?.subscription || {};
  const preparedLayers = [
    preparedData,
    preparedData?.data,
    preparedData?.payment,
    preparedData?.invoice,
    preparedData?.checkout,
    preparedSubscription,
  ].filter(Boolean);

  const rawDirectCheckout = preparedLayers
    .map((layer) =>
      layer?.checkoutUrl ||
      layer?.checkoutLink ||
      layer?.paymentUrl ||
      layer?.paymentLink ||
      layer?.authorization_url ||
      layer?.authorizationUrl ||
      layer?.checkout?.url ||
      null
    )
    .find(Boolean);
  let directCheckoutUrl = null;
  try {
    const parsedUrl = new globalThis.URL(rawDirectCheckout);
    if (parsedUrl.protocol === "https:") directCheckoutUrl = parsedUrl.toString();
  } catch {}

  const preparedReference = String(
    preparedLayers
      .map(
        (layer) =>
          layer?.reference ||
          layer?.paymentReference ||
          layer?.transactionReference ||
          layer?.id ||
          layer?._id
      )
      .find(Boolean) ||
      subscriptionId ||
      ""
  ).trim();

  const realInvoiceId = String(
    preparedLayers
      .map((layer) => layer?.invoiceId || layer?.invoice?.id || layer?.invoice?._id)
      .find(Boolean) || ""
  ).trim();
  let result;
  if (directCheckoutUrl) {
    result = {
      success: true,
      status: 200,
      data: preparedData,
      checkoutUrl: directCheckoutUrl,
      reference: preparedReference,
      message: prepared?.message || "Checkout ready.",
    };
  } else if (realInvoiceId) {
    result = await initializeGatewayPayment({
      invoiceId: realInvoiceId,
      amount,
      currency,
      method: paymentMethod,
    });
    if (!result?.success) return result;
    if (!result?.checkoutUrl) {
      return { success: false, status: 502, message: "The Nomba payment service did not return a checkout link." };
    }
    try {
      const parsedCheckout = new globalThis.URL(result.checkoutUrl);
      if (parsedCheckout.protocol !== "https:") throw new Error("Invalid checkout link.");
      result = { ...result, checkoutUrl: parsedCheckout.toString() };
    } catch {
      return { success: false, status: 502, message: "The payment service returned an invalid checkout link." };
    }
  } else {
    return {
      success: false,
      status: 502,
      data: preparedData,
      message: "The subscription was created, but no invoice ID or Nomba checkout link was returned.",
    };
  }

  if (organizationSetup) {
    const setupError = persistSetupCheckoutReference(result);
    if (setupError) return setupError;
  }

  const paymentId = String(
    preparedData?.subscriptionPayment?.id || preparedData?.payment?.id ||
    preparedData?.paymentId || preparedData?.id || preparedData?._id || ""
  ).trim();
  if (paymentId) {
    (await cookies()).set("pendingSubscriptionPaymentId", paymentId, {
      httpOnly: true, secure: process.env.NODE_ENV === "production",
      sameSite: "lax", path: "/", maxAge: 60 * 60 * 24,
    });
  }

  return result;
}

export async function fundWalletViaNombaWebhook({
  amount,
  currency = "NGN",
  walletId = "",
  invoiceId = "",
  paymentMethod = "BANK_TRANSFER",
} = {}) {
  const numAmount = Number(amount);
  if (!Number.isFinite(numAmount) || numAmount < 100) {
    return {
      success: false,
      status: 400,
      message: "Minimum deposit amount is 100.",
      checkoutUrl: null,
    };
  }

  const resolvedInvoiceId = String(invoiceId || walletId || "").trim();
  if (!resolvedInvoiceId) {
    return {
      success: false,
      status: 400,
      message: "A wallet funding invoice ID is required to initialize payment.",
      checkoutUrl: null,
    };
  }

  const initResult = await initializeGatewayPayment({
    invoiceId: resolvedInvoiceId,
    amount: numAmount,
    currency,
    method: paymentMethod,
  });

  return initResult;
}

const INVENTORY_CONDITION_ENUM = ["GOOD", "FAIR", "POOR", "NEEDS_REPAIR"];
const UTILITY_TYPE_ENUM = ["ELECTRICITY", "WATER", "GAS", "INTERNET", "OTHER"];

export async function createUnitInventoryItem(unitId, dto, revalidateTarget = "") {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) {
    return { success: false, message: "Please log in to add an inventory item." };
  }

  const cleanUnitId = String(unitId || "").trim();
  if (!cleanUnitId) {
    return { success: false, message: "Unit ID is required." };
  }

  const name = String(dto?.name || "").trim();
  if (!name) {
    return { success: false, message: "Item name is required." };
  }

  const rawQuantity =
    dto?.quantity !== undefined && dto?.quantity !== null && dto?.quantity !== ""
      ? Number(dto.quantity)
      : 1;
  if (!Number.isFinite(rawQuantity) || rawQuantity < 1) {
    return { success: false, message: "Quantity must be a number of at least 1." };
  }

  const condition = String(dto?.condition || "FAIR").trim().toUpperCase();
  if (!INVENTORY_CONDITION_ENUM.includes(condition)) {
    return {
      success: false,
      message: `Condition must be one of: ${INVENTORY_CONDITION_ENUM.join(", ")}.`,
    };
  }

  const hasValue =
    dto?.value !== undefined && dto?.value !== null && dto?.value !== "";
  const parsedValue = hasValue ? Number(dto.value) : undefined;
  if (hasValue && (!Number.isFinite(parsedValue) || parsedValue < 0)) {
    return { success: false, message: "Value must be a non-negative number." };
  }

  const notes = String(dto?.notes || "").trim();

  const payload = {
    name,
    quantity: Math.floor(rawQuantity),
    condition,
    ...(hasValue ? { value: parsedValue } : {}),
    ...(notes ? { notes } : {}),
  };

  try {
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/units/${encodeURIComponent(cleanUnitId)}/inventory`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
        cache: "no-store",
      }
    );
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result?.success === false || result?.error) {
      const message = Array.isArray(result?.message)
        ? result.message.join(", ")
        : result?.message || result?.error;
      return {
        success: false,
        message: message || `Failed to create inventory item (${response.status}).`,
      };
    }

    if (revalidateTarget) revalidatePath(revalidateTarget);
    const record = result?.data?.item || result?.data || result;
    return { success: true, data: record };
  } catch (err) {
    return {
      success: false,
      message: err?.message || "Failed to create inventory item.",
    };
  }
}

export async function updateUnitInventoryItem(
  unitId,
  itemId,
  dto,
  revalidateTarget = ""
) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) {
    return { success: false, message: "Please log in to update an inventory item." };
  }

  const cleanUnitId = String(unitId || "").trim();
  const cleanItemId = String(itemId || "").trim();
  if (!cleanItemId) {
    return { success: false, message: "Inventory item ID is required." };
  }

  const name = String(dto?.name || "").trim();
  if (!name) {
    return { success: false, message: "Item name is required." };
  }

  const rawQuantity =
    dto?.quantity !== undefined && dto?.quantity !== null && dto?.quantity !== ""
      ? Number(dto.quantity)
      : 1;
  if (!Number.isFinite(rawQuantity) || rawQuantity < 1) {
    return { success: false, message: "Quantity must be a number of at least 1." };
  }

  const condition = String(dto?.condition || "FAIR").trim().toUpperCase();
  if (!INVENTORY_CONDITION_ENUM.includes(condition)) {
    return {
      success: false,
      message: `Condition must be one of: ${INVENTORY_CONDITION_ENUM.join(", ")}.`,
    };
  }

  const hasValue =
    dto?.value !== undefined && dto?.value !== null && dto?.value !== "";
  const parsedValue = hasValue ? Number(dto.value) : undefined;
  if (hasValue && (!Number.isFinite(parsedValue) || parsedValue < 0)) {
    return { success: false, message: "Value must be a non-negative number." };
  }

  const notes = String(dto?.notes || "").trim();

  const payload = {
    name,
    quantity: Math.floor(rawQuantity),
    condition,
    ...(hasValue ? { value: parsedValue } : {}),
    ...(notes ? { notes } : {}),
  };

  const fetchOptions = {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
    cache: "no-store",
  };

  try {
    const nestedUrl = cleanUnitId
      ? `https://services.xpacy.com/api/v1/units/${encodeURIComponent(cleanUnitId)}/inventory/${encodeURIComponent(cleanItemId)}`
      : "";
    const flatUrl = `https://services.xpacy.com/api/v1/inventory/${encodeURIComponent(cleanItemId)}`;

    let response = await safeFetch(nestedUrl || flatUrl, fetchOptions);
    if (nestedUrl && (response.status === 404 || response.status === 405)) {
      response = await safeFetch(flatUrl, fetchOptions);
    }

    const result = await response.json().catch(() => ({}));
    if (!response.ok || result?.success === false || result?.error) {
      const message = Array.isArray(result?.message)
        ? result.message.join(", ")
        : result?.message || result?.error;
      return {
        success: false,
        message: message || `Failed to update inventory item (${response.status}).`,
      };
    }

    if (revalidateTarget) revalidatePath(revalidateTarget);
    const record = result?.data?.item || result?.data || result;
    return { success: true, data: record };
  } catch (err) {
    return {
      success: false,
      message: err?.message || "Failed to update inventory item.",
    };
  }
}

export async function deleteUnitInventoryItem(
  unitId,
  itemId,
  revalidateTarget = ""
) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) {
    return { success: false, message: "Please log in to delete an inventory item." };
  }

  const cleanUnitId = String(unitId || "").trim();
  const cleanItemId = String(itemId || "").trim();
  if (!cleanItemId) {
    return { success: false, message: "Inventory item ID is required." };
  }

  const fetchOptions = {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    cache: "no-store",
  };

  try {
    const nestedUrl = cleanUnitId
      ? `https://services.xpacy.com/api/v1/units/${encodeURIComponent(cleanUnitId)}/inventory/${encodeURIComponent(cleanItemId)}`
      : "";
    const flatUrl = `https://services.xpacy.com/api/v1/inventory/${encodeURIComponent(cleanItemId)}`;

    let response = await safeFetch(nestedUrl || flatUrl, fetchOptions);
    if (nestedUrl && (response.status === 404 || response.status === 405)) {
      response = await safeFetch(flatUrl, fetchOptions);
    }

    const result = await response.json().catch(() => ({}));
    if (!response.ok || result?.success === false || result?.error) {
      const message = Array.isArray(result?.message)
        ? result.message.join(", ")
        : result?.message || result?.error;
      return {
        success: false,
        message: message || `Failed to delete inventory item (${response.status}).`,
      };
    }

    if (revalidateTarget) revalidatePath(revalidateTarget);
    return { success: true };
  } catch (err) {
    return {
      success: false,
      message: err?.message || "Failed to delete inventory item.",
    };
  }
}

export async function fetchUnitUtilityReadingsAction(unitId, options = {}) {
  try {
    const readings = await getUnitUtilityReadings(unitId, options);
    return { success: true, readings: Array.isArray(readings) ? readings : [] };
  } catch (err) {
    return {
      success: false,
      message: err?.message || "Failed to load utility readings.",
      readings: [],
    };
  }
}

export async function createUnitUtilityReading(unitId, dto, revalidateTarget = "") {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) {
    return { success: false, message: "Please log in to record a utility reading." };
  }

  const cleanUnitId = String(unitId || "").trim();
  if (!cleanUnitId) {
    return { success: false, message: "Unit ID is required." };
  }

  const utilityType = String(dto?.utilityType || "").trim().toUpperCase();
  if (!UTILITY_TYPE_ENUM.includes(utilityType)) {
    return {
      success: false,
      message: `Utility type must be one of: ${UTILITY_TYPE_ENUM.join(", ")}.`,
    };
  }

  const hasReading =
    dto?.reading !== undefined && dto?.reading !== null && dto?.reading !== "";
  const reading = hasReading ? Number(dto.reading) : NaN;
  if (!Number.isFinite(reading)) {
    return { success: false, message: "A valid numeric meter reading is required." };
  }

  const readAt = String(dto?.readAt || "").trim();
  if (!readAt) {
    return { success: false, message: "Read date is required." };
  }

  const notes = String(dto?.notes || "").trim();

  const payload = {
    utilityType,
    reading,
    readAt,
    ...(notes ? { notes } : {}),
  };

  try {
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/units/${encodeURIComponent(cleanUnitId)}/utility-readings`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
        cache: "no-store",
      }
    );
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result?.success === false || result?.error) {
      const message = Array.isArray(result?.message)
        ? result.message.join(", ")
        : result?.message || result?.error;
      return {
        success: false,
        message: message || `Failed to record utility reading (${response.status}).`,
      };
    }

    if (revalidateTarget) revalidatePath(revalidateTarget);
    const record = result?.data?.reading || result?.data || result;
    return { success: true, data: record };
  } catch (err) {
    return {
      success: false,
      message: err?.message || "Failed to record utility reading.",
    };
  }
}

export async function deleteUnitUtilityReading(
  unitId,
  readingId,
  revalidateTarget = ""
) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) {
    return { success: false, message: "Please log in to delete a utility reading." };
  }

  const cleanUnitId = String(unitId || "").trim();
  const cleanReadingId = String(readingId || "").trim();
  if (!cleanReadingId) {
    return { success: false, message: "Utility reading ID is required." };
  }

  const fetchOptions = {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    cache: "no-store",
  };

  try {
    const nestedUrl = cleanUnitId
      ? `https://services.xpacy.com/api/v1/units/${encodeURIComponent(cleanUnitId)}/utility-readings/${encodeURIComponent(cleanReadingId)}`
      : "";
    const flatUrl = `https://services.xpacy.com/api/v1/utility-readings/${encodeURIComponent(cleanReadingId)}`;

    let response = await safeFetch(nestedUrl || flatUrl, fetchOptions);
    if (nestedUrl && (response.status === 404 || response.status === 405)) {
      response = await safeFetch(flatUrl, fetchOptions);
    }

    const result = await response.json().catch(() => ({}));
    if (!response.ok || result?.success === false || result?.error) {
      const message = Array.isArray(result?.message)
        ? result.message.join(", ")
        : result?.message || result?.error;
      return {
        success: false,
        message: message || `Failed to delete utility reading (${response.status}).`,
      };
    }

    if (revalidateTarget) revalidatePath(revalidateTarget);
    return { success: true };
  } catch (err) {
    return {
      success: false,
      message: err?.message || "Failed to delete utility reading.",
    };
  }
}

export async function createUnitBlockedDate(
  unitId,
  dto,
  revalidateTarget = ""
) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) {
    return { success: false, message: "Please log in to reserve dates." };
  }

  const cleanUnitId = String(unitId || "").trim();
  if (!cleanUnitId) {
    return { success: false, message: "Unit ID is required." };
  }

  const startDate = String(dto?.startDate || "").trim();
  const endDate = String(dto?.endDate || "").trim();
  const reason = String(dto?.reason || "").trim();

  if (!startDate) {
    return { success: false, message: "Start date is required." };
  }
  if (!endDate) {
    return { success: false, message: "End date is required." };
  }

  const startMs = new Date(`${startDate}T00:00:00Z`).getTime();
  const endMs = new Date(`${endDate}T00:00:00Z`).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
    return { success: false, message: "Please enter valid dates." };
  }
  if (endMs <= startMs) {
    return {
      success: false,
      message: "End date must be after start date.",
    };
  }

  const payload = {
    startDate,
    endDate,
    ...(reason ? { reason } : {}),
  };

  try {
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/units/${encodeURIComponent(cleanUnitId)}/blocked-dates`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
        cache: "no-store",
      }
    );

    const result = await response.json().catch(() => ({}));
    if (!response.ok || result?.success === false || result?.error) {
      const message = Array.isArray(result?.message)
        ? result.message.join(", ")
        : result?.message || result?.error;
      return {
        success: false,
        message: message || `Failed to reserve dates (${response.status}).`,
      };
    }

    if (revalidateTarget) revalidatePath(revalidateTarget);
    revalidatePath("/listings");
    const record = result?.data?.blockedDate || result?.data || result;
    return { success: true, data: record };
  } catch (err) {
    return {
      success: false,
      message: err?.message || "Failed to reserve dates.",
    };
  }
}

export async function fetchUnitBlockedDatesAction(unitId, options = {}) {
  try {
    const blockedDates = await getUnitBlockedDates(unitId, options);
    return {
      success: true,
      blockedDates: Array.isArray(blockedDates) ? blockedDates : [],
    };
  } catch (err) {
    return {
      success: false,
      message: err?.message || "Failed to load booked dates.",
      blockedDates: [],
    };
  }
}

export async function deleteUnitBlockedDate(
  unitId,
  blockedDateId,
  revalidateTarget = ""
) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) {
    return { success: false, message: "Please log in to remove blocked dates." };
  }

  const cleanUnitId = String(unitId || "").trim();
  const cleanId = String(blockedDateId || "").trim();
  if (!cleanId) {
    return { success: false, message: "Blocked date ID is required." };
  }

  const fetchOptions = {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    cache: "no-store",
  };

  try {
    const nestedUrl = cleanUnitId
      ? `https://services.xpacy.com/api/v1/units/${encodeURIComponent(cleanUnitId)}/blocked-dates/${encodeURIComponent(cleanId)}`
      : "";
    const flatUrl = `https://services.xpacy.com/api/v1/blocked-dates/${encodeURIComponent(cleanId)}`;

    let response = await safeFetch(nestedUrl || flatUrl, fetchOptions);
    if (nestedUrl && (response.status === 404 || response.status === 405)) {
      response = await safeFetch(flatUrl, fetchOptions);
    }

    const result = await response.json().catch(() => ({}));
    if (!response.ok || result?.success === false || result?.error) {
      const message = Array.isArray(result?.message)
        ? result.message.join(", ")
        : result?.message || result?.error;
      return {
        success: false,
        message: message || `Failed to remove blocked dates (${response.status}).`,
      };
    }

    if (revalidateTarget) revalidatePath(revalidateTarget);
    revalidatePath("/listings");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      message: err?.message || "Failed to remove blocked dates.",
    };
  }
}

export async function createUnitReview(unitId, dto, revalidateTarget = "") {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) {
    return { success: false, message: "Please log in to submit a review." };
  }

  const cleanUnitId = String(unitId || "").trim();
  if (!cleanUnitId) {
    return { success: false, message: "Unit ID is required." };
  }

  const rating = Number(dto?.rating);
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    return { success: false, message: "Rating must be between 1 and 5." };
  }

  const bookingId = String(dto?.bookingId || "").trim();
  const comment = String(dto?.comment || "").trim();

  const payload = {
    ...(bookingId ? { bookingId } : {}),
    rating: Math.round(rating),
    ...(comment ? { comment } : {}),
  };

  try {
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/units/${encodeURIComponent(cleanUnitId)}/reviews`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
        cache: "no-store",
      }
    );

    const result = await response.json().catch(() => ({}));
    if (!response.ok || result?.success === false || result?.error) {
      const message = Array.isArray(result?.message)
        ? result.message.join(", ")
        : result?.message || result?.error;
      return {
        success: false,
        message: message || `Failed to submit review (${response.status}).`,
      };
    }

    if (revalidateTarget) revalidatePath(revalidateTarget);
    const record = result?.data?.review || result?.data || result;
    return { success: true, data: record };
  } catch (err) {
    return {
      success: false,
      message: err?.message || "Failed to submit review.",
    };
  }
}

export async function updateReview(reviewId, dto, revalidateTarget = "") {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) {
    return { success: false, message: "Please log in to update a review." };
  }

  const cleanReviewId = String(reviewId || "").trim();
  if (!cleanReviewId) {
    return { success: false, message: "Review ID is required." };
  }

  const payload = {};
  if (dto?.rating !== undefined && dto?.rating !== null && dto?.rating !== "") {
    const rating = Number(dto.rating);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return { success: false, message: "Rating must be between 1 and 5." };
    }
    payload.rating = Math.round(rating);
  }
  if (dto?.comment !== undefined) {
    payload.comment = String(dto.comment || "").trim();
  }

  try {
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/reviews/${encodeURIComponent(cleanReviewId)}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
        cache: "no-store",
      }
    );

    const result = await response.json().catch(() => ({}));
    if (!response.ok || result?.success === false || result?.error) {
      const message = Array.isArray(result?.message)
        ? result.message.join(", ")
        : result?.message || result?.error;
      return {
        success: false,
        message: message || `Failed to update review (${response.status}).`,
      };
    }

    if (revalidateTarget) revalidatePath(revalidateTarget);
    const record = result?.data?.review || result?.data || result;
    return { success: true, data: record };
  } catch (err) {
    return {
      success: false,
      message: err?.message || "Failed to update review.",
    };
  }
}

export async function deleteReview(reviewId, revalidateTarget = "") {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) {
    return { success: false, message: "Please log in to delete a review." };
  }

  const cleanReviewId = String(reviewId || "").trim();
  if (!cleanReviewId) {
    return { success: false, message: "Review ID is required." };
  }

  try {
    const response = await safeFetch(
      `https://services.xpacy.com/api/v1/reviews/${encodeURIComponent(cleanReviewId)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        cache: "no-store",
      }
    );

    const result = await response.json().catch(() => ({}));
    if (!response.ok || result?.success === false || result?.error) {
      const message = Array.isArray(result?.message)
        ? result.message.join(", ")
        : result?.message || result?.error;
      return {
        success: false,
        message: message || `Failed to delete review (${response.status}).`,
      };
    }

    if (revalidateTarget) revalidatePath(revalidateTarget);
    return { success: true };
  } catch (err) {
    return {
      success: false,
      message: err?.message || "Failed to delete review.",
    };
  }
}

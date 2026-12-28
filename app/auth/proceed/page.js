import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
    getAllOrganization,
    getOrganizationMembers,
    getOrganizationSubscription,
    getUserOverview,
    getUserProfile,
} from "@/app/_lib/data-services";
import { normalizeUserOverview } from "@/app/_lib/dashboard-properties";
import { findCurrentUserOrganizationRole } from "@/app/_lib/organization-members";
import { parseUserFlags } from "@/app/_lib/role-routing";
import { toDataServiceError } from "@/app/_lib/api-error";
import ProceedSelection from "./ProceedSelection";
import { hasActiveAccountSubscription } from "@/app/_lib/organization-creation";

const getOrganizations = (response) => {
    const candidates = [
        response,
        response?.data,
        response?.organizations,
        response?.docs,
        response?.results,
        response?.items,
        response?.list,
        response?.data?.organizations,
        response?.data?.docs,
        response?.data?.results,
        response?.data?.items,
        response?.data?.list,
        response?.data?.data,
    ];
    return candidates.find(Array.isArray) || [];
};

const normalizeRoleValue = (value) =>
    String(value || "")
        .trim()
        .toLowerCase()
        .replace(/[\s_-]/g, "");

export default async function ProceedPage({ searchParams }) {
    const params = await searchParams;
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;
    const role =
        cookieStore.get("userRole")?.value ||
        (typeof params?.role === "string" ? params.role.trim() : "");
    const cookieUserFlags = parseUserFlags(cookieStore.get("userFlags")?.value);
    const cookieUserId = cookieStore.get("userId")?.value;
    const cookieEmail = cookieStore.get("userEmail")?.value;

    if (!token || !role) redirect("/auth/log-in");

    const normalizedRole = normalizeRoleValue(role);
    if (["admin", "administrator", "superadmin", "superadministrator"].includes(normalizedRole)) {
        redirect("/dashboard/admin");
    }

    const overviewRaw = await getUserOverview().catch(() => null);
    console.log("overviewRaw", overviewRaw)
    const overview = normalizeUserOverview(overviewRaw);
    const hasLiveFlags = Boolean(
        overviewRaw &&
            typeof overviewRaw === "object" &&
            (overviewRaw.flags || overviewRaw?.value?.flags || overviewRaw?.data?.flags)
    );
    const effectiveFlags = hasLiveFlags
        ? overview.flags
        : {
              isTenant: Boolean(cookieUserFlags?.isTenant),
              isPropertyOwner: Boolean(cookieUserFlags?.isPropertyOwner),
              isManager: Boolean(cookieUserFlags?.isManager),
              isOrgOwner: Boolean(cookieUserFlags?.isOrgOwner),
          };
    const hasAnyRoleFlag = Boolean(
        effectiveFlags.isTenant ||
            effectiveFlags.isPropertyOwner ||
            effectiveFlags.isManager ||
            effectiveFlags.isOrgOwner
    );

    let currentUserId = String(cookieUserId || "").trim();
    let currentUserEmail = String(cookieEmail || "").trim().toLowerCase();
    let currentUserName = "";

    if (!currentUserId || !currentUserEmail) {
        const profileRaw = await getUserProfile().catch(() => null);
        const profile =
            profileRaw?.user ??
            profileRaw?.data?.user ??
            profileRaw?.data ??
            profileRaw ??
            null;
        if (profile && typeof profile === "object") {
            if (!currentUserId) {
                currentUserId = String(
                    profile.id || profile._id || profile.userId || ""
                ).trim();
            }
            if (!currentUserEmail) {
                currentUserEmail = String(profile.email || "")
                    .trim()
                    .toLowerCase();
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

    const baseRequiresSubscriptionCheck =
        ["owner", "organizationowner", "orgowner"].includes(normalizedRole) ||
        Boolean(effectiveFlags.isOrgOwner);

    let organizations = [];
    let listedOrganizations = [];
    let loadError = "";

    try {
        const orgsResponse = await getAllOrganization();
        organizations = getOrganizations(orgsResponse);

        listedOrganizations = await Promise.all(
            organizations.map(async (item) => {
                const orgId = String(
                    item?.id ||
                        item?._id ||
                        item?.organizationId ||
                        item?.organization_id ||
                        ""
                ).trim();

                const members = orgId
                    ? await getOrganizationMembers(orgId).catch(() => [])
                    : [];

                const matchedMemberRole = findCurrentUserOrganizationRole(
                    members,
                    {
                        userId: currentUserId,
                        email: currentUserEmail,
                        fullName: currentUserName,
                    }
                );

                const organizationRole =
                    matchedMemberRole ||
                    item?.organizationRole ||
                    item?.role ||
                    role;

                const normalizedOrgRole = normalizeRoleValue(organizationRole);
                const orgRequiresSubscriptionCheck = matchedMemberRole
                    ? ["owner", "organizationowner", "orgowner"].includes(
                          normalizedOrgRole
                      )
                    : ["owner", "organizationowner", "orgowner"].includes(
                          normalizedOrgRole
                      ) || baseRequiresSubscriptionCheck;

                const orgSubscription =
                    orgRequiresSubscriptionCheck && orgId
                        ? await getOrganizationSubscription(orgId, item).catch(() => ({
                              data: null,
                              plan: null,
                              status: "NONE",
                              isActive: false,
                              isExpired: false,
                              endDate: null,
                          }))
                        : null;

                return {
                    ...item,
                    id: orgId || item.id,
                    name: item.name,
                    members,
                    organizationRole,
                    requiresSubscriptionCheck: orgRequiresSubscriptionCheck,
                    subscription: orgSubscription,
                };
            })
        );
    } catch (error) {
        organizations = [];
        listedOrganizations = [];
        loadError = toDataServiceError(error, "Unable to load organizations").message;
    }

    const hasActiveSubscription = await hasActiveAccountSubscription();

    return (
        <ProceedSelection
            canCreateOrganization={hasActiveSubscription}
            hasActiveSubscription={hasActiveSubscription}
            organizations={listedOrganizations}
            role={role}
            userFlags={effectiveFlags}
            userCounts={overview.counts}
            hasAnyRoleFlag={hasAnyRoleFlag}
            currentUserId={currentUserId}
            currentUserEmail={currentUserEmail}
            returnTo={typeof params?.returnTo === "string" ? params.returnTo : ""}
            errorMessage={loadError}
        />
    );
}

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
    getAllOrganization,
    getOrganizationSubscription,
} from "@/app/_lib/data-services";
import { parseUserFlags } from "@/app/_lib/role-routing";
import { toDataServiceError } from "@/app/_lib/api-error";
import ProceedSelection from "./ProceedSelection";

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

export default async function ProceedPage({ searchParams }) {
    const params = await searchParams;
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;
    const role =
        cookieStore.get("userRole")?.value ||
        (typeof params?.role === "string" ? params.role.trim() : "");
    const userFlags = parseUserFlags(cookieStore.get("userFlags")?.value);
    const cookieUserId = cookieStore.get("userId")?.value;
    const cookieEmail = cookieStore.get("userEmail")?.value;

    if (!token || !role) redirect("/auth/log-in");

    const normalizedRole = String(role).toLowerCase().replace(/[\s_-]/g, "");
    if (["admin", "administrator", "superadmin", "superadministrator"].includes(normalizedRole)) {
        redirect("/dashboard/admin");
    }

    const requiresSubscriptionCheck =
        ["owner", "organizationowner", "orgowner"].includes(normalizedRole) ||
        Boolean(userFlags?.isOrgOwner);

    let organizations = [];
    let listedOrganizations = [];
    let loadError = "";
    const currentUserId = String(cookieUserId || "").trim();
    const currentUserEmail = String(cookieEmail || "").trim().toLowerCase();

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

                const orgSubscription =
                    requiresSubscriptionCheck && orgId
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
                    organizationRole: role,
                    requiresSubscriptionCheck,
                    subscription: orgSubscription,
                };
            })
        );

    } catch (error) {
        organizations = [];
        listedOrganizations = [];
        loadError = toDataServiceError(error, "Unable to load organizations").message;
    }
    for(const o of listedOrganizations){
        console.log(listedOrganizations[o])
    }
    return (
        <ProceedSelection
            organizations={listedOrganizations}
            role={role}
            currentUserId={currentUserId}
            currentUserEmail={currentUserEmail}
            returnTo={typeof params?.returnTo === "string" ? params.returnTo : ""}
            errorMessage={loadError}
        />
    );
}
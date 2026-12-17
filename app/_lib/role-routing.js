const normalizeRole = (role) => String(role || "").trim().toLowerCase().replace(/[\s_-]/g, "");

const dashboardRoleByUserRole = {
    user: "user",
    tenant: "user",
    admin: "admin",
    administrator: "admin",
    superadmin: "admin",
    superadministrator: "admin",
    propertyowner: "property-owner",
    organizationadmin: "property-owner",
    organizationadministrator: "property-owner",
    orgadmin: "property-owner",
    propertymanager: "property-manager",
    facilitymanager: "facility-manager",
    owner: "facility-manager",
    organizationowner: "facility-manager",
    orgowner: "facility-manager",
};

const dashboardRoleByOrganizationRole = {
    facilitymanager: "facility-manager",
    propertymanager: "property-manager",
    propertyowner: "property-owner",
    organizationadmin: "property-owner",
    organizationadministrator: "property-owner",
    organizationowner: "facility-manager",
    orgowner: "facility-manager",
    orgadmin: "property-owner",
    owner: "facility-manager",
    admin: "property-owner",
    tenant: "user",
};

export function parseUserFlags(flagsInput) {
    if (!flagsInput) return null;
    if (typeof flagsInput === "object" && !Array.isArray(flagsInput)) {
        return {
            isTenant: Boolean(flagsInput.isTenant),
            isPropertyOwner: Boolean(flagsInput.isPropertyOwner),
            isManager: Boolean(flagsInput.isManager),
            isOrgOwner: Boolean(flagsInput.isOrgOwner),
        };
    }
    if (typeof flagsInput === "string") {
        try {
            const parsed = JSON.parse(flagsInput);
            if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
                return {
                    isTenant: Boolean(parsed.isTenant),
                    isPropertyOwner: Boolean(parsed.isPropertyOwner),
                    isManager: Boolean(parsed.isManager),
                    isOrgOwner: Boolean(parsed.isOrgOwner),
                };
            }
        } catch {
            return null;
        }
    }
    return null;
}

export function getDashboardRoleFromFlags(flagsInput) {
    const flags = parseUserFlags(flagsInput);
    if (!flags) return null;
    if (flags.isOrgOwner) return "facility-manager";
    if (flags.isManager) return "property-manager";
    if (flags.isPropertyOwner) return "property-owner";
    if (flags.isTenant) return "user";
    return null;
}

export function getDashboardRole(userRole, organizationRole, userFlags) {
    const normalizedUserRole = normalizeRole(userRole);
    const baseDashboardRole = dashboardRoleByUserRole[normalizedUserRole];
    if (baseDashboardRole === "admin") return baseDashboardRole;

    const orgDashboardRole = dashboardRoleByOrganizationRole[normalizeRole(organizationRole)];
    if (orgDashboardRole) return orgDashboardRole;

    if (!baseDashboardRole || baseDashboardRole === "user") {
        const flagDashboardRole = getDashboardRoleFromFlags(userFlags);
        if (flagDashboardRole) return flagDashboardRole;
    }

    return baseDashboardRole || null;
}

export function getDashboardPath(role) {
    const paths = {
        user: "/dashboard/user",
        admin: "/dashboard/admin",
        "property-owner": "/dashboard/property-owner",
        "property-manager": "/dashboard/property-manager",
        "facility-manager": "/dashboard/facility-manager",
    };
    return paths[role] || paths.user;
}

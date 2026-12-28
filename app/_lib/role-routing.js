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
    user: "user",
};

const proceedRoleConfigs = {
    "facility-manager": {
        key: "facility-manager",
        dashboardRole: "facility-manager",
        flagKey: "isOrgOwner",
        orgRoleValue: "organizationowner",
        label: "Organization Owner",
        dashboardLabel: "Facility Manager Dashboard",
        path: "/dashboard/facility-manager",
    },
    "property-manager": {
        key: "property-manager",
        dashboardRole: "property-manager",
        flagKey: "isManager",
        orgRoleValue: "property-manager",
        label: "Property Manager",
        dashboardLabel: "Property Manager Dashboard",
        path: "/dashboard/property-manager",
    },
    "property-owner": {
        key: "property-owner",
        dashboardRole: "property-owner",
        flagKey: "isPropertyOwner",
        orgRoleValue: "property-owner",
        label: "Property Owner",
        dashboardLabel: "Property Owner Dashboard",
        path: "/dashboard/property-owner",
    },
    tenant: {
        key: "tenant",
        dashboardRole: "user",
        flagKey: "isTenant",
        orgRoleValue: "tenant",
        label: "Tenant",
        dashboardLabel: "User Dashboard",
        path: "/dashboard/user",
    },
    user: {
        key: "user",
        dashboardRole: "user",
        flagKey: null,
        orgRoleValue: "user",
        label: "Personal User",
        dashboardLabel: "User Dashboard",
        path: "/dashboard/user",
    },
};

const proceedRoleAliases = {
    "facility-manager": "facility-manager",
    facilitymanager: "facility-manager",
    orgowner: "facility-manager",
    organizationowner: "facility-manager",
    owner: "facility-manager",
    "property-manager": "property-manager",
    propertymanager: "property-manager",
    manager: "property-manager",
    "property-owner": "property-owner",
    propertyowner: "property-owner",
    organizationadmin: "property-owner",
    orgadmin: "property-owner",
    admin: "property-owner",
    tenant: "tenant",
    user: "user",
    standarduser: "user",
    personal: "user",
};

export function resolveProceedRoleConfig(roleInput) {
    const normalized = normalizeRole(roleInput);
    const key = proceedRoleAliases[normalized];
    if (!key) return null;
    return { ...proceedRoleConfigs[key] };
}

export function getProceedRolesFromFlags(flagsInput, countsInput = {}) {
    const flags = parseUserFlags(flagsInput) || {
        isTenant: false,
        isPropertyOwner: false,
        isManager: false,
        isOrgOwner: false,
    };
    const owned = Number(countsInput?.owned || 0);
    const managed = Number(countsInput?.managed || 0);
    const rented = Number(countsInput?.rented || 0);

    const roles = [];

    if (flags.isOrgOwner) {
        roles.push({
            ...proceedRoleConfigs["facility-manager"],
            description: "Manage organizations, facilities, teams, and operations.",
            countLabel: null,
            isFallback: false,
        });
    }

    if (flags.isManager) {
        roles.push({
            ...proceedRoleConfigs["property-manager"],
            description: "Oversee managed properties, tenants, leases, and maintenance.",
            countLabel: managed > 0 ? `${managed} managed` : null,
            isFallback: false,
        });
    }

    if (flags.isPropertyOwner) {
        roles.push({
            ...proceedRoleConfigs["property-owner"],
            description: "Track owned properties, occupancy, bookings, and statements.",
            countLabel: owned > 0 ? `${owned} owned` : null,
            isFallback: false,
        });
    }

    if (flags.isTenant) {
        roles.push({
            ...proceedRoleConfigs.tenant,
            description: "View your rented units, leases, bookings, and service requests.",
            countLabel: rented > 0 ? `${rented} rented` : null,
            isFallback: false,
        });
    } else {
        roles.push({
            ...proceedRoleConfigs.user,
            description: "Access your personal bookings, saved listings, and account.",
            countLabel: null,
            isFallback: true,
        });
    }

    return roles;
}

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

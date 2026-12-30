import { Building2 } from "lucide-react";
import DataTable from "@/app/_components/DataTable";
import MobileOrganizationCard from "@/app/_components/MobileOrganizationCard";
import OrganizationOptionsMenu from "@/app/_components/OrganizationOptionsMenu";

function organizationId(organization) {
    return organization.id || organization._id || organization.organizationId;
}

function memberCount(organization) {
    return (
        organization.memberCount ??
        organization.membersCount ??
        organization._count?.memberships ??
        organization.members?.length
    );
}

function location(organization) {
    return (
        [organization.city, organization.state, organization.country]
            .filter(Boolean)
            .join(", ") || "—"
    );
}

export default function AdminOrganizationsList({
    organizations = [],
    basePath = "/dashboard/admin/organizations",
    allowDelete,
}) {
    const canDelete = allowDelete ?? basePath === "/dashboard/admin/organizations";

    const headers = [
        { heading: "Organization" },
        { heading: "Location" },
        { heading: "Email" },
        { heading: "Members", center: true },
        { heading: "", center: true },
    ];

    const renderRow = (organization, index) => {
        const id = organizationId(organization);
        return (
            <tr
                key={id || organization.name || index}
                className="border-b border-line text-sm text-slate-900 dark:text-white transition-colors last:border-0 hover:bg-soft/60 dark:hover:bg-white/5"
            >
                <td className="p-4">
                    <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-soft text-slate-900 dark:text-white">
                            <Building2 className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-900 dark:text-white">
                                {organization.name || "Unnamed organization"}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-300">
                                {organization.slug || id || ""}
                            </p>
                        </div>
                    </div>
                </td>
                <td className="p-4 text-slate-600 dark:text-slate-300">
                    {location(organization)}
                </td>
                <td className="p-4 text-slate-600 dark:text-slate-300">
                    {organization.email || "—"}
                </td>
                <td className="p-4 text-center font-mono text-slate-900 dark:text-white">
                    {memberCount(organization) ?? "—"}
                </td>
                <td className="p-4">
                    <div className="flex justify-end">
                        <OrganizationOptionsMenu
                            organization={organization}
                            basePath={basePath}
                            allowDelete={canDelete}
                        />
                    </div>
                </td>
            </tr>
        );
    };

    const renderMobileCard = (organization, index) => {
        const id = organizationId(organization);
        return (
            <MobileOrganizationCard
                key={id || organization.name || index}
                organization={organization}
                basePath={basePath}
                allowDelete={canDelete}
            />
        );
    };

    return (
        <DataTable
            headers={headers}
            data={organizations}
            renderRow={renderRow}
            renderMobileCard={renderMobileCard}
            emptyMessage="No organizations found."
            showPagination={false}
            className="p-0 border-none shadow-none"
        />
    );
}

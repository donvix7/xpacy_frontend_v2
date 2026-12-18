import Link from "next/link";
import { cookies } from "next/headers";
import { Building2, Plus } from "lucide-react";
import { getAllOrganization } from "@/app/_lib/data-services";
import EmptyState from "@/app/_components/EmptyState";
import OrganizationDetailsView from "./OrganizationDetailsView";

const getOrganizationList = (payload) => {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.organizations)) return payload.organizations;
    if (Array.isArray(payload?.data?.organizations)) return payload.data.organizations;
    if (Array.isArray(payload?.items)) return payload.items;
    if (Array.isArray(payload?.data)) return payload.data;
    return [];
};

export default async function Page() {
    const cookieStore = await cookies();
    let organizationId = String(
        cookieStore.get("organizationId")?.value ||
            cookieStore.get("organization_id")?.value ||
            ""
    ).trim();

    if (!organizationId) {
        const orgsPayload = await getAllOrganization().catch(() => []);
        const organizations = getOrganizationList(orgsPayload);
        const firstOrg = organizations[0] || null;
        organizationId = String(
            firstOrg?.id ||
                firstOrg?._id ||
                firstOrg?.organizationId ||
                firstOrg?.organization_id ||
                ""
        ).trim();
    }

    if (!organizationId) {
        return (
            <div className="space-y-6 p-2 sm:p-4">
                <EmptyState
                    icon={<Building2 className="h-10 w-10 text-primary" aria-hidden="true" />}
                    title="No active organization selected"
                    message="Select a workspace from the proceed page or create a new organization to view its details."
                />
                <div className="flex flex-wrap items-center justify-center gap-3">
                    <Link
                        href="/auth/proceed"
                        className="inline-flex items-center justify-center rounded-lg border border-line bg-card px-4 py-2.5 text-xs font-semibold text-ink transition-colors hover:bg-soft"
                    >
                        Select organization
                    </Link>
                    <Link
                        href="/admin/add-new-organization"
                        className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-white transition hover:opacity-90"
                    >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        Create organization
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <OrganizationDetailsView
            organizationId={organizationId}
            showBackLink={false}
        />
    );
}

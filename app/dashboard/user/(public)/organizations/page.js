import Link from "next/link";
import { Plus } from "lucide-react";
import { getAllOrganization } from "@/app/_lib/data-services";
import DashboardGridItem from "@/app/_components/DashboardGridItems";
import AdminOrganizationsList from "@/app/_components/AdminOrganizationsList";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import { getSettledErrorMessages } from "@/app/_lib/api-error";

const getOrganizationList = (payload) => {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.organizations)) return payload.organizations;
    if (Array.isArray(payload?.data?.organizations)) return payload.data.organizations;
    if (Array.isArray(payload?.items)) return payload.items;
    if (Array.isArray(payload?.data)) return payload.data;
    return [];
};

function getMemberCount(org) {
    return (
        org?._count?.memberships ??
        org?._count?.members ??
        org?.members?.length ??
        org?.memberCount ??
        org?.membersCount ??
        0
    );
}

export default async function Page() {
    const results = await Promise.allSettled([getAllOrganization()]);
    const dataErrorMessages = getSettledErrorMessages(results);
    const organizations = getOrganizationList(
        results[0].status === "fulfilled" ? results[0].value : []
    );

    // Hero stats
    const totalOrgs = organizations.length;
    const totalMembers = organizations.reduce(
        (sum, org) => sum + getMemberCount(org),
        0
    );
    const withEmail = organizations.filter((o) =>
        Boolean(o?.email || o?.contactEmail || o?.owner?.email)
    ).length;
    const countries = new Set(
        organizations
            .map(
                (o) =>
                    o?.country ||
                    o?.address?.country ||
                    o?.location?.country ||
                    null
            )
            .filter(Boolean)
    ).size;

    const heroStats = [
        {
            label: "Organizations",
            value: totalOrgs,
            hint: "Registered workspaces",
        },
        {
            label: "Members",
            value: totalMembers,
            hint: "Across all organizations",
        },
        {
            label: "Verified",
            value: withEmail,
            hint: "Contact on file",
        },
        {
            label: "Coverage",
            value: countries || 1,
            hint: "Regions represented",
        },
    ];

    const today = new Date().toLocaleDateString("en-NG", {
        weekday: "long",
        day: "numeric",
        month: "short",
        year: "numeric",
    });

    return (
        <div className="space-y-6 p-2">
            {dataErrorMessages.length > 0 ? (
                <DataErrorNotice messages={dataErrorMessages} />
            ) : null}

            {/* ---------- Hero summary ---------- */}
            <section className="relative overflow-hidden rounded-2xl border border-line bg-side text-side-ink">
                <div className="relative z-10 flex flex-col gap-6 p-5 sm:p-7">
                    <div className="flex flex-wrap items-start justify-between gap-5">
                        <div className="min-w-0">
                            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-side-mute">
                                Workspace console · {today}
                            </p>
                            <h1 className="mt-2 font-sans text-[26px] font-semibold leading-tight text-white sm:text-[30px]">
                                Organizations
                            </h1>
                            <p className="mt-2 max-w-xl text-[13.5px] leading-relaxed text-side-mute">
                                Manage your organizations, team members, and shared portfolios in one place.
                            </p>
                        </div>

                        
                    </div>

                    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {heroStats.map((stat) => (
                            <div
                                key={stat.label}
                                className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm sm:p-4"
                            >
                                <dt className="text-[11px] font-medium uppercase tracking-[0.12em] text-side-mute">
                                    {stat.label}
                                </dt>
                                <dd className="mt-1 text-[22px] font-semibold leading-none tracking-[-0.5px] text-white tabular-nums sm:text-[26px]">
                                    {typeof stat.value === "number"
                                        ? stat.value.toLocaleString()
                                        : stat.value}
                                </dd>
                                <p className="mt-1.5 truncate text-[11.5px] text-side-mute">
                                    {stat.hint}
                                </p>
                            </div>
                        ))}
                    </dl>

                    {organizations.length > 0 && (
                        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/10 pt-4">
                            <Link
                                href="/admin/add-new-organization"
                                className="inline-flex items-center gap-2 rounded-lg bg-white/95 px-4 py-2.5 text-[13px] font-semibold text-side transition-colors hover:bg-white"
                            >
                                <Plus className="h-4 w-4" aria-hidden="true" />
                                Create organization
                            </Link>
                        </div>
                    )}
                </div>
            </section>

            {/* ---------- Organizations List ---------- */}
            <DashboardGridItem title={`Organizations (${organizations.length})`}>
                <AdminOrganizationsList
                    organizations={organizations}
                    basePath="/dashboard/user/organizations"
                />
            </DashboardGridItem>
        </div>
    );
}

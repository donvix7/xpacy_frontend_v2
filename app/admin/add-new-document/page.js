import { Suspense } from "react";
import { cookies } from "next/headers";
import DocumentForm from "@/app/_components/DocumentForm";
import {
    getAllOrganization,
    getManagedProperties,
    getMyProperties,
} from "@/app/_lib/data-services";

export const metadata = {
    title: "Add New Document | Xpacy",
    description: "Upload or link a new property or organization document.",
};

function unwrapOrganizations(payload) {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.organizations)) return payload.organizations;
    if (Array.isArray(payload?.data?.organizations)) return payload.data.organizations;
    if (Array.isArray(payload?.data)) return payload.data;
    return [];
}

export default async function AddNewDocumentPage({ searchParams }) {
    const resolved = (await searchParams) || {};
    const cookieStore = await cookies();

    const rawPropertyId = resolved?.propertyId;
    const propertyId = Array.isArray(rawPropertyId)
        ? rawPropertyId[0]
        : rawPropertyId || "";

    const rawReturnTo = resolved?.returnTo;
    const returnTo = Array.isArray(rawReturnTo)
        ? rawReturnTo[0]
        : rawReturnTo || "";

    const rawOrgId = resolved?.organizationId || resolved?.orgId;
    const queryOrgId = Array.isArray(rawOrgId) ? rawOrgId[0] : rawOrgId || "";
    const cookieOrganizationId =
        cookieStore.get("organizationId")?.value ||
        cookieStore.get("organization_id")?.value ||
        "";
    const organizationId = String(queryOrgId || cookieOrganizationId || "").trim();

    const [ownedRes, managedRes, orgsRes] = await Promise.allSettled([
        getMyProperties().catch(() => []),
        getManagedProperties().catch(() => []),
        getAllOrganization().catch(() => []),
    ]);

    const unwrap = (r) =>
        r.status === "fulfilled" && Array.isArray(r.value) ? r.value : [];

    const seen = new Set();
    const properties = [...unwrap(ownedRes), ...unwrap(managedRes)].filter(
        (p) => {
            const key = p?.id || p?._id;
            if (!key) return false;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        }
    );

    const seenOrgIds = new Set();
    const organizations = unwrapOrganizations(
        orgsRes.status === "fulfilled" ? orgsRes.value : []
    ).filter((org) => {
        const key = String(org?.id || org?._id || "").trim();
        if (!key || seenOrgIds.has(key)) return false;
        seenOrgIds.add(key);
        return true;
    });

    return (
        <Suspense fallback={null}>
            <DocumentForm
                properties={properties}
                organizations={organizations}
                defaultPropertyId={typeof propertyId === "string" ? propertyId.trim() : ""}
                organizationId={organizationId}
                defaultReturnTo={returnTo}
            />
        </Suspense>
    );
}


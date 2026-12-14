import { redirect } from "next/navigation";

export default async function EditTenantRedirectPage({ params }) {
    const resolved = await params;
    const rawId = resolved?.id;
    const id = Array.isArray(rawId) ? rawId[0] : rawId;

    if (!id) {
        redirect("/dashboard/property-owner/tenants");
    }

    const targetId = id ? encodeURIComponent(id) : "";
    redirect(
        targetId
            ? `/dashboard/property-owner/tenants/${targetId}`
            : "/dashboard/property-owner/tenants"
    );
}

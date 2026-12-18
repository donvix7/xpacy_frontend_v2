import OrganizationDetailsView from "../OrganizationDetailsView";

export default async function Page({ params }) {
    const resolvedParams = await params;
    const rawId = resolvedParams?.id;
    const id = Array.isArray(rawId) ? rawId[0] : rawId;

    return <OrganizationDetailsView organizationId={id} showBackLink />;
}

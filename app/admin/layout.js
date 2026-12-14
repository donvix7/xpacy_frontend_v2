import { cookies, headers } from "next/headers";
import AppHeader from "@/app/_components/AppHeader";
import Footer from "@/app/_components/Footer";
import EmptyState from "@/app/_components/EmptyState";
import { getActiveOrganizationRole } from "@/app/_lib/data-services";
import { parseUserFlags } from "@/app/_lib/role-routing";
import { hasValidAuthToken } from "@/app/_lib/auth-guard";

function normalizeRole(role) {
  return String(role || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]/g, "");
}

const ALLOWED_MANAGEMENT_ROLES = new Set([
  "propertyowner",
  "owner",
  "organizationowner",
  "organizationadmin",
  "organizationadministrator",
  "orgowner",
  "orgadmin",
  "facilitymanager",
  "propertymanager",
  "admin",
  "administrator",
  "superadmin",
  "superadministrator",
]);

const GENERAL_AUTH_ADMIN_PREFIXES = [
  "/admin/fund-wallet",
  "/admin/add-new-organization",
  "/admin/add-new-booking",
];

export default async function AdminLayout({ children }) {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const pathname = headerStore.get("x-pathname") || "";
  const token = cookieStore.get("token")?.value;
  const hasValidToken = hasValidAuthToken(token);

  const userRole = normalizeRole(cookieStore.get("userRole")?.value);
  let organizationRole = normalizeRole(
    cookieStore.get("organizationRole")?.value
  );
  if (!organizationRole && hasValidToken) {
    organizationRole = normalizeRole(
      await getActiveOrganizationRole().catch(() => "")
    );
  }

  const flags = parseUserFlags(cookieStore.get("userFlags")?.value);
  const isOrgAdminCookie =
    cookieStore.get("organizationAdmin")?.value === "1";

  const isGeneralAuthRoute = GENERAL_AUTH_ADMIN_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );

  const isAllowedRole =
    isGeneralAuthRoute ||
    isOrgAdminCookie ||
    Boolean(flags?.isOrgOwner || flags?.isManager || flags?.isPropertyOwner) ||
    ALLOWED_MANAGEMENT_ROLES.has(userRole) ||
    ALLOWED_MANAGEMENT_ROLES.has(organizationRole);

  const hasAccess = hasValidToken && isAllowedRole;

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <main className="w-full max-w-7xl flex-1 mx-auto p-3 sm:p-6 lg:p-8 space-y-6">
        {hasAccess ? (
          children
        ) : (
          <EmptyState
            message={
              hasValidToken
                ? "Only property owners, property managers, facility managers, and administrators can access this page."
                : "Please log in to access this page."
            }
            cta={hasValidToken ? "Go to Dashboard" : "Log in"}
            link={hasValidToken ? "/dashboard" : "/auth/log-in"}
          />
        )}
      </main>
      <Footer />
    </div>
  );
}

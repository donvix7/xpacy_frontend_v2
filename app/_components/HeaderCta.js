import Link from "next/link";
import ProfileDisplay from "./ProfileDisplay";
import { cookies } from "next/headers";
import { getUserProfile } from "../_lib/data-services";
import { getDashboardRole } from "../_lib/role-routing";

const HeaderCta = async () => {
    const cookieStore = await cookies();
    const token = cookieStore.get("token");
    let userProfile = null;
    let adminProfile = null;

    if (token) {
        try {
            [userProfile, adminProfile] = await Promise.all([
                getUserProfile(token).catch(() => null),
            ]);
        } catch {
            userProfile = null;
            adminProfile = null;
        }
    }

    const role = adminProfile || userProfile;
    const dashboardRole = getDashboardRole(
        cookieStore.get("userRole")?.value || role?.role,
        cookieStore.get("organizationRole")?.value
    );

    if (token) {
        return <ProfileDisplay role={dashboardRole || role?.role || "user"} profile={role} />;
    }

    return (
        <div className="hidden lg:flex items-center gap-2">
            <Link
                href="/auth/log-in"
                className="inline-flex items-center rounded-full bg-[#0F223A] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#193354] dark:bg-white dark:text-[#0F223A] dark:hover:bg-white/90"
            >
                Sign in
            </Link>
        </div>
    );
};

export default HeaderCta;

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDashboardPath, getDashboardRole } from "@/app/_lib/role-routing";

export default async function DashboardIndexPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  if (!token) {
    redirect("/auth/log-in");
  }

  const userRole = cookieStore.get("userRole")?.value || "";
  const organizationRole = cookieStore.get("organizationRole")?.value || "";
  const userFlags = cookieStore.get("userFlags")?.value || "";

  const resolvedRole = getDashboardRole(userRole, organizationRole, userFlags) || "user";
  redirect(getDashboardPath(resolvedRole));
}

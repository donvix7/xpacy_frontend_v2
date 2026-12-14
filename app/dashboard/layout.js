import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { buildLoginRedirectPath, hasValidAuthToken } from "@/app/_lib/auth-guard";

export default async function DashboardLayout({ children }) {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const token = cookieStore.get("token")?.value;

  if (!hasValidAuthToken(token)) {
    const pathname = headerStore.get("x-pathname") || "/dashboard";
    redirect(buildLoginRedirectPath(pathname));
  }

  return children;
}

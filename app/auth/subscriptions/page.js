import { cookies } from "next/headers";
import OrganizationSubscriptionPlans from "@/app/_components/OrganizationSubscriptionPlans";
import AppHeader from "@/app/_components/AppHeader";
import SubscriptionVerification from "./verify/SubscriptionVerification";

function getSafeReturnTo(value) {
  return typeof value === "string" && (value.startsWith("/admin/add-new-organization") ||
    /^\/dashboard(?:\/[a-z-]+)*\/?$/.test(value))
    ? value
    : "/admin/add-new-organization";
}

export default async function SubscriptionsPage({ searchParams }) {
  const [params, cookieStore] = await Promise.all([searchParams, cookies()]);
  const selectedPlan = cookieStore.get("organizationSubscriptionPlan")?.value || "";
  const organizationId = String(
    (typeof params?.organizationId === "string" && params.organizationId.trim()) ||
      cookieStore.get("organizationId")?.value ||
      cookieStore.get("organization_id")?.value ||
      ""
  ).trim();
  const userId = String(cookieStore.get("userId")?.value || "").trim();
  const userEmail = String(cookieStore.get("userEmail")?.value || "").trim();

  return (
    <div className="">
      <AppHeader/>
      {cookieStore.get("pendingSubscriptionPaymentId")?.value && <SubscriptionVerification paymentId="" />}
<OrganizationSubscriptionPlans
    returnTo={getSafeReturnTo(params?.returnTo)}
    selectedPlan={selectedPlan}
    hasError={params?.error === "invalid-plan"}
    showBackToDashboard
    organizationId={organizationId}
    userId={userId}
    userEmail={userEmail}
    dashboardMode={["renew", "switch", "subscribe"].includes(params?.mode) ? params.mode : ""}
    requestedPlan={typeof params?.planId === "string" ? params.planId : ""}
    requestedInterval={typeof params?.interval === "string" ? params.interval : ""}
  />
    </div>
  
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function SubscriptionActions({ action = "subscribe", planId, organizationId, billingInterval, children }) {
  const pathname = usePathname();
  const params = new URLSearchParams({ mode: action, returnTo: pathname || "/dashboard" });
  if (organizationId) params.set("organizationId", organizationId);
  if (planId) params.set("planId", planId);
  if (billingInterval) params.set("interval", billingInterval);
  return (
    <Link href={`/auth/subscriptions?${params}`} className="inline-flex w-fit">
      {children?.type === "button"
        ? <span className={children.props.className}>{children.props.children}</span>
        : children}
    </Link>
  );
}

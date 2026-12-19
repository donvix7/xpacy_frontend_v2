import { getAccountSubscriptions } from "./data-services";

export async function hasActiveAccountSubscription() {
  let raw;
  try {
    raw = await getAccountSubscriptions();
  } catch {
    return false;
  }

  const candidates = [
    raw?.subscription,
    raw?.data?.subscription,
    raw?.data,
    raw,
    ...(Array.isArray(raw?.data) ? raw.data : []),
    ...(Array.isArray(raw?.subscriptions) ? raw.subscriptions : []),
    ...(Array.isArray(raw?.data?.subscriptions) ? raw.data.subscriptions : []),
  ];

  return candidates.some((subscription) => {
    const status = String(subscription?.status || subscription?.subscriptionStatus || "").trim().toUpperCase();
    if (!["ACTIVE", "TRIAL", "TRIALING"].includes(status)) return false;
    const endDate = subscription?.endDate || subscription?.expiresAt || subscription?.currentPeriodEnd;
    return !endDate || new Date(endDate).getTime() >= Date.now();
  });
}

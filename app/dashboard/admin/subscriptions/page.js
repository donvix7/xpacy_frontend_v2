import AdminSubscriptionPlans from "@/app/_components/AdminSubscriptionPlans";
import CreateSubscriptionPlanButton from "@/app/_components/CreateSubscriptionPlanButton";
import HeroBand from "@/app/_components/HeroBand";
import { getAllUsers, getSubscriptionPlans } from "@/app/_lib/data-services";
import DataErrorNotice from "@/app/_components/DataErrorNotice";
import { getSettledErrorMessages } from "@/app/_lib/api-error";

function unwrapPlans(result) {
  if (Array.isArray(result)) return result;
  return (
    result?.plans ||
    result?.items ||
    result?.results ||
    result?.data?.plans ||
    result?.data?.items ||
    result?.data?.results ||
    (Array.isArray(result?.data) ? result.data : []) ||
    []
  );
}

function isPlanActive(plan) {
  return (
    plan?.isActive !== false &&
    plan?.active !== false &&
    String(plan?.status || "ACTIVE").toLowerCase() !== "inactive"
  );
}

function formatPrice(amount, currency = "NGN") {
  const n = Number(amount);
  if (!Number.isFinite(n)) return "—";
  const upper = String(currency || "NGN").toUpperCase();
  const prefix = upper === "NGN" ? "₦" : `${upper} `;
  return `${prefix}${n.toLocaleString()}`;
}

export default async function Page({ searchParams }) {
  const resolvedParams = (await searchParams) || {};
  const openCreate = resolvedParams?.create === "1";

  const results = await Promise.allSettled([
    getSubscriptionPlans(),
    getAllUsers(),
  ]);
  const dataErrorMessages = getSettledErrorMessages([results[0]]);
  const rawPlans = unwrapPlans(
    results[0].status === "fulfilled" ? results[0].value : null
  );
  const plans = [...rawPlans].sort((a, b) => {
    const orderA = Number(a?.sortOrder ?? 0);
    const orderB = Number(b?.sortOrder ?? 0);
    if (orderA !== orderB) return orderA - orderB;
    const dateA = new Date(a?.createdAt || 0).getTime();
    const dateB = new Date(b?.createdAt || 0).getTime();
    return dateB - dateA;
  });

  const users =
    results[1].status === "fulfilled" && Array.isArray(results[1].value)
      ? results[1].value
      : [];

  // ---- Hero stats ----------------------------------------------------------
  const totalPlans = plans.length;
  const activePlans = plans.filter(isPlanActive).length;
  const inactivePlans = totalPlans - activePlans;
  const totalSubscribers = plans.reduce(
    (sum, p) => sum + Number(p?._count?.subscriptions ?? 0),
    0
  );

  const primaryCurrency =
    plans.find((p) => p?.currency)?.currency || "NGN";
  const monthlyPrices = plans
    .map((p) => Number(p?.monthlyPrice ?? p?.price ?? p?.priceMonthly))
    .filter((n) => Number.isFinite(n) && n > 0);
  const minPrice = monthlyPrices.length ? Math.min(...monthlyPrices) : null;
  const maxPrice = monthlyPrices.length ? Math.max(...monthlyPrices) : null;

  const priceRange =
    minPrice != null && maxPrice != null
      ? minPrice === maxPrice
        ? formatPrice(minPrice, primaryCurrency)
        : `${formatPrice(minPrice, primaryCurrency)} – ${formatPrice(maxPrice, primaryCurrency)}`
      : "—";

  const heroStats = [
    { label: "Plans", value: totalPlans, hint: "Configured tiers" },
    {
      label: "Active Plans",
      value: activePlans,
      hint: `${inactivePlans} inactive`,
    },
    {
      label: "Subscribers",
      value: totalSubscribers,
      hint: "Across all plans",
    },
    {
      label: "Monthly Range",
      value: priceRange,
      hint: "Monthly billing range",
    },
  ];

  const today = new Date().toLocaleDateString("en-NG", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="space-y-8 p-2">
      {dataErrorMessages.length > 0 ? (
        <DataErrorNotice messages={dataErrorMessages} />
      ) : null}

      <HeroBand
        tagline={`Admin console · ${today}`}
        title="Manage Subscriptions"
        description="Configure subscription tiers, multi-interval pricing, portfolio limits, and visibility — track active subscribers across every plan."
        actions={<CreateSubscriptionPlanButton />}
        stats={heroStats}
      />

      <AdminSubscriptionPlans
        plans={plans}
        users={users}
        defaultCreateOpen={openCreate}
      />
    </div>
  );
}

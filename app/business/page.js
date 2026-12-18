import Link from "next/link";
import { cookies } from "next/headers";
import {
  ArrowRight,
  Building2,
  CalendarDays,
  Check,
  FileSpreadsheet,
  KeyRound,
  ShieldCheck,
  Users,
  Wallet,
  Wrench,
} from "lucide-react";
import BusinessHeader from "./BusinessHeader";
import Footer from "@/app/_components/Footer";
import { getSubscriptionList } from "@/app/_lib/data-services";

export const metadata = {
  title: "Xpacy For Business | Property Management Software & Managed Services",
  description:
    "Run your properties on Xpacy or let our team manage bookings, tenants, repairs, and owner payouts for you.",
};

const PMS_FEATURES = [
  {
    icon: CalendarDays,
    title: "Bookings and calendar",
    description:
      "One calendar across every unit. Direct bookings, check-in reminders, cleaners and check-outs.",
  },
  {
    icon: Users,
    title: "Tenants and leases",
    description:
      "Screening, digital leases, rent reminders and renewal tracking.",
  },
  {
    icon: Wrench,
    title: "Maintenance",
    description:
      "Work orders, vendors and field staff, with before-and-after photos.",
  },
  {
    icon: Building2,
    title: "Owner portal",
    description:
      "Owners see statements, approve repairs and download reports on their own.",
  },
  {
    icon: Wallet,
    title: "Finance",
    description:
      "Invoices, automated rent receipts, payouts and clean records per property.",
  },
  {
    icon: ShieldCheck,
    title: "Team roles",
    description:
      "Give operations, finance and field staff only the access they need.",
  },
];

const MANAGEMENT_TIERS = [
  {
    title: "Full management",
    subtitle: "We handle everything",
    metrics: [
      { value: "15%", label: "shortlet" },
      { value: "10%", label: "annual rent" },
    ],
  },
  {
    title: "Co-management",
    subtitle: "You host, we operate",
    metrics: [
      { value: "12%", label: "shortlet" },
      { value: "8%", label: "annual rent" },
    ],
  },
  {
    title: "Listing only",
    subtitle: "You run it, we list it",
    metrics: [
      { value: "10%", label: "per booking" },
      { value: "7.5%", label: "tenant-paid" },
    ],
  },
];

const FALLBACK_PLANS = [
  {
    id: "starter",
    name: "Starter",
    subtitle: "Solo managers · up to 10 units",
    monthlyPrice: 25000,
    currency: "NGN",
    description: "Listings, bookings calendar, basic statements",
    popular: false,
  },
  {
    id: "growth",
    name: "Growth",
    subtitle: "Small companies · up to 50 units",
    monthlyPrice: 65000,
    currency: "NGN",
    description: "Everything plus leases, maintenance, owner portal, reports",
    popular: true,
  },
  {
    id: "pro",
    name: "Pro",
    subtitle: "Large portfolios · unlimited units",
    monthlyPrice: 150000,
    currency: "NGN",
    description: "Growth plus team roles, custom reports, priority support, API",
    popular: false,
  },
];

function extractPlanList(payload) {
  const candidates =
    payload?.data?.plans ||
    payload?.plans ||
    payload?.data ||
    payload;
  if (!Array.isArray(candidates)) return [];
  return candidates.filter((item) => item && typeof item === "object" && item.name);
}

function formatPlanPrice(amount, currency = "NGN") {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) return "Free";
  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: String(currency || "NGN").toUpperCase(),
      maximumFractionDigits: 0,
    }).format(num);
  } catch {
    return `₦${num.toLocaleString()}`;
  }
}

export default async function XpacyForBusinessPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  const plansResponse = await getSubscriptionList().catch(() => null);
  const livePlans = extractPlanList(plansResponse).sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
  );

  const displayPlans =
    livePlans.length > 0
      ? livePlans.map((plan, index) => {
          const limitParts = [];
          if (Number(plan?.maxProperties) > 0) {
            limitParts.push(
              `${plan.maxProperties} propert${plan.maxProperties === 1 ? "y" : "ies"}`
            );
          }
          if (Number(plan?.maxUnits) > 0) {
            limitParts.push(
              `up to ${plan.maxUnits} unit${plan.maxUnits === 1 ? "" : "s"}`
            );
          }

          const featureParts = [];
          if (Number(plan?.maxOrganizations) > 0) {
            featureParts.push(
              `${plan.maxOrganizations} organization${plan.maxOrganizations === 1 ? "" : "s"}`
            );
          }
          if (Number(plan?.maxProperties) > 0) {
            featureParts.push(
              `${plan.maxProperties} propert${plan.maxProperties === 1 ? "y" : "ies"}`
            );
          }
          if (Number(plan?.maxBuildings) > 0) {
            featureParts.push(
              `${plan.maxBuildings} building${plan.maxBuildings === 1 ? "" : "s"}`
            );
          }
          if (Number(plan?.maxUnits) > 0) {
            featureParts.push(
              `${plan.maxUnits} unit${plan.maxUnits === 1 ? "" : "s"}`
            );
          }

          const planType = String(plan?.planType || "").trim().toUpperCase();
          return {
            id: plan.id || plan._id || `plan-${index}`,
            name: plan.name,
            subtitle:
              limitParts.join(" · ") ||
              (planType ? `${planType.toLowerCase()} plan` : "Portfolio management plan"),
            monthlyPrice: Number(
              plan?.monthlyPrice ?? plan?.priceMonthly ?? plan?.price ?? 0
            ),
            currency: plan?.currency || "NGN",
            description:
              plan?.description ||
              (featureParts.length > 0
                ? `${featureParts.join(", ")}, priority customer support & analytics`
                : "Full platform access, priority customer support & analytics"),
            popular:
              planType === "PREMIUM" ||
              planType === "STANDARD" ||
              (livePlans.length >= 3 && index === 1),
          };
        })
      : FALLBACK_PLANS;

  const positivePrices = displayPlans
    .map((p) => Number(p.monthlyPrice))
    .filter((n) => Number.isFinite(n) && n > 0);
  const lowestPriceFormatted =
    positivePrices.length > 0
      ? formatPlanPrice(
          Math.min(...positivePrices),
          displayPlans[0]?.currency || "NGN"
        )
      : "₦25,000";

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <BusinessHeader isLoggedIn={Boolean(token)} />

      {/* 1. Dark Navy Hero + Two Persona Cards */}
      <section className="bg-[#0B1C31] pb-16 pt-12 text-white sm:pb-20 sm:pt-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-4">
            <h1 className="font-sans text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-[44px] lg:leading-[1.12]">
              Run your properties on Xpacy. Or let us run them for you.
            </h1>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              Bookings, tenants, repairs and money in one place. With guests from the Xpacy marketplace built in.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Persona 1: Property Managers */}
            <article className="flex flex-col justify-between rounded-2xl border border-white/15 bg-white p-6 text-[#0B1C31] shadow-xl dark:border-line dark:bg-card dark:text-ink sm:p-8">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8A6732] dark:text-[#C8A46B]">
                  For Property Managers
                </p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight">
                  I manage properties
                </h2>
                <ul className="mt-5 space-y-3 text-sm text-slate-600 dark:text-mute">
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0B1C31] dark:text-[#C8A46B]" aria-hidden="true" />
                    <span>Every unit, booking and tenant in one dashboard</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0B1C31] dark:text-[#C8A46B]" aria-hidden="true" />
                    <span>Owner statements generated automatically</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0B1C31] dark:text-[#C8A46B]" aria-hidden="true" />
                    <span>Your listings in front of Xpacy guests</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0B1C31] dark:text-[#C8A46B]" aria-hidden="true" />
                    <span>Monthly subscription from {lowestPriceFormatted}</span>
                  </li>
                </ul>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/auth/subscriptions"
                  className="inline-flex items-center justify-center rounded-full bg-[#0F223A] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#193354] dark:bg-white dark:text-[#0F223A]"
                >
                  Start free trial
                </Link>
                <Link
                  href="/auth/log-in"
                  className="inline-flex items-center justify-center rounded-full border border-slate-300 px-5 py-2.5 text-xs font-semibold text-[#0B1C31] transition hover:bg-slate-100 dark:border-line dark:text-ink dark:hover:bg-soft"
                >
                  Manager sign in
                </Link>
              </div>
            </article>

            {/* Persona 2: Property Owners */}
            <article className="flex flex-col justify-between rounded-2xl border border-white/15 bg-white p-6 text-[#0B1C31] shadow-xl dark:border-line dark:bg-card dark:text-ink sm:p-8">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8A6732] dark:text-[#C8A46B]">
                  For Property Owners
                </p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight">
                  I own property
                </h2>
                <ul className="mt-5 space-y-3 text-sm text-slate-600 dark:text-mute">
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0B1C31] dark:text-[#C8A46B]" aria-hidden="true" />
                    <span>List your property for free</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0B1C31] dark:text-[#C8A46B]" aria-hidden="true" />
                    <span>View earnings, bookings and repairs from anywhere</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0B1C31] dark:text-[#C8A46B]" aria-hidden="true" />
                    <span>Approve big expenses with one tap</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0B1C31] dark:text-[#C8A46B]" aria-hidden="true" />
                    <span>Run it yourself, invite your manager, or let Xpacy manage it</span>
                  </li>
                </ul>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/auth/sign-up"
                  className="inline-flex items-center justify-center rounded-full bg-[#0F223A] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#193354] dark:bg-white dark:text-[#0F223A]"
                >
                  List my property
                </Link>
                <Link
                  href="/auth/log-in"
                  className="inline-flex items-center justify-center rounded-full border border-slate-300 px-5 py-2.5 text-xs font-semibold text-[#0B1C31] transition hover:bg-slate-100 dark:border-line dark:text-ink dark:hover:bg-soft"
                >
                  Owner sign in
                </Link>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* 2. XPACY PMS Feature Grid & Product Showcase */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="max-w-2xl space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8A6732] dark:text-[#C8A46B]">
            XPACY PMS
          </p>
          <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Everything your portfolio needs, in one system
          </h2>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PMS_FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="rounded-2xl border border-line bg-card p-5 shadow-xs transition hover:border-[#C8A46B]/70"
              >
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-soft text-[#8A6732] dark:text-[#C8A46B]">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="text-sm font-bold text-ink">{feature.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-mute">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </div>

        {/* Interactive-look PMS Product Preview */}
        <div className="mt-8 overflow-hidden rounded-2xl border border-line bg-[#EFF2F6] p-6 dark:bg-soft/40 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              </div>
              <span className="text-xs font-semibold text-mute">
                Xpacy PMS · Portfolio Operations Overview
              </span>
            </div>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8A6732] hover:underline dark:text-[#E5C68E]"
            >
              <span>Open workspace</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Occupancy rate", value: "92%", note: "Across 18 active units" },
              { label: "Monthly payouts", value: "₦14.8M", note: "Settled to verified owners" },
              { label: "Open work orders", value: "4", note: "2 scheduled today" },
              { label: "Owner statements", value: "Auto-ready", note: "1-click PDF & CSV export", icon: FileSpreadsheet },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-line bg-card p-4 shadow-xs"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-mute">
                  {stat.label}
                </p>
                <p className="mt-1.5 text-xl font-extrabold text-ink">{stat.value}</p>
                <p className="mt-1 text-xs text-mute">{stat.note}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="rounded-xl border border-line bg-card p-4 lg:col-span-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-ink">Active unit schedule</p>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                  Live sync
                </span>
              </div>
              <div className="mt-3 divide-y divide-line text-xs">
                {[
                  { unit: "Lekki Phase 1 · Unit 4B", tag: "Shortlet check-in", time: "Today, 2:00 PM" },
                  { unit: "Victoria Island · Penthouse 2", tag: "Owner payout approved", time: "₦1,250,000" },
                  { unit: "Ikoyi Court · Unit 1A", tag: "AC servicing completed", time: "Verified photo" },
                ].map((row) => (
                  <div key={row.unit} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div>
                      <p className="font-semibold text-ink">{row.unit}</p>
                      <p className="text-mute">{row.tag}</p>
                    </div>
                    <span className="font-medium text-mute">{row.time}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-line bg-[#0B1C31] p-5 text-white">
              <div className="space-y-2">
                <KeyRound className="h-5 w-5 text-[#C8A46B]" aria-hidden="true" />
                <p className="text-sm font-bold">Unified Marketplace + PMS</p>
                <p className="text-xs leading-relaxed text-slate-300">
                  Publish vacant units straight to Xpacy Stays, Long stays, and Buy with zero double-entry.
                </p>
              </div>
              <Link
                href="/listings"
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#C8A46B] hover:underline"
              >
                <span>Preview marketplace</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 3. MANAGED BY XPACY Section */}
      <section
        id="managed"
        className="border-y border-line bg-[#F7F4ED] py-16 dark:bg-soft/35 sm:py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8A6732] dark:text-[#C8A46B]">
              MANAGED BY XPACY
            </p>
            <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Rather not run it yourself? We will.
            </h2>
            <p className="text-sm text-mute">
              You only pay when your property earns. Operating costs are charged separately at actual cost.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
            {MANAGEMENT_TIERS.map((tier) => (
              <div
                key={tier.title}
                className="rounded-2xl border border-line bg-card p-6 shadow-xs"
              >
                <h3 className="text-base font-extrabold text-ink">{tier.title}</h3>
                <p className="mt-0.5 text-xs text-mute">{tier.subtitle}</p>
                <div className="mt-5 space-y-2">
                  {tier.metrics.map((metric) => (
                    <div key={metric.label} className="flex items-baseline gap-2">
                      <span className="text-2xl font-extrabold tracking-tight text-ink">
                        {metric.value}
                      </span>
                      <span className="text-xs font-medium text-mute">
                        {metric.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-7">
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 rounded-full bg-[#0F223A] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#193354] dark:bg-white dark:text-[#0F223A]"
            >
              <span>Request a property assessment</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* 4. Plans for Managers */}
      <section id="pricing" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Plans for managers
            </h2>
            <p className="text-sm text-mute">
              Start free, upgrade as your portfolio grows. Cancel anytime.
            </p>
          </div>
          <Link
            href="/auth/subscriptions"
            className="text-xs font-bold text-[#8A6732] hover:underline dark:text-[#E5C68E]"
          >
            Compare all subscription plans →
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          {displayPlans.map((plan) => (
            <div
              key={plan.id}
              className={`relative flex flex-col justify-between rounded-2xl border bg-card p-6 shadow-xs ${
                plan.popular
                  ? "border-[#0F223A] ring-1 ring-[#0F223A]/20 dark:border-[#C8A46B] dark:ring-[#C8A46B]/30"
                  : "border-line"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-extrabold text-ink">{plan.name}</h3>
                    <p className="mt-0.5 text-xs text-mute">{plan.subtitle}</p>
                  </div>
                  {plan.popular && (
                    <span className="rounded-full bg-[#F7F4ED] px-2.5 py-1 text-[10px] font-bold text-[#8A6732] dark:bg-[#C8A46B]/20 dark:text-[#E5C68E]">
                      Most popular
                    </span>
                  )}
                </div>

                <div className="mt-5 flex items-baseline gap-1.5">
                  <span className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                    {formatPlanPrice(plan.monthlyPrice, plan.currency)}
                  </span>
                  <span className="text-xs text-mute">/ month</span>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-mute">
                  {plan.description}
                </p>
              </div>

              <div className="mt-6">
                <Link
                  href="/auth/subscriptions"
                  className={`inline-flex w-full items-center justify-center rounded-full px-4 py-2.5 text-xs font-bold transition ${
                    plan.popular
                      ? "bg-[#0F223A] text-white hover:bg-[#193354] dark:bg-[#C8A46B] dark:text-[#0B1C31]"
                      : "border border-line bg-soft text-ink hover:bg-card"
                  }`}
                >
                  Choose {plan.name}
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Bottom Dark Navy CTA Banner */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-[#0B1C31] px-6 py-8 text-white shadow-lg sm:px-10 sm:py-10">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <h2 className="max-w-lg text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Your property should work as an investment, not a daily burden.
            </h2>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/auth/subscriptions"
                className="inline-flex items-center justify-center rounded-full bg-[#C8A46B] px-5 py-2.5 text-xs font-bold text-[#0B1C31] transition hover:bg-[#d6b680]"
              >
                I manage properties
              </Link>
              <Link
                href="/auth/sign-up"
                className="inline-flex items-center justify-center rounded-full border border-white/30 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-white/10"
              >
                I own property
              </Link>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

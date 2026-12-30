"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Building2,
  CreditCard,
  Eye,
  Layers,
  Pencil,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import EmptyState from "@/app/_components/EmptyState";
import DataTable from "@/app/_components/DataTable";
import Modal from "@/app/_components/Modal";
import StatusChips from "@/app/_components/StatusChips";
import TableItemOptionsMenu from "@/app/_components/TableItemOptionsMenu";
import {
  saveSubscriptionPlan,
  assignUserSubscription,
} from "@/app/_lib/action";
import {
  OPEN_CREATE_PLAN_EVENT,
  OPEN_ASSIGN_SUBSCRIPTION_EVENT,
} from "@/app/_components/CreateSubscriptionPlanButton";

const TYPE_FILTERS = [
  { value: "ALL", label: "All types" },
  { value: "STANDARD", label: "Standard" },
  { value: "TRIAL", label: "Trial" },
  { value: "LIFETIME", label: "Lifetime" },
];

function formatMoney(amount, currency = "NGN") {
  if (amount === undefined || amount === null || amount === "") return "—";
  const num = Number(amount);
  if (!Number.isFinite(num)) return "—";
  const upper = String(currency || "NGN").toUpperCase();
  const symbol = upper === "NGN" ? "₦" : `${upper} `;
  return `${symbol}${num.toLocaleString()}`;
}

function formatDate(raw) {
  if (!raw) return "—";
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return "—";
  try {
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

function formatLimit(value) {
  if (value === null || value === undefined || value === "") return "Unlimited";
  const num = Number(value);
  return Number.isFinite(num) ? num.toLocaleString() : String(value);
}

function titleCase(value) {
  if (!value) return "—";
  return String(value)
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function getPlanId(plan) {
  return String(plan?.id || plan?._id || plan?.planId || "");
}

function getPlanIsActive(plan) {
  return (
    plan?.isActive !== false &&
    plan?.active !== false &&
    String(plan?.status || "ACTIVE").toLowerCase() !== "inactive"
  );
}

function getSubscriberCount(plan) {
  return Number(plan?._count?.subscriptions ?? 0);
}

function randomAlphaNum(length = 5) {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < length; i += 1) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

function buildPlanSlug(name, suffix) {
  const base = String(name || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return base ? `${base}-${suffix}` : "";
}

function getFeatures(features) {
  if (features && typeof features === "object" && !Array.isArray(features)) {
    return JSON.stringify(features, null, 2);
  }
  if (Array.isArray(features)) {
    return JSON.stringify(
      Object.fromEntries(
        features.map((feature, index) => [
          typeof feature === "string"
            ? feature
            : feature?.name || `feature${index + 1}`,
          true,
        ])
      ),
      null,
      2
    );
  }
  return "{}";
}

function getUserDisplayLabel(user) {
  const fullName = [
    user?.firstName || user?.firstname || user?.first_name,
    user?.lastName || user?.lastname || user?.last_name,
  ]
    .filter(Boolean)
    .join(" ");
  const email = user?.email || "";
  if (fullName && email) return `${fullName} (${email})`;
  return fullName || email || String(user?.id || user?._id || "User");
}

function extractFeatureEntries(features) {
  if (!features) return [];
  if (Array.isArray(features)) {
    return features
      .map((item, index) => ({
        label: `Feature ${index + 1}`,
        value:
          typeof item === "string"
            ? item
            : item?.name || JSON.stringify(item),
      }))
      .filter((entry) => entry.value);
  }
  if (typeof features === "object") {
    return Object.entries(features).map(([key, value]) => ({
      label: titleCase(key.replace(/([A-Z])/g, " $1")),
      value:
        typeof value === "boolean"
          ? value
            ? "Included"
            : "Not included"
          : Array.isArray(value)
            ? value.join(", ") || "—"
            : typeof value === "string"
              ? value
              : JSON.stringify(value),
    }));
  }
  return [];
}

function buildPlanMenuActions(plan, setPreviewPlan, openEdit) {
  const planId = getPlanId(plan);
  return [
    {
      label: "Preview",
      icon: <Eye className="h-4 w-4" aria-hidden="true" />,
      onClick: () => setPreviewPlan(plan),
    },
    ...(planId
      ? [
          {
            label: "View plan",
            icon: <ArrowUpRight className="h-4 w-4" aria-hidden="true" />,
            href: `/dashboard/admin/subscriptions/${encodeURIComponent(planId)}`,
          },
        ]
      : []),
    {
      label: "Edit plan",
      icon: <Pencil className="h-4 w-4" aria-hidden="true" />,
      onClick: () => openEdit(plan),
    },
  ];
}

export default function AdminSubscriptionPlans({
  plans = [],
  users = [],
  defaultCreateOpen = false,
}) {
  const router = useRouter();
  const [editingPlan, setEditingPlan] = useState(null);
  const [previewPlan, setPreviewPlan] = useState(null);
  const [isCreating, setIsCreating] = useState(Boolean(defaultCreateOpen));
  const [isAssigning, setIsAssigning] = useState(false);
  const [planName, setPlanName] = useState("");
  const [planType, setPlanType] = useState("STANDARD");
  const [slugSuffix, setSlugSuffix] = useState(() => randomAlphaNum(5));
  const [message, setMessage] = useState("");
  const [assignMessage, setAssignMessage] = useState("");
  const [assignSuccess, setAssignSuccess] = useState("");
  const [isPending, startTransition] = useTransition();

  // Filters state
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const openCreate = () => {
    setMessage("");
    setAssignMessage("");
    setAssignSuccess("");
    setIsAssigning(false);
    setEditingPlan(null);
    setPlanName("");
    setPlanType("STANDARD");
    setSlugSuffix(randomAlphaNum(5));
    setIsCreating(true);
  };

  const openAssign = () => {
    setMessage("");
    setAssignMessage("");
    setAssignSuccess("");
    setEditingPlan(null);
    setIsCreating(false);
    setIsAssigning(true);
  };

  useEffect(() => {
    if (defaultCreateOpen) {
      openCreate();
    }
  }, [defaultCreateOpen]);

  useEffect(() => {
    const onOpenCreate = () => openCreate();
    const onOpenAssign = () => openAssign();
    window.addEventListener(OPEN_CREATE_PLAN_EVENT, onOpenCreate);
    window.addEventListener(OPEN_ASSIGN_SUBSCRIPTION_EVENT, onOpenAssign);
    return () => {
      window.removeEventListener(OPEN_CREATE_PLAN_EVENT, onOpenCreate);
      window.removeEventListener(OPEN_ASSIGN_SUBSCRIPTION_EVENT, onOpenAssign);
    };
  }, []);

  const openEdit = (plan) => {
    setMessage("");
    setAssignMessage("");
    setAssignSuccess("");
    setIsAssigning(false);
    setIsCreating(false);
    setPlanName(plan?.name || plan?.title || "");
    setPlanType(String(plan?.planType || "STANDARD").toUpperCase());
    setEditingPlan(plan);
  };

  const closeForm = () => {
    setEditingPlan(null);
    setIsCreating(false);
    setIsAssigning(false);
    setPlanName("");
    setPlanType("STANDARD");
    setMessage("");
    setAssignMessage("");
    setAssignSuccess("");
    if (defaultCreateOpen) {
      router.replace("/dashboard/admin/subscriptions", { scroll: false });
    }
  };

  const computedSlug = editingPlan
    ? editingPlan.slug || buildPlanSlug(planName, slugSuffix)
    : buildPlanSlug(planName, slugSuffix);

  const handleSubmit = (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const id = editingPlan ? getPlanId(editingPlan) : "";
    if (id) formData.set("id", id);
    formData.set("slug", computedSlug);

    startTransition(async () => {
      const result = await saveSubscriptionPlan(formData);
      if (result?.success) {
        closeForm();
        window.location.reload();
      } else {
        setMessage(
          result?.message || "Could not save this plan. Please try again."
        );
      }
    });
  };

  const handleAssignSubmit = (event) => {
    event.preventDefault();
    setAssignMessage("");
    setAssignSuccess("");
    const formData = new FormData(event.currentTarget);

    startTransition(async () => {
      const result = await assignUserSubscription(formData);
      if (result?.success) {
        setAssignSuccess(
          result?.message || "Subscription assigned successfully."
        );
        event.target?.reset?.();
      } else {
        setAssignMessage(
          result?.message ||
            "Could not assign this subscription. Please try again."
        );
      }
    });
  };

  const filteredPlans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return plans.filter((plan) => {
      if (typeFilter !== "ALL") {
        const pt = String(plan?.planType || "STANDARD").toUpperCase();
        if (pt !== typeFilter) return false;
      }

      if (q) {
        const haystack = [
          plan?.name,
          plan?.title,
          plan?.slug,
          plan?.description,
          plan?.tagline,
          plan?.planType,
          plan?.interval,
          plan?.currency,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [plans, typeFilter, searchQuery]);

  const hasActiveFilters =
    typeFilter !== "ALL" || searchQuery.trim() !== "";

  const clearFilters = () => {
    setTypeFilter("ALL");
    setSearchQuery("");
  };

  const activePlan = editingPlan || {};
  const formOpen = isCreating || Boolean(editingPlan);

  const columns = [
    {
      heading: "Plan",
      render: (plan) => (
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-ink">
              {plan.name || plan.title || "Untitled plan"}
            </p>
            
          </div>
        
        </div>
      ),
    },
    {
      heading: "Pricing",
      render: (plan) => {
        const currency = plan.currency || "NGN";
        const monthly = plan.monthlyPrice ?? plan.price ?? plan.priceMonthly;
        return (
          <div className="space-y-0.5">
            <p className="font-mono text-sm font-semibold text-ink">
              {formatMoney(monthly, currency)}
             
            </p>
           
          </div>
        );
      },
    },
    {
      heading: "Orgs",
      align: "center",
      render: (plan) => (
        <span className="font-mono text-xs font-semibold text-ink tabular-nums">
          {formatLimit(plan.maxOrganizations)}
        </span>
      ),
    },
    {
      heading: "Properties",
      align: "center",
      render: (plan) => (
        <span className="font-mono text-xs font-semibold text-ink tabular-nums">
          {formatLimit(plan.maxProperties)}
        </span>
      ),
    },
    {
      heading: "Buildings",
      align: "center",
      render: (plan) => (
        <span className="font-mono text-xs font-semibold text-ink tabular-nums">
          {formatLimit(plan.maxBuildings)}
        </span>
      ),
    },
    {
      heading: "Units",
      align: "center",
      render: (plan) => (
        <span className="font-mono text-xs font-semibold text-ink tabular-nums">
          {formatLimit(plan.maxUnits)}
        </span>
      ),
    },
    {
      heading: "Subscribers",
      align: "center",
      render: (plan) => (
        <span className="inline-flex items-center gap-1 rounded-full border border-line bg-soft px-2.5 py-0.5 font-mono text-xs font-semibold text-ink">
          {getSubscriberCount(plan).toLocaleString()}
        </span>
      ),
    },
    {
      heading: "Status",
      align: "center",
      render: (plan) => (
        <StatusChips status={getPlanIsActive(plan) ? "active" : "inactive"} />
      ),
    },
    {
      heading: "",
      align: "right",
      render: (plan, index) => {
        const planId = getPlanId(plan);
        const actions = buildPlanMenuActions(plan, setPreviewPlan, openEdit);
        return (
          <div className="flex justify-end">
            <TableItemOptionsMenu
              menuId={`admin-subscription-plan-menu-${planId || index}`}
              actions={actions}
            />
          </div>
        );
      },
    },
  ];

  const previewPlanId = previewPlan ? getPlanId(previewPlan) : "";
  const previewCurrency = previewPlan?.currency || "NGN";
  const previewMonthly =
    previewPlan?.monthlyPrice ?? previewPlan?.price ?? previewPlan?.priceMonthly;
  const previewIsActive = previewPlan ? getPlanIsActive(previewPlan) : true;
  const previewSubscribers = previewPlan ? getSubscriberCount(previewPlan) : 0;
  const previewFeatures = previewPlan
    ? extractFeatureEntries(previewPlan.features)
    : [];

  return (
    <div className="space-y-6">
     

      {/* Assign subscription form */}
      {isAssigning && (
        <form
          onSubmit={handleAssignSubmit}
          className="rounded-2xl border border-primary-100 bg-white p-5 shadow-sm md:p-7"
        >
          <div className="mb-5 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold text-primary">
                Assign subscription to user
              </h3>
              <p className="mt-0.5 text-xs text-gray-500">
                Assign a subscription plan directly to a user account (one active subscription per user).
              </p>
            </div>
            <button
              type="button"
              onClick={closeForm}
              aria-label="Close form"
              className="rounded-full px-3 py-1 text-xl text-gray-500 hover:bg-gray-100"
            >
              ×
            </button>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1 text-sm font-medium text-gray-700">
              User account *
              {users.length > 0 ? (
                <select
                  name="userId"
                  required
                  defaultValue=""
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 outline-none focus:border-primary"
                >
                  <option value="" disabled>
                    Select a user…
                  </option>
                  {users.map((u) => {
                    const uid = String(u?.id || u?._id || "");
                    if (!uid) return null;
                    return (
                      <option key={uid} value={uid}>
                        {getUserDisplayLabel(u)}
                      </option>
                    );
                  })}
                </select>
              ) : (
                <input
                  name="userId"
                  required
                  placeholder="User UUID"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 font-mono text-sm outline-none focus:border-primary"
                />
              )}
            </label>

            <label className="space-y-1 text-sm font-medium text-gray-700">
              Subscription plan *
              <select
                name="planId"
                required
                defaultValue=""
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 outline-none focus:border-primary"
              >
                <option value="" disabled>
                  Select a plan…
                </option>
                {plans.map((plan) => {
                  const pid = getPlanId(plan);
                  if (!pid) return null;
                  return (
                    <option key={pid} value={pid}>
                      {plan.name || plan.title || "Untitled plan"} (
                      {titleCase(plan.planType || "STANDARD")})
                    </option>
                  );
                })}
              </select>
            </label>

            <label className="space-y-1 text-sm font-medium text-gray-700">
              Billing interval
              <select
                name="billingInterval"
                defaultValue=""
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 outline-none focus:border-primary"
              >
                <option value="">Plan default</option>
                <option value="MONTHLY">Monthly</option>
                <option value="QUARTERLY">Quarterly</option>
                <option value="YEARLY">Yearly</option>
              </select>
              <span className="block text-[11px] font-normal text-gray-500">
                Defaults to the plan&apos;s default interval; must be offered by the plan.
              </span>
            </label>

            <label className="space-y-1 text-sm font-medium text-gray-700">
              Start date <span className="font-normal text-gray-500">(optional)</span>
              <input
                name="startDate"
                type="datetime-local"
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-primary"
              />
              <span className="block text-[11px] font-normal text-gray-500">
                Defaults to now if omitted.
              </span>
            </label>

            <label className="space-y-1 text-sm font-medium text-gray-700 md:col-span-2">
              End date <span className="font-normal text-gray-500">(optional)</span>
              <input
                name="endDate"
                type="datetime-local"
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-primary"
              />
              <span className="block text-[11px] font-normal text-gray-500">
                Derived from plan type/interval if omitted (trial: durationDays, lifetime: +100y).
              </span>
            </label>
          </div>
          {assignMessage && (
            <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
              {assignMessage}
            </p>
          )}
          {assignSuccess && (
            <p role="status" className="mt-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              {assignSuccess}
            </p>
          )}
          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={closeForm}
              className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-semibold text-gray-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {isPending ? "Assigning…" : "Assign subscription"}
            </button>
          </div>
        </form>
      )}

      {/* Create / Edit plan modal */}
      <Modal.Window
        open={formOpen}
        onClose={closeForm}
        className="max-w-2xl"
        ariaLabel={
          editingPlan ? "Edit subscription plan" : "Create subscription plan"
        }
      >
        <form
          key={editingPlan ? getPlanId(editingPlan) : "new-plan"}
          onSubmit={handleSubmit}
          className="flex max-h-[85vh] flex-col"
        >
          {/* Header */}
          <div className="flex items-start gap-3 border-b border-line bg-soft/40 px-5 py-4 pr-12 sm:px-6">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <CreditCard className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-ink sm:text-lg">
                {editingPlan
                  ? "Edit subscription plan"
                  : "Create subscription plan"}
              </h3>
              <p className="mt-0.5 text-xs text-mute">
                Configure tier pricing, billing interval, limits, and visibility.
              </p>
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6">
            <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1 text-sm font-medium text-gray-700">
              Plan name *
              <input
                name="name"
                required
                placeholder="Growth"
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-primary"
              />
            </label>
            <label className="space-y-1 text-sm font-medium text-gray-700">
              Slug
              <input
                type="text"
                value={computedSlug}
                disabled
                placeholder="growth-a1b2c"
                className="w-full cursor-not-allowed rounded-lg border border-gray-200 bg-gray-100 px-3 py-2.5 font-mono text-gray-500 outline-none"
              />
              <input type="hidden" name="slug" value={computedSlug} />
            </label>

            <label className="space-y-1 text-sm font-medium text-gray-700">
              Plan type
              <select
                name="planType"
                value={planType}
                onChange={(e) => setPlanType(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 outline-none focus:border-primary"
              >
                <option value="STANDARD">Standard</option>
                <option value="TRIAL">Trial (free time-limited)</option>
                <option value="LIFETIME">Lifetime (admin-assign only)</option>
              </select>
            </label>

            {planType === "TRIAL" ? (
              <label className="space-y-1 text-sm font-medium text-gray-700">
                Trial duration (days)
                <input
                  name="durationDays"
                  type="number"
                  min="1"
                  step="1"
                  defaultValue={activePlan.durationDays ?? 14}
                  placeholder="14"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-primary"
                />
              </label>
            ) : (
              <label className="space-y-1 text-sm font-medium text-gray-700">
                Currency
                <input
                  name="currency"
                  defaultValue={activePlan.currency || "NGN"}
                  placeholder="NGN"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-primary"
                />
              </label>
            )}

            {planType === "TRIAL" && (
              <label className="space-y-1 text-sm font-medium text-gray-700">
                Currency
                <input
                  name="currency"
                  defaultValue={activePlan.currency || "NGN"}
                  placeholder="NGN"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-primary"
                />
              </label>
            )}

            <label className="space-y-1 text-sm font-medium text-gray-700">
              Default billing interval
              <select
                name="interval"
                defaultValue={activePlan.interval || "MONTHLY"}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 outline-none focus:border-primary"
              >
                <option value="MONTHLY">Monthly</option>
                <option value="QUARTERLY">Quarterly</option>
                <option value="YEARLY">Yearly</option>
              </select>
            </label>

            <label className="space-y-1 text-sm font-medium text-gray-700">
              Monthly price
              <input
                name="monthlyPrice"
                type="number"
                min="0"
                step="0.01"
                placeholder="25000 (blank to clear)"
                defaultValue={
                  activePlan.monthlyPrice ??
                  activePlan.price ??
                  activePlan.priceMonthly ??
                  ""
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-primary"
              />
            </label>

            <label className="space-y-1 text-sm font-medium text-gray-700">
              Quarterly price
              <input
                name="quarterlyPrice"
                type="number"
                min="0"
                step="0.01"
                placeholder="70000 (blank to clear)"
                defaultValue={activePlan.quarterlyPrice ?? ""}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-primary"
              />
            </label>

            <label className="space-y-1 text-sm font-medium text-gray-700">
              Yearly price
              <input
                name="yearlyPrice"
                type="number"
                min="0"
                step="0.01"
                placeholder="260000 (blank to clear)"
                defaultValue={activePlan.yearlyPrice ?? ""}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-primary"
              />
            </label>

            <label className="space-y-1 text-sm font-medium text-gray-700 md:col-span-2">
              Description
              <textarea
                name="description"
                rows={2}
                defaultValue={activePlan.description || activePlan.tagline || ""}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-primary"
              />
            </label>

            <label className="space-y-1 text-sm font-medium text-gray-700 md:col-span-2">
              Features{" "}
              <span className="font-normal text-gray-500">
                (JSON object, e.g. {`{ "features": ["..."] }`})
              </span>
              <textarea
                name="features"
                rows={4}
                defaultValue={getFeatures(activePlan.features)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 font-mono text-sm outline-none focus:border-primary"
              />
            </label>

            <label className="space-y-1 text-sm font-medium text-gray-700">
              Maximum organizations{" "}
              <span className="font-normal text-gray-500">(blank = unlimited)</span>
              <input
                name="maxOrganizations"
                type="number"
                min="0"
                step="1"
                placeholder="Unlimited"
                defaultValue={activePlan.maxOrganizations ?? ""}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-primary"
              />
            </label>

            <label className="space-y-1 text-sm font-medium text-gray-700">
              Maximum properties{" "}
              <span className="font-normal text-gray-500">(blank = unlimited)</span>
              <input
                name="maxProperties"
                type="number"
                min="0"
                step="1"
                placeholder="Unlimited"
                defaultValue={activePlan.maxProperties ?? ""}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-primary"
              />
            </label>

            <label className="space-y-1 text-sm font-medium text-gray-700">
              Maximum buildings{" "}
              <span className="font-normal text-gray-500">(blank = unlimited)</span>
              <input
                name="maxBuildings"
                type="number"
                min="0"
                step="1"
                placeholder="Unlimited"
                defaultValue={activePlan.maxBuildings ?? ""}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-primary"
              />
            </label>

            <label className="space-y-1 text-sm font-medium text-gray-700">
              Maximum units{" "}
              <span className="font-normal text-gray-500">(blank = unlimited)</span>
              <input
                name="maxUnits"
                type="number"
                min="0"
                step="1"
                placeholder="Unlimited"
                defaultValue={activePlan.maxUnits ?? ""}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-primary"
              />
            </label>

            <label className="space-y-1 text-sm font-medium text-gray-700">
              Sort order
              <input
                name="sortOrder"
                type="number"
                min="0"
                step="1"
                defaultValue={activePlan.sortOrder ?? 0}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-primary"
              />
            </label>

            <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
              <input
                name="isActive"
                type="checkbox"
                defaultChecked={
                  activePlan.isActive !== false && activePlan.status !== "INACTIVE"
                }
                className="h-4 w-4 accent-primary"
              />
              Active and visible
            </label>
            </div>
            {message && (
              <p
                role="alert"
                className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {message}
              </p>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-line bg-soft/30 px-5 py-3.5 sm:px-6">
            <button
              type="button"
              onClick={closeForm}
              className="cursor-pointer rounded-lg border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-soft sm:text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="cursor-pointer rounded-lg bg-primary px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary/90 disabled:opacity-60 sm:text-sm"
            >
              {isPending
                ? "Saving…"
                : editingPlan
                  ? "Save changes"
                  : "Create plan"}
            </button>
          </div>
        </form>
      </Modal.Window>

      {/* Filter Toolbar */}
      {plans.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-3.5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
          {/* Type filter pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {TYPE_FILTERS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setTypeFilter(opt.value)}
                className={`rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                  typeFilter === opt.value
                    ? "border-primary bg-primary text-white"
                    : "border-line bg-white text-mute hover:border-gray-300 hover:text-ink"
                }`}
              >
                {opt.label}
              </button>
            ))}

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-mute transition-colors hover:bg-soft hover:text-ink"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Clear filters
              </button>
            ) : null}
          </div>

          {/* Search */}
          <div className="relative w-full lg:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mute"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search plans..."
              aria-label="Search subscription plans"
              className="w-full rounded-lg border border-line bg-white py-2 pl-9 pr-8 text-[13px] text-ink placeholder:text-mute focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-mute hover:text-ink"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
      )}

      {/* Plans Display */}
      {plans.length === 0 ? (
        <div className="rounded-2xl border border-line bg-card py-8">
          <EmptyState message="No subscription plans have been created yet." />
        </div>
      ) : filteredPlans.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-white px-4 py-12 text-center">
          <p className="text-sm font-medium text-mute">
            No subscription plans match your current filters.
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-soft"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={filteredPlans}
          rowKey={(plan, index) =>
            getPlanId(plan) || `${plan.name || plan.title}-${index}`
          }
          showPagination={false}
          className="p-0! border-none shadow-none"
        />
      )}

      {/* Preview Modal */}
      <Modal.Window
        open={Boolean(previewPlan)}
        onClose={() => setPreviewPlan(null)}
        className="max-w-lg"
        ariaLabel="Subscription plan details preview"
      >
        {previewPlan && (
          <div className="flex max-h-[85vh] flex-col">
            {/* Header */}
            <div className="flex items-start gap-3.5 border-b border-line bg-soft/40 px-5 py-4 pr-12 sm:px-6">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <CreditCard className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="truncate text-base font-semibold text-ink">
                    {previewPlan.name || previewPlan.title || "Untitled plan"}
                  </h3>
                  <StatusChips status={previewIsActive ? "active" : "inactive"} />
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-mute">
                  {previewPlan.slug ? (
                    <span className="rounded-md bg-soft px-1.5 py-0.5 font-mono text-[10.5px] text-mute">
                      {previewPlan.slug}
                    </span>
                  ) : null}
                  <span className="inline-flex items-center rounded-full border border-line bg-soft px-2 py-0.5 text-[10.5px] font-semibold text-ink">
                    {titleCase(previewPlan.planType || "STANDARD")}
                  </span>
                </div>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs sm:p-6">
              {previewPlan.description || previewPlan.tagline ? (
                <p className="rounded-xl border border-line bg-soft/40 p-4 leading-relaxed text-mute">
                  {previewPlan.description || previewPlan.tagline}
                </p>
              ) : null}

              {/* Billing & Pricing */}
              <div className="space-y-3 rounded-xl border border-line bg-soft/40 p-4">
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-mute">
                  <Layers className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Billing &amp; Pricing</span>
                </div>
                <dl className="space-y-2.5">
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Subscribers</dt>
                    <dd className="inline-flex items-center gap-1 font-mono font-semibold text-emerald-700">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      {previewSubscribers.toLocaleString()}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Default Interval</dt>
                    <dd className="font-medium text-ink">
                      {titleCase(previewPlan.interval || "MONTHLY")}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Currency</dt>
                    <dd className="font-mono font-medium text-ink">
                      {previewCurrency}
                    </dd>
                  </div>
                  {previewPlan.durationDays ? (
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-mute">Duration</dt>
                      <dd className="font-mono font-medium text-ink">
                        {previewPlan.durationDays} days
                      </dd>
                    </div>
                  ) : null}
                  <div className="flex items-center justify-between gap-4 border-t border-line pt-2.5">
                    <dt className="text-mute">Monthly</dt>
                    <dd className="font-mono font-semibold text-ink">
                      {formatMoney(previewMonthly, previewCurrency)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Quarterly</dt>
                    <dd className="font-mono font-semibold text-ink">
                      {formatMoney(previewPlan.quarterlyPrice, previewCurrency)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Yearly</dt>
                    <dd className="font-mono font-semibold text-ink">
                      {formatMoney(previewPlan.yearlyPrice, previewCurrency)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 border-t border-line pt-2.5">
                    <dt className="text-mute">Sort Order</dt>
                    <dd className="font-mono font-medium text-ink">
                      #{previewPlan.sortOrder ?? 0}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Created</dt>
                    <dd className="font-medium text-ink">
                      {formatDate(previewPlan.createdAt)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Updated</dt>
                    <dd className="font-medium text-ink">
                      {formatDate(previewPlan.updatedAt)}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Plan Limits */}
              <div className="space-y-3 rounded-xl border border-line bg-soft/40 p-4">
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-mute">
                  <Building2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Plan Limits</span>
                </div>
                <dl className="space-y-2.5">
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Organizations</dt>
                    <dd className="font-mono font-semibold text-ink">
                      {formatLimit(previewPlan.maxOrganizations)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Properties</dt>
                    <dd className="font-mono font-semibold text-ink">
                      {formatLimit(previewPlan.maxProperties)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Buildings</dt>
                    <dd className="font-mono font-semibold text-ink">
                      {formatLimit(previewPlan.maxBuildings)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">Units</dt>
                    <dd className="font-mono font-semibold text-ink">
                      {formatLimit(previewPlan.maxUnits)}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Features */}
              {previewFeatures.length > 0 && (
                <div className="space-y-3 rounded-xl border border-line bg-soft/40 p-4">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-mute">
                    <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>Features</span>
                  </div>
                  <dl className="space-y-2.5">
                    {previewFeatures.map((entry, idx) => (
                      <div
                        key={`${entry.label}-${idx}`}
                        className="flex items-start justify-between gap-4"
                      >
                        <dt className="text-mute">{entry.label}</dt>
                        <dd className="text-right font-medium text-ink">
                          {entry.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-2.5 border-t border-line bg-soft/30 px-5 py-3.5 sm:px-6">
              <button
                type="button"
                onClick={() => setPreviewPlan(null)}
                className="cursor-pointer rounded-lg border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-soft"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = previewPlan;
                  setPreviewPlan(null);
                  openEdit(target);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-soft"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Edit</span>
              </button>
              {previewPlanId ? (
                <Link
                  href={`/dashboard/admin/subscriptions/${encodeURIComponent(previewPlanId)}`}
                  onClick={() => setPreviewPlan(null)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary/90"
                >
                  <span>View plan</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ) : null}
            </div>
          </div>
        )}
      </Modal.Window>
    </div>
  );
}

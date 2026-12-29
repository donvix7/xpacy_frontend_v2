"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
    AlertTriangle,
    ArrowUpRight,
    Building2,
    Check,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    LoaderCircle,
    X,
} from "lucide-react";
import {
    completeProceedSelection,
    handleLogOut,
    proceedWithRole,
} from "@/app/_lib/action";
import {
    getDashboardRole,
    getProceedRolesFromFlags,
    resolveProceedRoleConfig,
} from "@/app/_lib/role-routing";
import Link from "next/link";
import Modal from "@/app/_components/Modal";
import { ExclamationCircleIcon } from "@heroicons/react/24/outline";
import CreateOrganizationButton from "@/app/_components/CreateOrganizationButton";

const roleLabels = {
    user: "User",
    admin: "Administrator",
    propertyowner: "Property owner",
    propertymanager: "Property manager",
    facilitymanager: "Facility manager",
    organizationadmin: "Organization admin",
    organizationadministrator: "Organization admin",
    organizationowner: "Organization owner",
    owner: "Owner",
    tenant: "Tenant",
};

const formatRoleLabel = (role) => {
    const normalized = String(role || "").trim().toLowerCase().replace(/[\s_-]/g, "");
    return (
        roleLabels[normalized] ||
        String(role || "Member")
            .replace(/[_-]/g, " ")
            .replace(/\b\w/g, (letter) => letter.toUpperCase())
    );
};

const FEATURE_CARDS = [
    {
        icon: Building2,
        title: "Organization",
        description:
            "A shared workspace where teams manage properties, buildings, units, leases, bookings, and finances under one account.",
    },
    {
        icon: Building2,
        title: "Property Owner",
        description:
            "Owns properties, monitors occupancy and rental revenue, reviews statements, and tracks asset performance.",
    },
    {
        icon: Building2,
        title: "Facility Manager",
        description:
            "Oversees day-to-day operations, maintenance requests, vendor coordination, and tenant support.",
    },
];

export default function ProceedSelection({
    canCreateOrganization = false,
    hasActiveSubscription = false,
    organizations = [],
    subscription = null,
    role = "user",
    userFlags = {
        isTenant: false,
        isPropertyOwner: false,
        isManager: false,
        isOrgOwner: false,
    },
    userCounts = { owned: 0, rented: 0, managed: 0 },
    hasAnyRoleFlag = false,
    currentUserId = "",
    currentUserEmail = "",
    returnTo = "",
    errorMessage = "",
}) {
    const router = useRouter();
    const flagProceedRoles = getProceedRolesFromFlags(userFlags, userCounts);
    const [selectedId, setSelectedId] = useState("");
    const [showOverviewCounts, setShowOverviewCounts] = useState(false);
    const [showOverviewRoles, setShowOverviewRoles] = useState(false);
    const [selectedRoleKey, setSelectedRoleKey] = useState(
        flagProceedRoles[0]?.key || "user"
    );
    const [showConfirmation, setShowConfirmation] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [error, setError] = useState("");

    const hasOrganizations = organizations.length > 0;
    const hasLoadError = Boolean(errorMessage);
    const selectedOrganization = organizations.find(
        (organization) => String(organization.id) === selectedId
    );
    const selectedOrgRequiresSub = Boolean(
        selectedOrganization?.requiresSubscriptionCheck
    );
    const selectedOrgSub = selectedOrganization?.subscription || null;
    const isSelectedOrgSubscriptionActive =
        !selectedOrgRequiresSub || Boolean(selectedOrgSub?.isActive);
    const hasAnyOwnerOrg = organizations.some((org) =>
        Boolean(org?.requiresSubscriptionCheck)
    );
    const hasAnyActiveOrgSubscription = organizations.some((org) =>
        Boolean(org?.subscription?.isActive)
    );
    const isSubscriptionActiveForButton =
        selectedOrganization && selectedOrgRequiresSub
            ? Boolean(selectedOrgSub?.isActive)
            : Boolean(hasActiveSubscription || hasAnyActiveOrgSubscription);
    const hasActiveSubscriptionForRoles = Boolean(
        isSubscriptionActiveForButton
    );
    const subscribeHref = selectedId
        ? `/auth/subscriptions?organizationId=${encodeURIComponent(selectedId)}`
        : "/auth/subscriptions";
    const activeRoleOptions = flagProceedRoles.filter(
        (option) => !option.isFallback
    );
    const activeRoleBadges = activeRoleOptions.map((option) => option.label);
    const overviewCounts = [
        {
            label: "Owned",
            hint: "Owned properties",
            count: Number(userCounts?.owned || 0),
        },
        {
            label: "Rented",
            hint: "Rented units",
            count: Number(userCounts?.rented || 0),
        },
        {
            label: "Managed",
            hint: "Managed properties",
            count: Number(userCounts?.managed || 0),
        },
    ];
    const overviewFlags = [
        {
            key: "facility-manager",
            label: "Organization Owner",
            hint: "Manage organizations & facilities",
            active: Boolean(userFlags?.isOrgOwner),
        },
        {
            key: "property-manager",
            label: "Manager",
            hint: "Oversee managed properties",
            active: Boolean(userFlags?.isManager),
        },
        {
            key: "property-owner",
            label: "Property Owner",
            hint: "Track owned portfolio",
            active: Boolean(userFlags?.isPropertyOwner),
        },
        {
            key: "tenant",
            label: "Tenant",
            hint: "View rentals & bookings",
            active: Boolean(userFlags?.isTenant),
        },
    ];

    const resolveOrgRoleRaw = (organization) => {
        if (!organization) return "";
        const members = Array.isArray(organization.members)
            ? organization.members
            : [];
        const matchedMember = members.find((entry) => {
            const u = entry?.user || entry?.profile || {};
            const ids = [
                entry?.id,
                entry?.userId,
                entry?.user_id,
                entry?.member?.userId,
                u?.id,
                u?._id,
                u?.userId,
            ]
                .filter(Boolean)
                .map(String);
            const emails = [entry?.email, entry?.member?.email, u?.email]
                .filter(Boolean)
                .map((e) => String(e).trim().toLowerCase());
            return (
                (currentUserId && ids.includes(String(currentUserId))) ||
                (currentUserEmail &&
                    emails.includes(String(currentUserEmail).trim().toLowerCase()))
            );
        });
        return (
            (matchedMember
                ? matchedMember?.role?.name ||
                  matchedMember?.role?.value ||
                  matchedMember?.role ||
                  matchedMember?.organizationRole?.name ||
                  matchedMember?.organizationRole ||
                  ""
                : "") ||
            organization.organizationRole ||
            organization.role ||
            ""
        );
    };

    const resolveOrgRole = (organization) => {
        const rawRole = resolveOrgRoleRaw(organization);
        return rawRole
            ? formatRoleLabel(rawRole)
            : formatRoleLabel(role || "Member");
    };

    const selectedOrgRoleConfig = selectedOrganization
        ? resolveProceedRoleConfig(
              getDashboardRole(role, resolveOrgRoleRaw(selectedOrganization), userFlags)
          )
        : null;

    const baseModalRoleOptions =
        selectedOrganization &&
        selectedOrgRoleConfig &&
        !flagProceedRoles.some(
            (option) => option.key === selectedOrgRoleConfig.key
        )
            ? [
                  {
                      ...selectedOrgRoleConfig,
                      description: `Continue with your assigned role in ${selectedOrganization.name}.`,
                      countLabel: null,
                      fromOrganization: true,
                      isFallback: false,
                  },
                  ...flagProceedRoles,
              ]
            : flagProceedRoles;

    const modalRoleOptions =
        !hasActiveSubscriptionForRoles &&
        !baseModalRoleOptions.some((option) => option.key === "user")
            ? [
                  ...baseModalRoleOptions,
                  {
                      ...resolveProceedRoleConfig("user"),
                      description:
                          "Access your personal bookings, saved listings, and account.",
                      countLabel: null,
                      isFallback: true,
                  },
              ]
            : baseModalRoleOptions;

    const isRoleDisabled = (roleOption) =>
        !hasActiveSubscriptionForRoles && roleOption?.key !== "user";

    const enabledModalRoles = modalRoleOptions.filter(
        (option) => !isRoleDisabled(option)
    );

    const getDefaultRoleKeyForModal = () => {
        if (!hasActiveSubscriptionForRoles) return "user";
        if (selectedOrganization && selectedOrgRoleConfig) {
            const matched = enabledModalRoles.find(
                (option) => option.key === selectedOrgRoleConfig.key
            );
            if (matched) return matched.key;
        }
        return enabledModalRoles[0]?.key || "user";
    };

    const activeModalRole =
        enabledModalRoles.find((option) => option.key === selectedRoleKey) ||
        enabledModalRoles[0] ||
        null;

    const continueWithoutSelection = async () => {
        setError("");
        setIsSubmitting(true);
        try {
            const result = await completeProceedSelection("", returnTo);
            if (!result?.success) {
                setError(result?.message || "Could not continue. Please try again.");
                setIsSubmitting(false);
                return;
            }
            router.replace(result.redirectTo);
        } catch (submitError) {
            setError(submitError?.message || "Could not continue. Please try again.");
            setIsSubmitting(false);
        }
    };

    const proceedAsRole = async (roleKeyOverride) => {
        const targetRoleKey =
            (typeof roleKeyOverride === "string" && roleKeyOverride.trim()) ||
            activeModalRole?.key ||
            getDefaultRoleKeyForModal();

        if (!hasActiveSubscriptionForRoles && targetRoleKey !== "user") {
            setError(
                "An active subscription is required to log in with this role. Please subscribe or continue as a User."
            );
            return;
        }

        if (
            selectedId &&
            targetRoleKey !== "user" &&
            !isSelectedOrgSubscriptionActive
        ) {
            setError(
                selectedOrgSub?.isExpired
                    ? "This organization's subscription has expired. Please renew its plan to access this workspace."
                    : "This organization requires an active subscription before its workspace can be accessed."
            );
            setShowConfirmation(false);
            return;
        }

        setError("");
        setIsSubmitting(true);
        try {
            const targetOrgId = targetRoleKey === "user" ? "" : selectedId;
            const result = await proceedWithRole(
                targetRoleKey,
                targetOrgId,
                returnTo
            );
            if (!result?.success) {
                setError(
                    result?.message ||
                        "Could not continue with the selected role. Please try again."
                );
                setIsSubmitting(false);
                if (result?.requiresSubscription) {
                    setShowConfirmation(false);
                }
                return;
            }
            router.replace(result.redirectTo);
        } catch (submitError) {
            setError(
                submitError?.message ||
                    "Could not continue with the selected role. Please try again."
            );
            setIsSubmitting(false);
        }
    };

    const handleContinueClick = () => {
        if (!selectedId) {
            if (hasAnyRoleFlag) {
                setSelectedRoleKey(
                    hasActiveSubscriptionForRoles
                        ? flagProceedRoles[0]?.key || "user"
                        : "user"
                );
                setError("");
                setShowConfirmation(true);
                return;
            }
            void continueWithoutSelection();
            return;
        }

        if (!isSelectedOrgSubscriptionActive) {
            setError(
                selectedOrgSub?.isExpired
                    ? "This organization's subscription has expired. Please renew its plan to proceed, or skip to your personal dashboard."
                    : "This organization requires an active subscription to access its workspace. Please choose a subscription plan, or skip to your personal dashboard."
            );
            return;
        }

        setSelectedRoleKey(getDefaultRoleKeyForModal());
        setError("");
        setShowConfirmation(true);
    };

    const handleBackLogout = async () => {
        setError("");
        setIsLoggingOut(true);
        try {
            await handleLogOut();
        } catch (logoutError) {
            if (
                logoutError?.digest?.startsWith?.("NEXT_REDIRECT") ||
                logoutError?.message === "NEXT_REDIRECT"
            ) {
                throw logoutError;
            }
            setError(logoutError?.message || "Could not log out. Please try again.");
            setIsLoggingOut(false);
        }
    };

    const showSubscribeAction =
        hasLoadError ||
        hasAnyOwnerOrg ||
        !hasOrganizations ||
        hasActiveSubscription ||
        !isSubscriptionActiveForButton;


        
    return (
        <main className="xp-auth flex min-h-dvh w-full items-center justify-center bg-canvas px-4 py-10 md:px-6">
            <section className="flex w-full max-w-xl flex-col gap-6 rounded-2xl border border-white/15 bg-primary p-6 text-white shadow-2xl shadow-primary/25 dark:border-line dark:bg-card dark:text-ink dark:shadow-black/40 sm:p-8">

                {/* ── Header ── */}
                <header className="space-y-1.5">
                    <h1 className="font-sans text-[22px] font-bold leading-tight text-white dark:text-ink">
                        {hasLoadError
                            ? "We couldn't load your organizations"
                            : "Choose where to continue"}
                    </h1>
                    <p className="font-mono text-[13px] leading-6 text-white/75 dark:text-mute">
                        {hasLoadError
                            ? "You can continue to your dashboard without an organization, or subscribe to set up your own workspace."
                            : "Select an organization to open its workspace, or continue to your user dashboard."}
                    </p>
                </header>

                {/* ── Account overview list (Counts & Roles) ── */}
                <div className="divide-y divide-white/15 overflow-hidden rounded-2xl border border-white/15 bg-white/10 dark:divide-line dark:border-line dark:bg-canvas/60">
                    {/* Account Overview / Counts toggle */}
                    <div>
                        <button
                            type="button"
                            aria-expanded={showOverviewCounts}
                            onClick={() =>
                                setShowOverviewCounts((prev) => !prev)
                            }
                            className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-white/10 dark:hover:bg-soft/40 sm:px-5"
                        >
                            <span className="text-sm font-semibold text-white dark:text-ink">
                                Account Overview
                            </span>
                            <ChevronDown
                                aria-hidden="true"
                                className={`h-4 w-4 shrink-0 text-white/70 transition-transform dark:text-mute ${
                                    showOverviewCounts ? "rotate-180" : ""
                                }`}
                            />
                        </button>

                        {showOverviewCounts && (
                            <div className="flex flex-col divide-y divide-white/15 border-t border-white/15 px-4 pb-3.5 dark:divide-line dark:border-line sm:px-5">
                                {overviewCounts.map((item) => (
                                    <div
                                        key={item.label}
                                        className="flex items-center justify-between gap-4 py-3 first:pt-3 last:pb-0"
                                    >
                                        <div className="min-w-0">
                                            <p className="text-sm font-semibold text-white dark:text-ink">
                                                {item.label}
                                            </p>
                                            <p className="truncate text-xs text-white/70 dark:text-mute">
                                                {item.hint}
                                            </p>
                                        </div>
                                        <span className="shrink-0 font-mono text-xl font-bold text-white tabular-nums dark:text-ink">
                                            {item.count.toLocaleString()}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Roles / Flags toggle */}
                    <div>
                        <button
                            type="button"
                            aria-expanded={showOverviewRoles}
                            onClick={() =>
                                setShowOverviewRoles((prev) => !prev)
                            }
                            className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-white/10 dark:hover:bg-soft/40 sm:px-5"
                        >
                            <span className="text-sm font-semibold text-white dark:text-ink">
                                Roles
                            </span>
                            <span className="flex shrink-0 items-center gap-2">
                                <span
                                    className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] font-medium ${
                                        hasAnyRoleFlag
                                            ? "border-emerald-300/35 bg-emerald-400/15 text-emerald-200 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                                            : "border-white/20 bg-white/10 text-white/80 dark:border-line dark:bg-soft dark:text-mute"
                                    }`}
                                >
                                    {hasAnyRoleFlag
                                        ? `${activeRoleOptions.length} active`
                                        : "Standard user"}
                                </span>
                                <ChevronDown
                                    aria-hidden="true"
                                    className={`h-4 w-4 shrink-0 text-white/70 transition-transform dark:text-mute ${
                                        showOverviewRoles ? "rotate-180" : ""
                                    }`}
                                />
                            </span>
                        </button>

                        {showOverviewRoles && (
                            <div className="flex flex-col divide-y divide-white/15 border-t border-white/15 px-4 pb-3.5 dark:divide-line dark:border-line sm:px-5">
                                {overviewFlags.map((flag) => (
                                    <div
                                        key={flag.key}
                                        className="flex items-center justify-between gap-4 py-3 first:pt-3 last:pb-0"
                                    >
                                        <div className="min-w-0">
                                            <p className="text-sm font-semibold text-white dark:text-ink">
                                                {flag.label}
                                            </p>
                                            <p className="truncate text-xs text-white/70 dark:text-mute">
                                                {flag.hint}
                                            </p>
                                        </div>

                                        {flag.active ? (
                                            <span className="inline-flex shrink-0 items-center rounded-lg border border-emerald-300/35 bg-emerald-400/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                                                Active
                                            </span>
                                        ) : (
                                            <span className="inline-flex shrink-0 items-center rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-white/60 dark:border-line dark:bg-soft/40 dark:text-mute">
                                                Inactive
                                            </span>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* ── Load error ── */}
                {hasLoadError && (
                    <div className="flex items-start gap-3 rounded-xl border border-red-300/35 bg-red-500/20 p-4 dark:border-red-500/30 dark:bg-red-500/10">
                        <AlertTriangle
                            aria-hidden="true"
                            className="mt-0.5 h-4 w-4 shrink-0 text-red-200 dark:text-red-400"
                        />
                        <div className="min-w-0">
                            <p className="font-sans text-[13px] font-semibold text-white dark:text-red-300">
                                Could not load organizations
                            </p>
                            <p className="mt-1 break-words font-mono text-[12px] leading-5 text-red-100 dark:text-red-400">
                                {errorMessage}
                            </p>
                        </div>
                    </div>
                )}

                {/* ── Organizations header & create action ── */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/75 dark:text-mute">
                        Organizations
                    </p>
                    <CreateOrganizationButton canCreate={canCreateOrganization} onHero />
                </div>

                {/* ── Organizations list ── */}
                {!hasLoadError && hasOrganizations && (
                    <div
                        className="flex flex-col gap-2"
                        role="radiogroup"
                        aria-label="Organizations"
                    >
                        {organizations.map((organization) => {
                            const id = String(organization.id);
                            const selected = selectedId === id;
                            const orgRole = resolveOrgRole(organization);
                            const orgRequiresSub = Boolean(
                                organization.requiresSubscriptionCheck
                            );
                            const orgSub = organization.subscription || null;
                            const orgSubActive =
                                !orgRequiresSub || Boolean(orgSub?.isActive);

                            return (
                                <div
                                    key={id}
                                    className={`overflow-hidden rounded-xl border bg-white/10 transition-colors dark:bg-canvas/60 ${
                                        selected
                                            ? "border-white dark:border-side-active"
                                            : "border-white/15 hover:border-white/35 dark:border-line dark:hover:border-line/80"
                                    }`}
                                >
                                    <button
                                        type="button"
                                        role="radio"
                                        aria-checked={selected}
                                        onClick={() => {
                                            setSelectedId((prev) =>
                                                prev === id ? "" : id
                                            );
                                            setError("");
                                        }}
                                        className="flex w-full cursor-pointer items-center gap-3.5 px-4 py-3.5 text-left"
                                    >
                                        {/* Icon */}
                                        <span
                                            className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg transition-colors ${
                                                selected
                                                    ? "bg-white/95 text-side dark:bg-side-active dark:text-white"
                                                    : "bg-white/15 text-white/85 dark:bg-soft dark:text-mute"
                                            }`}
                                        >
                                            {selected ? (
                                                <Check className="h-4 w-4" />
                                            ) : (
                                                <Building2 className="h-4 w-4" />
                                            )}
                                        </span>

                                        {/* Name + role */}
                                        <span className="min-w-0 flex-1">
                                            <span className="flex flex-wrap items-center gap-2">
                                                <span className="break-words font-sans text-[14.5px] font-semibold text-white dark:text-ink">
                                                    {organization.name}
                                                </span>
                                                {orgRequiresSub && (
                                                    <span
                                                        className={`inline-flex items-center gap-1 font-mono text-[10.5px] font-semibold uppercase tracking-wide ${
                                                            orgSubActive
                                                                ? "text-emerald-200 dark:text-emerald-400"
                                                                : "text-amber-200 dark:text-amber-400"
                                                        }`}
                                                    >
                                                        <span
                                                            className={`h-1 w-1 rounded-full ${
                                                                orgSubActive
                                                                    ? "bg-emerald-300 dark:bg-emerald-500"
                                                                    : "bg-amber-300 dark:bg-amber-500"
                                                            }`}
                                                        />
                                                        {orgSubActive
                                                            ? "Active"
                                                            : orgSub?.isExpired
                                                              ? "Expired"
                                                              : "Sub required"}
                                                    </span>
                                                )}
                                            </span>
                                            <span className="mt-0.5 block font-mono text-[12px] capitalize text-white/75 dark:text-mute">
                                                {orgRole}
                                            </span>
                                        </span>

                                        {/* Chevron */}
                                        <ChevronRight
                                            aria-hidden="true"
                                            className={`h-4 w-4 shrink-0 transition-colors ${
                                                selected
                                                    ? "text-white dark:text-side-active"
                                                    : "text-white/55 dark:text-mute/50"
                                            }`}
                                        />
                                    </button>

                                    {selected && orgRequiresSub && (
                                        orgSubActive ? (
                                            <div className="border-t border-white/15 px-4 py-3 dark:border-line/70">
                                                <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-300/30 bg-emerald-400/15 px-3 py-2 text-white dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-ink">
                                                    <div className="flex items-center gap-2">
                                                        <span className="flex h-2 w-2 shrink-0 rounded-full bg-emerald-300 dark:bg-emerald-500" />
                                                        <span className="font-mono text-[12px] text-white dark:text-ink">
                                                            Subscription active:{" "}
                                                            <strong className="font-semibold text-emerald-200 dark:text-emerald-300">
                                                                {orgSub?.plan?.name || "Active Plan"}
                                                            </strong>
                                                        </span>
                                                    </div>
                                                    <span className="font-mono text-[11px] uppercase text-white/75 dark:text-mute">
                                                        {orgSub?.status}
                                                    </span>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="border-t border-white/15 px-4 py-3 dark:border-line/70">
                                                <div className="flex items-start gap-2.5 rounded-lg border border-amber-300/35 bg-amber-400/15 p-3 text-white dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-ink">
                                                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-200 dark:text-amber-400" />
                                                    <div>
                                                        <p className="font-sans text-[13px] font-semibold text-white dark:text-ink">
                                                            {orgSub?.isExpired
                                                                ? "Subscription expired"
                                                                : "Subscription required"}
                                                        </p>
                                                        <p className="mt-0.5 font-mono text-[12px] text-white/80 dark:text-mute">
                                                            {organization.name} needs an active subscription to open its workspace.
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        )
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* ── Empty state ── */}
                {!hasLoadError && !hasOrganizations && (
                    <div className="space-y-4 rounded-xl border border-dashed border-white/25 bg-white/10 p-5 dark:border-line dark:bg-canvas/50">
                        <div>
                            <p className="font-sans text-[14px] font-semibold text-white dark:text-ink">
                                No organizations available yet
                            </p>
                            <p className="mt-1 font-mono text-[12px] leading-5 text-white/75 dark:text-mute">
                                {hasAnyRoleFlag
                                    ? `Detected roles: ${activeRoleBadges.join(", ")}. Continue to your dashboard, accept an invite, or subscribe to create your own.`
                                    : "You're signed in as a standard user with no active business or tenant roles yet."}
                            </p>
                        </div>

                        <div className="flex justify-end">
                            <Link
                                href="/business"
                                className="inline-flex items-center gap-1.5 font-mono text-[12px] font-semibold text-white underline-offset-4 transition-colors hover:underline dark:text-side-active"
                            >
                                <span>Read more about Xpacy for Business</span>
                                <ArrowUpRight
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                />
                            </Link>
                        </div>
                    </div>
                )}

                {/* ── Inline error ── */}
                {error && (
                    <div
                        role="alert"
                        className="flex items-start gap-2.5 rounded-xl border border-red-300/35 bg-red-500/20 p-3.5 text-red-50 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
                    >
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-200 dark:text-red-400" />
                        <p className="font-mono text-[12px] leading-relaxed">
                            {error}
                        </p>
                    </div>
                )}

                {/* ── Footer actions ── */}
                <footer className="flex flex-col-reverse gap-2.5 border-t border-white/15 pt-5 dark:border-line sm:flex-row sm:items-center sm:justify-end">
                    <button
                        type="button"
                        disabled={isSubmitting || isLoggingOut}
                        onClick={() => void handleBackLogout()}
                        className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-red-300/40 bg-red-500/20 px-4 py-2.5 font-mono text-[13px] font-medium text-red-100 whitespace-nowrap transition-colors hover:bg-red-500/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-300 dark:hover:bg-red-500/25 sm:mr-auto sm:w-auto"
                    >
                        {isLoggingOut ? (
                            <LoaderCircle
                                className="h-4 w-4 animate-spin"
                                aria-hidden="true"
                            />
                        ) : (
                            <ChevronLeft
                                className="h-4 w-4"
                                aria-hidden="true"
                            />
                        )}
                        {isLoggingOut ? "Logging out..." : "Back"}
                    </button>

                    {selectedId && !isSelectedOrgSubscriptionActive && (
                        <button
                            type="button"
                            disabled={isSubmitting || isLoggingOut}
                            onClick={() => void continueWithoutSelection()}
                            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 py-2.5 font-mono text-[13px] font-medium text-white whitespace-nowrap transition-colors hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-line dark:bg-soft dark:text-ink dark:hover:bg-canvas sm:w-auto"
                        >
                            Skip to dashboard
                        </button>
                    )}

                    {showSubscribeAction && (
                        <Link
                            href={subscribeHref}
                            className={
                                hasLoadError || !isSubscriptionActiveForButton
                                    ? "inline-flex w-full items-center justify-center gap-2 rounded-lg bg-white/95 px-4 py-2.5 font-mono text-[13px] font-semibold text-side whitespace-nowrap transition-colors hover:bg-white dark:bg-side-active dark:text-white dark:hover:opacity-90 sm:w-auto"
                                    : "inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 py-2.5 font-mono text-[13px] font-medium text-white whitespace-nowrap transition-colors hover:bg-white/20 dark:border-line dark:bg-soft dark:text-ink dark:hover:bg-canvas sm:w-auto"
                            }
                        >
                            {isSubscriptionActiveForButton
                                ? "Manage Subscription"
                                : "Subscribe"}
                        </Link>
                    )}

                    <button
                        type="button"
                        disabled={isSubmitting || isLoggingOut}
                        onClick={handleContinueClick}
                        className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-white/95 px-5 py-2.5 font-mono text-[13px] font-semibold text-side whitespace-nowrap transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-60 dark:bg-side-active dark:text-white dark:hover:opacity-90 sm:w-auto"
                    >
                        {isSubmitting ? (
                            <LoaderCircle
                                className="h-4 w-4 animate-spin"
                                aria-hidden="true"
                            />
                        ) : null}
                        {hasOrganizations && selectedId
                            ? "Continue to workspace"
                            : "Continue to dashboard"}
                        {!isSubmitting && (
                            <ChevronRight
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                        )}
                    </button>
                </footer>
            </section>

            {/* ── Proceed role & confirmation modal ── */}
            <Modal.Window
                open={showConfirmation}
                onClose={() => !isSubmitting && setShowConfirmation(false)}
                closeOnOverlayClick={!isSubmitting}
                closeOnEscape={!isSubmitting}
                hideCloseButton
                className="max-w-md p-6"
                ariaLabelledBy="proceed-confirm-title"
            >
                <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <ExclamationCircleIcon className="mt-0.5 h-7 w-7 shrink-0 text-amber-500 dark:text-amber-400" />
                        <div className="min-w-0">
                            <p
                                id="proceed-confirm-title"
                                className="font-sans text-[17px] font-bold text-ink"
                            >
                                {selectedOrganization
                                    ? "Confirm your workspace & role"
                                    : "Choose a role to proceed"}
                            </p>
                            <p className="mt-1.5 font-mono text-[13px] leading-6 text-mute">
                                {selectedOrganization ? (
                                    <>
                                        Workspace:{" "}
                                        <span className="font-semibold text-ink">
                                            {selectedOrganization.name}
                                        </span>{" "}
                                        — select which role to continue with.
                                    </>
                                ) : (
                                    "Select one of your active account roles below to open its dashboard."
                                )}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        aria-label="Close confirmation"
                        disabled={isSubmitting}
                        onClick={() => setShowConfirmation(false)}
                        className="rounded-lg p-1 text-mute transition-colors hover:bg-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {!hasActiveSubscriptionForRoles && (
                    <div className="mt-4 flex flex-col gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-500/30 dark:bg-amber-500/10 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-start gap-2">
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                            <p className="font-mono text-[11.5px] leading-5 text-ink">
                                No active subscription. Only Personal User login is available until you subscribe.
                            </p>
                        </div>
                        <Link
                            href={subscribeHref}
                            className="inline-flex shrink-0 items-center justify-center rounded-lg bg-ink px-3 py-1.5 font-mono text-[11.5px] font-semibold text-canvas transition-opacity hover:opacity-90"
                        >
                            Subscribe
                        </Link>
                    </div>
                )}

                <div
                    role="radiogroup"
                    aria-label="Select role to proceed"
                    className="mt-5 flex flex-col gap-2"
                >
                    {modalRoleOptions.map((roleOption) => {
                        const roleDisabled = isRoleDisabled(roleOption);
                        const isSelected =
                            !roleDisabled &&
                            activeModalRole?.key === roleOption.key;
                        return (
                            <button
                                key={roleOption.key}
                                type="button"
                                role="radio"
                                aria-checked={isSelected}
                                aria-disabled={roleDisabled}
                                disabled={isSubmitting || roleDisabled}
                                onClick={() => {
                                    if (roleDisabled) return;
                                    setSelectedRoleKey(roleOption.key);
                                    setError("");
                                }}
                                className={`flex w-full items-start gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors ${
                                    roleDisabled
                                        ? "cursor-not-allowed border-line bg-soft/30 opacity-55"
                                        : isSelected
                                          ? "cursor-pointer border-side-active bg-soft disabled:cursor-not-allowed disabled:opacity-60"
                                          : "cursor-pointer border-line bg-card hover:bg-soft/40 disabled:cursor-not-allowed disabled:opacity-60"
                                }`}
                            >
                                <span
                                    className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border transition-colors ${
                                        isSelected
                                            ? "border-side-active bg-side-active text-white"
                                            : "border-line bg-canvas text-transparent"
                                    }`}
                                >
                                    <Check className="h-3 w-3" />
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="flex flex-wrap items-center gap-2">
                                        <span className="font-sans text-[14px] font-semibold text-ink">
                                            {roleOption.label}
                                        </span>
                                        {roleDisabled && (
                                            <span className="inline-flex rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300">
                                                Subscription required
                                            </span>
                                        )}
                                        {roleOption.countLabel && (
                                            <span className="inline-flex rounded-full border border-line bg-canvas px-2 py-0.5 font-mono text-[10.5px] font-medium text-mute">
                                                {roleOption.countLabel}
                                            </span>
                                        )}
                                    </span>
                                    <span className="mt-0.5 block font-mono text-[11.5px] leading-5 text-mute">
                                        {roleOption.description}
                                    </span>
                                    <span className="mt-1 block font-mono text-[10.5px] font-semibold uppercase tracking-wide text-side-active">
                                        {roleOption.dashboardLabel}
                                    </span>
                                </span>
                            </button>
                        );
                    })}
                </div>

                {error && showConfirmation && (
                    <div
                        role="alert"
                        className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
                    >
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-500 dark:text-red-400" />
                        <p className="font-mono text-[12px] leading-relaxed">
                            {error}
                        </p>
                    </div>
                )}

                <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                    <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => setShowConfirmation(false)}
                        className="xp-btn px-4 py-2.5 font-mono text-[13px] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        disabled={
                            isSubmitting ||
                            !activeModalRole ||
                            isRoleDisabled(activeModalRole)
                        }
                        onClick={() => void proceedAsRole()}
                        className="xp-btn xp-btn-fill px-4 py-2.5 font-mono text-[13px] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {isSubmitting && (
                            <LoaderCircle
                                className="h-4 w-4 animate-spin"
                                aria-hidden="true"
                            />
                        )}
                        {`Continue as ${activeModalRole?.label || "User"}`}
                    </button>
                </div>
            </Modal.Window>
        </main>
    );
}
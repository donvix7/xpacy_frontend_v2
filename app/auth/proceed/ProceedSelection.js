"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
    AlertTriangle,
    ArrowUpRight,
    Building2,
    Check,
    ChevronLeft,
    ChevronRight,
    Home,
    LoaderCircle,
    MapPin,
    Shield,
    Users,
    Wrench,
    X,
} from "lucide-react";
import { completeProceedSelection, handleLogOut } from "@/app/_lib/action";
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

export default function ProceedSelection({
    canCreateOrganization = false,
    hasActiveSubscription = false,
    organizations = [],
    subscription = null,
    role = "user",
    currentUserId = "",
    currentUserEmail = "",
    returnTo = "",
    errorMessage = "",
}) {
    const router = useRouter();
    const [selectedId, setSelectedId] = useState("");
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
    const subscribeHref = selectedId
        ? `/auth/subscriptions?organizationId=${encodeURIComponent(selectedId)}`
        : "/auth/subscriptions";
    const roleLabel = formatRoleLabel(role);

    // When there's nothing to pick from (empty list) we just go straight to
    // the dashboard. No org is required.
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

    const continueWithSelection = async () => {
        if (!isSelectedOrgSubscriptionActive) {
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
            const result = await completeProceedSelection(selectedId, returnTo);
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

    const handleContinueClick = () => {
        // Nothing selected (no organizations, a failed load, or the user chose
        // not to pick one) → continue with just the token.
        if (!selectedId) {
            void continueWithoutSelection();
            return;
        }

        // Validate the selected organization's subscription before opening workspace confirmation
        if (!isSelectedOrgSubscriptionActive) {
            setError(
                selectedOrgSub?.isExpired
                    ? "This organization's subscription has expired. Please renew its plan to proceed, or skip to your personal dashboard."
                    : "This organization requires an active subscription to access its workspace. Please choose a subscription plan, or skip to your personal dashboard."
            );
            return;
        }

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

    return (
        <main className="xp-auth flex min-h-dvh w-full items-center justify-center bg-canvas px-4 py-10 md:px-6">
            <section className="flex w-full max-w-2xl flex-col gap-6 rounded-[1.25rem] border border-white/15 bg-primary p-5 text-white shadow-2xl shadow-primary/25 dark:border-line dark:bg-card dark:text-ink dark:shadow-black/40 sm:p-8">
                <div className="flex items-start gap-4">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-white/15 bg-white/15 text-white dark:border-line dark:bg-soft dark:text-side-active">
                        <Building2 aria-hidden="true" className="h-6 w-6" />
                    </span>
                    <div className="min-w-0 flex-1">
                        <h1 className="font-sans text-[22px] font-bold leading-tight text-white dark:text-ink">
                            {hasLoadError ? "We couldn't load your organizations" : "Choose where to continue"}
                        </h1>
                        <p className="mt-1 font-mono text-[13.5px] leading-6 text-white/75 dark:text-mute">
                            {hasLoadError
                                ? "You can continue to your dashboard without an organization, or subscribe to set up your own workspace."
                                : "Select an organization to open its workspace, or continue to your user dashboard."}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap justify-end gap-3">
                    <CreateOrganizationButton canCreate={canCreateOrganization} onHero />
                </div>

                {/* Selected Organization Subscription status indicator (owners only) */}
                {selectedOrganization && selectedOrgRequiresSub && (
                    isSelectedOrgSubscriptionActive ? (
                        <div className="flex items-center justify-between rounded-xl border border-emerald-300/30 bg-emerald-400/15 px-4 py-2.5 text-white dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-ink">
                            <div className="flex items-center gap-2">
                                <span className="flex h-2 w-2 rounded-full bg-emerald-300 dark:bg-emerald-400" />
                                <span className="font-mono text-[12.5px] text-white dark:text-ink">
                                    Organization Subscription Active:{" "}
                                    <strong className="font-semibold text-emerald-200 dark:text-emerald-400">
                                        {selectedOrgSub?.plan?.name || "Active Plan"}
                                    </strong>
                                </span>
                            </div>
                            <span className="font-mono text-[11.5px] text-white/75 dark:text-mute uppercase">
                                {selectedOrgSub?.status}
                            </span>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-3 rounded-xl border border-amber-300/35 bg-amber-400/15 p-4 text-white dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-ink sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex items-start gap-2.5">
                                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-200 dark:text-amber-400" />
                                <div>
                                    <p className="font-sans text-[13.5px] font-semibold text-white dark:text-ink">
                                        {selectedOrgSub?.isExpired
                                            ? "Organization Subscription Expired"
                                            : "Organization Subscription Required"}
                                    </p>
                                    <p className="mt-0.5 font-mono text-[12px] text-white/80 dark:text-mute">
                                        {selectedOrganization.name} needs an active subscription to open its workspace.
                                    </p>
                                </div>
                            </div>
                            <Link
                                href={subscribeHref}
                                className="inline-flex shrink-0 items-center justify-center rounded-[10px] bg-white/95 px-3 py-2 text-center font-mono text-[12px] font-semibold text-side transition-colors hover:bg-white dark:bg-side-active dark:text-white dark:hover:bg-[#4d7ba1] sm:w-auto"
                            >
                                Subscribe Now
                            </Link>
                        </div>
                    )
                )}

                {hasLoadError ? (
                    <div className="flex items-start gap-3 rounded-xl border border-red-300/35 bg-red-500/20 p-4 dark:border-red-500/30 dark:bg-red-500/10">
                        <AlertTriangle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-red-200 dark:text-red-400" />
                        <div className="min-w-0">
                            <p className="font-sans text-[14px] font-semibold text-white dark:text-red-200">
                                Could not load organizations
                            </p>
                            <p className="mt-1 break-words font-mono text-[12.5px] leading-6 text-red-100 dark:text-red-300">
                                {errorMessage}
                            </p>
                        </div>
                    </div>
                ) : hasOrganizations ? (
                    <div className="flex flex-col gap-3" role="radiogroup" aria-label="Organizations">
                        {organizations.map((organization) => {
                            const id = String(organization.id);
                            const selected = selectedId === id;
                            const members = Array.isArray(organization.members)
                                ? organization.members
                                : [];

                            // Check what role the current user has in the organization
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
                                const emails = [
                                    entry?.email,
                                    entry?.member?.email,
                                    u?.email,
                                ]
                                    .filter(Boolean)
                                    .map((e) => String(e).trim().toLowerCase());
                                return (
                                    (currentUserId && ids.includes(String(currentUserId))) ||
                                    (currentUserEmail && emails.includes(String(currentUserEmail).trim().toLowerCase()))
                                );
                            });

                            const userRoleInOrg =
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
                                "";

                            const location =
                                organization.location ||
                                organization.address ||
                                organization.city;

                            return (
                                <div
                                    key={id}
                                    className={`overflow-hidden rounded-xl border transition-colors ${
                                        selected
                                            ? "border-white/70 bg-white/20 ring-1 ring-white/40 shadow-md shadow-black/15 dark:border-side-active dark:bg-side-active/15 dark:ring-side-active/50 dark:shadow-black/25"
                                            : "border-white/15 bg-white/10 dark:border-line dark:bg-canvas/60"
                                    }`}
                                >
                                    <button
                                        type="button"
                                        role="radio"
                                        aria-checked={selected}
                                        onClick={() => {
                                            setSelectedId((prev) => (prev === id ? "" : id));
                                            setError("");
                                        }}
                                        className={`flex w-full cursor-pointer items-center gap-4 p-4 text-left transition-colors ${
                                            selected ? "bg-transparent" : "hover:bg-white/10 dark:hover:bg-soft/60"
                                        }`}
                                    >
                                        <span
                                            className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${
                                                selected
                                                    ? "bg-white/95 text-side dark:bg-side-active dark:text-white"
                                                    : "bg-white/15 text-white/85 dark:bg-soft dark:text-mute"
                                            }`}
                                        >
                                            {selected ? (
                                                <Check className="h-5 w-5" />
                                            ) : (
                                                <Building2 className="h-5 w-5" />
                                            )}
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block break-words font-sans text-[15px] font-semibold text-white dark:text-ink">
                                                {organization.name}
                                            </span>
                                            {location && (
                                                <span className="mt-1 flex items-center gap-1 font-mono text-[12.5px] text-white/75 dark:text-mute">
                                                    <MapPin
                                                        aria-hidden="true"
                                                        className="h-3.5 w-3.5 shrink-0"
                                                    />
                                                    <span className="truncate">{location}</span>
                                                </span>
                                            )}
                                            <div className="mt-2 flex flex-wrap items-center gap-2">
                                                <span
                                                    className={`inline-flex rounded-full px-2.5 py-1 font-mono text-[11.5px] font-medium capitalize ring-1 ${
                                                        selected
                                                            ? "bg-white/20 text-white ring-white/30 dark:bg-side-active/25 dark:text-white dark:ring-side-active/50"
                                                            : "bg-white/10 text-white/90 ring-white/20 dark:bg-soft dark:text-ink dark:ring-line"
                                                    }`}
                                                >
                                                    Your role:{" "}
                                                    {userRoleInOrg
                                                        ? formatRoleLabel(userRoleInOrg)
                                                        : formatRoleLabel(role || "Member")}
                                                </span>
                                            </div>
                                        </span>
                                        {selected && (
                                            <Shield
                                                aria-hidden="true"
                                                className="ml-2 h-5 w-5 shrink-0 text-white dark:text-side-active"
                                            />
                                        )}
                                    </button>

                                   
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="space-y-4 rounded-xl border border-dashed border-white/25 bg-white/10 p-5 dark:border-line dark:bg-soft/40">
                        <div>
                            <p className="font-sans text-[15px] font-semibold text-white dark:text-ink">
                                No organizations available yet
                            </p>
                            <p className="mt-1 font-mono text-[12.5px] leading-6 text-white/75 dark:text-mute">
                                You can continue to your personal dashboard, accept an invite to
                                join an existing organization, or subscribe to create your own.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <div className="rounded-lg border border-white/15 bg-white/10 p-3 dark:border-line dark:bg-card">
                                <div className="flex items-center gap-2">
                                    <Building2 className="h-4 w-4 shrink-0 text-white dark:text-side-active" aria-hidden="true" />
                                    <p className="font-sans text-[13px] font-semibold text-white dark:text-ink">
                                        Organization
                                    </p>
                                </div>
                                <p className="mt-1.5 font-mono text-[11.5px] leading-5 text-white/75 dark:text-mute">
                                    A shared Xpacy business workspace where teams manage properties, buildings, units, leases, bookings, and finances under one account.
                                </p>
                            </div>

                            <div className="rounded-lg border border-white/15 bg-white/10 p-3 dark:border-line dark:bg-card">
                                <div className="flex items-center gap-2">
                                    <Home className="h-4 w-4 shrink-0 text-white dark:text-side-active" aria-hidden="true" />
                                    <p className="font-sans text-[13px] font-semibold text-white dark:text-ink">
                                        Property Owner
                                    </p>
                                </div>
                                <p className="mt-1.5 font-mono text-[11.5px] leading-5 text-white/75 dark:text-mute">
                                    Owns properties in a portfolio, monitors occupancy and rental revenue, reviews statements, and tracks asset performance.
                                </p>
                            </div>

                            <div className="rounded-lg border border-white/15 bg-white/10 p-3 dark:border-line dark:bg-card">
                                <div className="flex items-center gap-2">
                                    <Wrench className="h-4 w-4 shrink-0 text-white dark:text-side-active" aria-hidden="true" />
                                    <p className="font-sans text-[13px] font-semibold text-white dark:text-ink">
                                        Facility Manager
                                    </p>
                                </div>
                                <p className="mt-1.5 font-mono text-[11.5px] leading-5 text-white/75 dark:text-mute">
                                    Oversees day-to-day property operations, building and unit setup, maintenance requests, vendor coordination, and tenant support.
                                </p>
                            </div>
                        </div>

                        <div className="flex justify-end border-t border-white/15 pt-3 dark:border-line">
                            <Link
                                href="/business"
                                className="inline-flex items-center gap-1.5 font-mono text-[12.5px] font-semibold text-white underline-offset-4 transition-colors hover:underline dark:text-side-active"
                            >
                                <span>Read more about Xpacy for Business</span>
                                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                        </div>
                    </div>
                )}

                {error && (
                    <div
                        role="alert"
                        className="flex flex-col gap-2 rounded-xl border border-red-300/35 bg-red-500/20 p-4 text-red-50 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300 sm:flex-row sm:items-center sm:justify-between"
                    >
                        <div className="flex items-start gap-2.5">
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-200 dark:text-red-400" />
                            <p className="font-mono text-[12.5px] leading-relaxed">
                                {error}
                            </p>
                        </div>
                        {selectedId && !isSelectedOrgSubscriptionActive && (
                            <Link
                                href={subscribeHref}
                                className="inline-flex shrink-0 items-center justify-center rounded-[10px] bg-white/95 px-3 py-1.5 text-center font-mono text-[12px] font-semibold text-side transition-colors hover:bg-white dark:bg-side-active dark:text-white dark:hover:bg-[#4d7ba1] sm:w-auto"
                            >
                                Subscribe Now
                            </Link>
                        )}
                    </div>
                )}

                <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
                    <button
                        type="button"
                        disabled={isSubmitting || isLoggingOut}
                        onClick={() => void handleBackLogout()}
                        className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-red-300/40 bg-red-500/20 px-4 py-2.5 font-mono text-[13px] font-medium text-red-100 whitespace-nowrap transition-colors hover:bg-red-500/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-300 dark:hover:bg-red-500/25 dark:hover:text-red-200 sm:mr-auto sm:w-auto"
                    >
                        {isLoggingOut ? (
                            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                        )}
                        {isLoggingOut ? "Logging out..." : "Back"}
                    </button>

                    {selectedId && !isSelectedOrgSubscriptionActive && (
                        <button
                            type="button"
                            disabled={isSubmitting || isLoggingOut}
                            onClick={() => void continueWithoutSelection()}
                            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-white/25 bg-white/10 px-4 py-2.5 text-center font-mono text-[13px] font-medium text-white whitespace-nowrap transition-colors hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-line dark:bg-soft/60 dark:text-ink dark:hover:bg-soft sm:w-auto"
                        >
                            Skip to personal dashboard
                        </button>
                    )}

                    {(hasLoadError || hasAnyOwnerOrg || !hasOrganizations || hasActiveSubscription || !isSubscriptionActiveForButton) && (
                        <Link
                            href={subscribeHref}
                            className={
                                hasLoadError || !isSubscriptionActiveForButton
                                    ? "inline-flex w-full items-center justify-center gap-2 rounded-[10px] border border-white/90 bg-white/95 px-4 py-2.5 text-center font-mono text-[13px] font-semibold text-side whitespace-nowrap transition-colors hover:bg-white dark:border-side-active dark:bg-side-active dark:text-white dark:hover:bg-[#4d7ba1] sm:w-auto"
                                    : "inline-flex w-full items-center justify-center gap-2 rounded-[10px] border border-white/25 bg-white/10 px-4 py-2.5 text-center font-mono text-[13px] font-medium text-white whitespace-nowrap transition-colors hover:bg-white/20 dark:border-line dark:bg-soft/60 dark:text-ink dark:hover:bg-soft sm:w-auto"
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
                        className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-white/90 bg-white/95 px-4 py-2.5 font-mono text-[13px] font-semibold text-side whitespace-nowrap transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-60 dark:border-side-active dark:bg-side-active dark:text-white dark:hover:bg-[#4d7ba1] sm:w-auto"
                    >
                        {isSubmitting ? (
                            <LoaderCircle className="h-4 w-4 animate-spin" />
                        ) : null}
                        {hasOrganizations && selectedId ? "Continue to workspace" : "Continue to dashboard"}
                        {!isSubmitting && (
                            <ChevronRight aria-hidden="true" className="h-4 w-4" />
                        )}
                    </button>
                </div>
            </section>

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
                    <div className="min-w-0">
                        <div className="flex gap-2 items-center">
                            <ExclamationCircleIcon className="h-8 w-8 shrink-0 text-amber-500 dark:text-amber-400" />
                           
                            <p
                                id="proceed-confirm-title"
                                className="font-sans text-[18px] text-center font-bold text-ink"
                            >
                                Confirm your workspace
                            </p>
                        </div>
                       <p className="mt-2 font-mono text-[13px] leading-6 text-mute">
                            Continue to{" "}
                            <span className="font-semibold text-ink">
                                {selectedOrganization?.name}
                            </span>{" "}
                            as{" "}
                            {formatRoleLabel(
                                selectedOrganization?.organizationRole || role
                            )}
                            ?
                        </p>
                    </div>
                    <button
                        type="button"
                        aria-label="Close confirmation"
                        onClick={() => setShowConfirmation(false)}
                        className="rounded-lg p-1 text-mute transition-colors hover:bg-soft hover:text-ink"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>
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
                        disabled={isSubmitting}
                        onClick={() => void continueWithSelection()}
                        className="xp-btn xp-btn-fill px-4 py-2.5 font-mono text-[13px] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {isSubmitting ? (
                            <LoaderCircle className="h-4 w-4 animate-spin" />
                        ) : null}
                        Continue
                    </button>
                </div>
            </Modal.Window>
        </main>
    );
}

"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
    Trash2,
    UserPlus,
    UserMinus,
    ShieldPlus,
    X,
    Loader2,
    AlertTriangle,
    Percent,
} from "lucide-react";
import Modal from "./Modal";
import {
    archiveProperty,
    addManagerTOProperty,
    deleteManagerFromProperty,
    assignOwnerToProperty,
} from "@/app/_lib/action";

const MANAGER_ROLES = [
    { value: "FACILITY_MANAGER", label: "Facility Manager" },
    { value: "PROPERTY_MANAGER", label: "Property Manager" },
];

function memberDisplayName(m) {
    const u = m?.user || m?.profile || m || {};
    const full = [
        u.firstName || u.firstname || u.first_name,
        u.lastName || u.lastname || u.last_name,
    ]
        .filter(Boolean)
        .join(" ");
    return full || u.name || u.email || "Member";
}

/* -------------------------------------------------------------------------- */
/* 1. Delete / Archive Property                                               */
/* -------------------------------------------------------------------------- */
export function DeletePropertyButton({
    propertyId,
    propertyName = "",
    redirectTo = "/dashboard/property-owner/properties",
    open: controlledOpen,
    onClose: controlledOnClose,
    hideTrigger = false,
}) {
    const router = useRouter();
    const isControlled = controlledOpen !== undefined;
    const [internalOpen, setInternalOpen] = useState(false);
    const open = isControlled ? Boolean(controlledOpen) : internalOpen;
    const [confirmInput, setConfirmInput] = useState("");
    const [isPending, setIsPending] = useState(false);

    useEffect(() => {
        if (isControlled && controlledOpen) {
            setConfirmInput("");
        }
    }, [isControlled, controlledOpen]);

    if (!propertyId) return null;

    const cleanName = String(propertyName || "").trim();
    const expectedName = cleanName.toUpperCase() || "DELETE";
    const isMatch = confirmInput.trim() === expectedName;
    const hasMismatch = confirmInput.trim().length > 0 && !isMatch;

    const closeModal = () => {
        setConfirmInput("");
        if (isControlled) {
            controlledOnClose?.();
        } else {
            setInternalOpen(false);
        }
    };

    const handleOpen = () => {
        setConfirmInput("");
        if (!isControlled) setInternalOpen(true);
    };

    const handleClose = () => {
        if (isPending) return;
        closeModal();
    };

    const handleDelete = (e) => {
        e.preventDefault();
        if (!propertyId || !isMatch || isPending) return;
        setIsPending(true);
        toast.promise(archiveProperty(propertyId), {
            loading: "Deleting property...",
            success: (res) => {
                setIsPending(false);
                if (!res?.success) {
                    throw new Error(res?.message || "Failed to delete property.");
                }
                closeModal();
                router.refresh();
                if (redirectTo) {
                    router.push(redirectTo);
                }
                return res?.message || "Property deleted successfully!";
            },
            error: (err) => {
                setIsPending(false);
                return err?.message || "Failed to delete property.";
            },
        });
    };

    return (
        <>
            {!hideTrigger && (
                <button
                    type="button"
                    disabled={isPending}
                    onClick={handleOpen}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-red-400/35 bg-red-500/20 px-3.5 py-2 text-[12.5px] font-medium text-red-100 backdrop-blur-sm transition-colors hover:bg-red-500/35 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                </button>
            )}

            <Modal.Window
                open={open}
                onClose={handleClose}
                hideCloseButton
                closeOnOverlayClick={!isPending}
                closeOnEscape={!isPending}
                className="max-w-md"
                ariaLabel="Delete property"
            >
                <form
                    onSubmit={handleDelete}
                    className="bg-card p-6 text-left text-ink"
                >
                    <div className="flex items-start justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600 dark:bg-red-950/40 dark:text-red-400">
                                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                            </div>
                            <div>
                                <h3 className="text-base font-semibold text-ink">
                                    Delete Property
                                </h3>
                                <p className="text-xs text-mute">
                                    This will archive and remove the property from active listings.
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            disabled={isPending}
                            onClick={handleClose}
                            aria-label="Close delete property modal"
                            className="cursor-pointer rounded-lg p-1.5 text-mute hover:bg-soft hover:text-ink disabled:opacity-50"
                        >
                            <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                    </div>

                    <div className="mt-4 space-y-1.5 rounded-xl border border-red-200 bg-red-50/70 p-3.5 text-xs text-ink dark:border-red-500/30 dark:bg-red-950/25">
                        <p>
                            {cleanName ? (
                                <>
                                    To confirm, type the exact property name in{" "}
                                    <strong>ALL CAPS</strong>:
                                </>
                            ) : (
                                <>
                                    To confirm, type <strong>DELETE</strong> in{" "}
                                    <strong>ALL CAPS</strong>:
                                </>
                            )}
                        </p>
                        <p className="select-all font-mono text-sm font-bold text-red-600 dark:text-red-400">
                            {expectedName}
                        </p>
                    </div>

                    <div className="mt-4 flex flex-col gap-1.5">
                        <label
                            htmlFor="confirm-delete-property-name"
                            className="text-xs font-semibold text-ink"
                        >
                            {cleanName
                                ? "Property name (ALL CAPS)"
                                : "Confirmation text (ALL CAPS)"}
                        </label>
                        <input
                            id="confirm-delete-property-name"
                            type="text"
                            value={confirmInput}
                            onChange={(e) => setConfirmInput(e.target.value)}
                            placeholder={expectedName}
                            autoComplete="off"
                            spellCheck={false}
                            disabled={isPending}
                            className={`rounded-lg border bg-canvas px-3 py-2.5 font-mono text-sm text-ink outline-none focus:border-red-500 disabled:opacity-60 ${
                                hasMismatch ? "border-red-500" : "border-line"
                            }`}
                        />
                        {hasMismatch && (
                            <p className="text-[11px] font-medium text-red-600 dark:text-red-400">
                                {cleanName
                                    ? "Please type the exact property name in ALL CAPS to confirm."
                                    : "Please type DELETE in ALL CAPS to confirm."}
                            </p>
                        )}
                    </div>

                    <div className="mt-5 flex items-center justify-end gap-2 border-t border-line pt-4">
                        <button
                            type="button"
                            disabled={isPending}
                            onClick={handleClose}
                            className="cursor-pointer rounded-lg border border-line bg-card px-4 py-2 text-xs font-semibold text-mute hover:bg-soft hover:text-ink disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={!isMatch || isPending}
                            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {isPending ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>{isPending ? "Deleting..." : "Delete Property"}</span>
                        </button>
                    </div>
                </form>
            </Modal.Window>
        </>
    );
}

/* -------------------------------------------------------------------------- */
/* 2. Add Manager to Property                                                 */
/* -------------------------------------------------------------------------- */
export function AddManagerButton({
    propertyId,
    availableMembers = [],
}) {
    const router = useRouter();
    const memberOptions = useMemo(() => {
        const list = Array.isArray(availableMembers) ? availableMembers : [];
        const seen = new Set();
        const result = [];
        for (const m of list) {
            const uid = String(
                m?.userId ||
                    m?.user_id ||
                    m?.user?.id ||
                    m?.user?._id ||
                    m?.member?.userId ||
                    m?.id ||
                    ""
            ).trim();
            if (!uid || seen.has(uid)) continue;
            seen.add(uid);
            const email = m?.user?.email || m?.email || "";
            result.push({
                id: uid,
                label: `${memberDisplayName(m)}${email ? ` (${email})` : ""}`,
            });
        }
        return result;
    }, [availableMembers]);

    const [open, setOpen] = useState(false);
    const [isPending, setIsPending] = useState(false);
    const [userId, setUserId] = useState("");
    const [role, setRole] = useState("FACILITY_MANAGER");
    const [useManualId, setUseManualId] = useState(memberOptions.length === 0);

    const handleOpen = () => {
        setUseManualId(memberOptions.length === 0);
        setOpen(true);
    };

    const handleClose = () => {
        if (isPending) return;
        setOpen(false);
        setUserId("");
        setRole("FACILITY_MANAGER");
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!userId.trim()) {
            toast.error("Please select or enter a user ID.");
            return;
        }
        setIsPending(true);
        toast.promise(
            addManagerTOProperty(propertyId, { userId: userId.trim(), role }),
            {
                loading: "Assigning manager...",
                success: (res) => {
                    setIsPending(false);
                    if (!res?.success) {
                        throw new Error(res?.message || "Failed to add manager.");
                    }
                    setOpen(false);
                    setUserId("");
                    setRole("FACILITY_MANAGER");
                    router.refresh();
                    return res?.message || "Manager added to property!";
                },
                error: (err) => {
                    setIsPending(false);
                    return err?.message || "Failed to add manager.";
                },
            }
        );
    };

    return (
        <>
            <button
                type="button"
                onClick={handleOpen}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-card px-3 py-1.5 text-xs font-semibold text-ink shadow-xs transition-colors hover:border-primary hover:text-primary cursor-pointer"
            >
                <ShieldPlus className="h-3.5 w-3.5" />
                Add manager
            </button>

            <Modal.Window
                open={open}
                onClose={handleClose}
                hideCloseButton
                closeOnOverlayClick={!isPending}
                closeOnEscape={!isPending}
                className="max-w-md"
                ariaLabel="Add Manager"
            >
                <div className="bg-card p-6 text-left text-ink">
                    <div className="flex items-start justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                <ShieldPlus className="h-5 w-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-semibold text-ink">
                                    Add Manager
                                </h3>
                                <p className="text-xs text-mute">
                                    Assign a user to manage this property.
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            disabled={isPending}
                            onClick={handleClose}
                            className="rounded-lg p-1.5 text-mute hover:bg-soft hover:text-ink cursor-pointer"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>

                    <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                                <label
                                    htmlFor={
                                        !useManualId && memberOptions.length > 0
                                            ? "manager-user-select"
                                            : "manager-user-id"
                                    }
                                    className="block text-xs font-semibold text-ink"
                                >
                                    {!useManualId && memberOptions.length > 0
                                        ? "Select Organization Member *"
                                        : "User ID *"}
                                </label>
                                {memberOptions.length > 0 && (
                                    <button
                                        type="button"
                                        disabled={isPending}
                                        onClick={() => {
                                            setUseManualId((prev) => !prev);
                                            setUserId("");
                                        }}
                                        className="cursor-pointer text-[11px] font-medium text-primary hover:underline"
                                    >
                                        {useManualId
                                            ? "Choose from list"
                                            : "Enter user ID manually"}
                                    </button>
                                )}
                            </div>

                            {!useManualId && memberOptions.length > 0 ? (
                                <select
                                    id="manager-user-select"
                                    disabled={isPending}
                                    value={userId}
                                    onChange={(e) => setUserId(e.target.value)}
                                    className="w-full rounded-lg border border-line bg-card px-3.5 py-2.5 text-xs text-ink focus:border-primary focus:outline-none"
                                >
                                    <option value="">Choose a member...</option>
                                    {memberOptions.map((m) => (
                                        <option key={m.id} value={m.id}>
                                            {m.label}
                                        </option>
                                    ))}
                                </select>
                            ) : (
                                <input
                                    id="manager-user-id"
                                    type="text"
                                    disabled={isPending}
                                    value={userId}
                                    onChange={(e) => setUserId(e.target.value)}
                                    placeholder="Enter user UUID"
                                    className="w-full rounded-lg border border-line bg-card px-3.5 py-2.5 text-xs font-mono text-ink placeholder:font-sans placeholder:text-mute focus:border-primary focus:outline-none"
                                />
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <label
                                htmlFor="manager-role"
                                className="block text-xs font-semibold text-ink"
                            >
                                Role *
                            </label>
                            <select
                                id="manager-role"
                                disabled={isPending}
                                value={role}
                                onChange={(e) => setRole(e.target.value)}
                                className="w-full rounded-lg border border-line bg-card px-3.5 py-2.5 text-xs text-ink focus:border-primary focus:outline-none"
                            >
                                {MANAGER_ROLES.map((r) => (
                                    <option key={r.value} value={r.value}>
                                        {r.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
                            <button
                                type="button"
                                disabled={isPending}
                                onClick={handleClose}
                                className="rounded-lg border border-line bg-card px-4 py-2 text-xs font-semibold text-mute hover:bg-soft hover:text-ink cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={isPending}
                                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary/90 cursor-pointer disabled:opacity-60"
                            >
                                {isPending ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <ShieldPlus className="h-3.5 w-3.5" />
                                )}
                                <span>{isPending ? "Assigning..." : "Assign Manager"}</span>
                            </button>
                        </div>
                    </form>
                </div>
            </Modal.Window>
        </>
    );
}

/* -------------------------------------------------------------------------- */
/* 3. Remove Manager from Property                                            */
/* -------------------------------------------------------------------------- */
export function RemoveManagerButton({
    propertyId,
    managerId,
    managerName = "this manager",
}) {
    const router = useRouter();
    const [confirming, setConfirming] = useState(false);
    const [isPending, setIsPending] = useState(false);

    const handleRemove = () => {
        if (!propertyId || !managerId || isPending) return;
        setIsPending(true);
        toast.promise(deleteManagerFromProperty(propertyId, managerId), {
            loading: `Removing ${managerName}...`,
            success: (res) => {
                setIsPending(false);
                if (!res?.success) {
                    throw new Error(res?.message || "Failed to remove manager.");
                }
                setConfirming(false);
                router.refresh();
                return res?.message || "Manager removed from property!";
            },
            error: (err) => {
                setIsPending(false);
                return err?.message || "Failed to remove manager.";
            },
        });
    };

    if (confirming) {
        return (
            <div className="inline-flex items-center gap-1.5">
                <button
                    type="button"
                    disabled={isPending}
                    onClick={handleRemove}
                    className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-700 cursor-pointer disabled:opacity-60"
                >
                    {isPending && <Loader2 className="h-3 w-3 animate-spin" />}
                    Confirm
                </button>
                <button
                    type="button"
                    disabled={isPending}
                    onClick={() => setConfirming(false)}
                    className="rounded-md border border-line bg-card px-2 py-1 text-[11px] font-medium text-mute hover:text-ink cursor-pointer"
                >
                    Cancel
                </button>
            </div>
        );
    }

    return (
        <button
            type="button"
            onClick={() => setConfirming(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-line bg-card px-2.5 py-1 text-xs font-medium text-red-600 transition-colors hover:border-red-300 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30 cursor-pointer"
            title={`Remove ${managerName}`}
        >
            <UserMinus className="h-3.5 w-3.5" />
            Remove
        </button>
    );
}

/* -------------------------------------------------------------------------- */
/* 4. Add / Assign Owner to Property                                          */
/* -------------------------------------------------------------------------- */
export function AddOwnerButton({
    propertyId,
    availableOwners = [],
}) {
    const router = useRouter();
    const ownerOptions = useMemo(() => {
        const list = Array.isArray(availableOwners) ? availableOwners : [];
        const seen = new Set();
        const result = [];
        for (const o of list) {
            const oid = String(
                o?.ownerProfileId || o?.ownerProfile?.id || o?.id || o?._id || ""
            ).trim();
            if (!oid || seen.has(oid)) continue;
            seen.add(oid);
            const email = o?.email || o?.user?.email || "";
            result.push({
                id: oid,
                label: `${memberDisplayName(o)}${email ? ` (${email})` : ""}`,
            });
        }
        return result;
    }, [availableOwners]);

    const [open, setOpen] = useState(false);
    const [isPending, setIsPending] = useState(false);
    const [ownerProfileId, setOwnerProfileId] = useState("");
    const [ownershipPercentage, setOwnershipPercentage] = useState("0");
    const [useManualId, setUseManualId] = useState(ownerOptions.length === 0);

    useEffect(() => {
        if (typeof window === "undefined") return;
        const params = new URLSearchParams(window.location.search);
        const preselectId = params.get("assignOwnerId");
        if (preselectId) {
            setOwnerProfileId(preselectId);
            setOpen(true);
            params.delete("assignOwnerId");
            const nextQuery = params.toString();
            const cleanUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}`;
            window.history.replaceState(null, "", cleanUrl);
        }
    }, []);

    const handleOpen = () => {
        setUseManualId(ownerOptions.length === 0);
        setOpen(true);
    };

    const handleClose = () => {
        if (isPending) return;
        setOpen(false);
        setOwnerProfileId("");
        setOwnershipPercentage("0");
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!ownerProfileId.trim()) {
            toast.error("Please select or enter an owner profile ID.");
            return;
        }
        const pct =
            ownershipPercentage === "" ? 0 : Number(ownershipPercentage);
        if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
            toast.error("Ownership percentage must be between 0 and 100.");
            return;
        }
        setIsPending(true);
        toast.promise(
            assignOwnerToProperty(propertyId, {
                ownerProfileId: ownerProfileId.trim(),
                ownershipPercentage: pct,
            }),
            {
                loading: "Assigning owner...",
                success: (res) => {
                    setIsPending(false);
                    if (!res?.success) {
                        throw new Error(res?.message || "Failed to assign owner.");
                    }
                    setOpen(false);
                    setOwnerProfileId("");
                    setOwnershipPercentage("0");
                    router.refresh();
                    return res?.message || "Owner assigned to property!";
                },
                error: (err) => {
                    setIsPending(false);
                    return err?.message || "Failed to assign owner.";
                },
            }
        );
    };

    return (
        <>
            <button
                type="button"
                onClick={handleOpen}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-primary/90 cursor-pointer"
            >
                <UserPlus className="h-3.5 w-3.5" />
                Add owner
            </button>

            <Modal.Window
                open={open}
                onClose={handleClose}
                hideCloseButton
                closeOnOverlayClick={!isPending}
                closeOnEscape={!isPending}
                className="max-w-md"
                ariaLabel="Assign Property Owner"
            >
                <div className="bg-card p-6 text-left text-ink">
                    <div className="flex items-start justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                <UserPlus className="h-5 w-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-semibold text-ink">
                                    Assign Property Owner
                                </h3>
                                <p className="text-xs text-mute">
                                    Link an owner profile and set their ownership stake.
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            disabled={isPending}
                            onClick={handleClose}
                            className="rounded-lg p-1.5 text-mute hover:bg-soft hover:text-ink cursor-pointer"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>

                    <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                                <label
                                    htmlFor={
                                        !useManualId && ownerOptions.length > 0
                                            ? "owner-profile-select"
                                            : "owner-profile-id"
                                    }
                                    className="block text-xs font-semibold text-ink"
                                >
                                    {!useManualId && ownerOptions.length > 0
                                        ? "Select Owner *"
                                        : "Owner Profile ID *"}
                                </label>
                                {ownerOptions.length > 0 && (
                                    <button
                                        type="button"
                                        disabled={isPending}
                                        onClick={() => {
                                            setUseManualId((prev) => !prev);
                                            setOwnerProfileId("");
                                        }}
                                        className="cursor-pointer text-[11px] font-medium text-primary hover:underline"
                                    >
                                        {useManualId
                                            ? "Choose from list"
                                            : "Enter owner profile ID manually"}
                                    </button>
                                )}
                            </div>

                            {!useManualId && ownerOptions.length > 0 ? (
                                <select
                                    id="owner-profile-select"
                                    disabled={isPending}
                                    value={ownerProfileId}
                                    onChange={(e) => setOwnerProfileId(e.target.value)}
                                    className="w-full rounded-lg border border-line bg-card px-3.5 py-2.5 text-xs text-ink focus:border-primary focus:outline-none"
                                >
                                    <option value="">Choose an owner...</option>
                                    {ownerProfileId &&
                                        !ownerOptions.some(
                                            (o) => o.id === String(ownerProfileId)
                                        ) && (
                                            <option value={ownerProfileId}>
                                                Newly created owner profile
                                            </option>
                                        )}
                                    {ownerOptions.map((o) => (
                                        <option key={o.id} value={o.id}>
                                            {o.label}
                                        </option>
                                    ))}
                                </select>
                            ) : (
                                <input
                                    id="owner-profile-id"
                                    type="text"
                                    disabled={isPending}
                                    value={ownerProfileId}
                                    onChange={(e) => setOwnerProfileId(e.target.value)}
                                    placeholder="Enter owner profile UUID"
                                    className="w-full rounded-lg border border-line bg-card px-3.5 py-2.5 text-xs font-mono text-ink placeholder:font-sans placeholder:text-mute focus:border-primary focus:outline-none"
                                />
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <label
                                htmlFor="ownership-percentage"
                                className="flex items-center gap-1.5 text-xs font-semibold text-ink"
                            >
                                <Percent className="h-3.5 w-3.5 text-mute" />
                                Ownership Percentage (0 – 100) *
                            </label>
                            <input
                                id="ownership-percentage"
                                type="number"
                                min="0"
                                max="100"
                                step="any"
                                disabled={isPending}
                                value={ownershipPercentage}
                                onChange={(e) => setOwnershipPercentage(e.target.value)}
                                className="w-full rounded-lg border border-line bg-card px-3.5 py-2.5 text-xs font-mono text-ink focus:border-primary focus:outline-none"
                            />
                        </div>

                        <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
                            <button
                                type="button"
                                disabled={isPending}
                                onClick={handleClose}
                                className="rounded-lg border border-line bg-card px-4 py-2 text-xs font-semibold text-mute hover:bg-soft hover:text-ink cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={isPending}
                                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary/90 cursor-pointer disabled:opacity-60"
                            >
                                {isPending ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <UserPlus className="h-3.5 w-3.5" />
                                )}
                                <span>{isPending ? "Assigning..." : "Assign Owner"}</span>
                            </button>
                        </div>
                    </form>
                </div>
            </Modal.Window>
        </>
    );
}


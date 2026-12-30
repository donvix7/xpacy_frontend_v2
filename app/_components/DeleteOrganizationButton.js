"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
    AlertTriangle,
    CheckCircle2,
    Loader2,
    RotateCcw,
    Trash2,
    X,
} from "lucide-react";
import Modal from "./Modal";
import { deleteOrganization, restoreOrganization } from "@/app/_lib/action";

const DELETE_MODES = [
    {
        value: "auto",
        label: "Auto (default)",
        description:
            "Archive when the organization has invoices, payments, or paid bookings; otherwise delete permanently.",
    },
    {
        value: "soft",
        label: "Soft delete (Archive)",
        description:
            "Always archive the organization so it can be restored later.",
    },
    {
        value: "hard",
        label: "Hard delete (Permanent)",
        description:
            "Always delete permanently — refused when payment data exists.",
    },
];

export default function DeleteOrganizationButton({
    organizationId,
    organizationName = "",
    organizationSlug = "",
    isArchived = false,
    redirectTo = "/auth/proceed",
    open: controlledOpen,
    onClose: controlledOnClose,
    hideTrigger = false,
}) {
    const router = useRouter();
    const isControlled = controlledOpen !== undefined;
    const [internalOpen, setInternalOpen] = useState(false);
    const open = isControlled ? Boolean(controlledOpen) : internalOpen;
    const [confirmInput, setConfirmInput] = useState("");
    const [mode, setMode] = useState("auto");
    const [isPending, setIsPending] = useState(false);
    const [isRestoring, setIsRestoring] = useState(false);
    const [showPostDeleteRestore, setShowPostDeleteRestore] = useState(false);

    useEffect(() => {
        if (isControlled && controlledOpen) {
            setConfirmInput("");
            setMode("auto");
            setShowPostDeleteRestore(false);
        }
    }, [isControlled, controlledOpen]);

    if (!organizationId) return null;

    const expectedName = String(organizationName || "").trim().toUpperCase();
    const cleanSlug = String(organizationSlug || "").trim();
    const isMatch =
        Boolean(expectedName) && confirmInput.trim() === expectedName;
    const hasMismatch = confirmInput.trim().length > 0 && !isMatch;
    const isBusy = isPending || isRestoring;

    const closeModal = () => {
        setConfirmInput("");
        setShowPostDeleteRestore(false);
        if (isControlled) {
            controlledOnClose?.();
        } else {
            setInternalOpen(false);
        }
    };

    const handleOpen = () => {
        setConfirmInput("");
        setMode("auto");
        setShowPostDeleteRestore(false);
        if (!isControlled) setInternalOpen(true);
    };

    const handleClose = () => {
        if (isBusy) return;
        closeModal();
    };

    const handleDelete = (e) => {
        e.preventDefault();
        if (!organizationId || !isMatch || isBusy) return;

        const dtoConfirm = cleanSlug || confirmInput.trim();
        setIsPending(true);
        toast.promise(
            deleteOrganization(organizationId, { confirm: dtoConfirm, mode }),
            {
                loading:
                    mode === "soft"
                        ? "Archiving organization..."
                        : "Deleting organization...",
                success: (res) => {
                    setIsPending(false);
                    if (!res?.success) {
                        throw new Error(
                            res?.message || "Failed to delete organization."
                        );
                    }
                    setConfirmInput("");
                    if (res?.softDeleted) {
                        setShowPostDeleteRestore(true);
                        router.refresh();
                        return (
                            res?.message || "Organization archived successfully!"
                        );
                    }
                    closeModal();
                    router.refresh();
                    if (redirectTo) {
                        router.push(redirectTo);
                    }
                    return (
                        res?.message || "Organization deleted successfully!"
                    );
                },
                error: (err) => {
                    setIsPending(false);
                    return err?.message || "Failed to delete organization.";
                },
            }
        );
    };

    const handleRestore = () => {
        if (!organizationId || isBusy) return;
        setIsRestoring(true);
        toast.promise(restoreOrganization(organizationId), {
            loading: "Restoring organization...",
            success: (res) => {
                setIsRestoring(false);
                if (!res?.success) {
                    throw new Error(
                        res?.message || "Failed to restore organization."
                    );
                }
                closeModal();
                router.refresh();
                return res?.message || "Organization restored successfully!";
            },
            error: (err) => {
                setIsRestoring(false);
                return err?.message || "Failed to restore organization.";
            },
        });
    };

    return (
        <>
            {!hideTrigger && (
                <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleOpen}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-red-400/35 bg-red-500/20 px-3.5 py-2 text-[12.5px] font-medium text-red-100 backdrop-blur-sm transition-colors hover:bg-red-500/35 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete organization
                </button>
            )}

            <Modal.Window
                open={open}
                onClose={handleClose}
                hideCloseButton
                closeOnOverlayClick={!isBusy}
                closeOnEscape={!isBusy}
                className="max-w-lg"
                ariaLabel={
                    showPostDeleteRestore
                        ? "Organization archived"
                        : "Delete organization"
                }
            >
                {showPostDeleteRestore ? (
                    <div className="bg-card p-6 text-left text-ink">
                        <div className="flex items-start justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                                    <CheckCircle2
                                        className="h-5 w-5"
                                        aria-hidden="true"
                                    />
                                </div>
                                <div>
                                    <h3 className="text-base font-semibold text-ink">
                                        Organization Archived
                                    </h3>
                                    <p className="text-xs text-mute">
                                        Soft deleted — you can restore it anytime.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                disabled={isBusy}
                                onClick={handleClose}
                                aria-label="Close modal"
                                className="cursor-pointer rounded-lg p-1.5 text-mute hover:bg-soft hover:text-ink disabled:opacity-50"
                            >
                                <X className="h-4 w-4" aria-hidden="true" />
                            </button>
                        </div>

                        <p className="mt-4 rounded-xl border border-line bg-soft/60 p-3.5 text-xs text-ink">
                            <span className="font-semibold">
                                {organizationName || "This organization"}
                            </span>{" "}
                            has been archived (soft deleted). Restore it now if
                            this was a mistake, or continue back to your
                            organizations list.
                        </p>

                        <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
                            <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                    closeModal();
                                    router.refresh();
                                    if (redirectTo) {
                                        router.push(redirectTo);
                                    }
                                }}
                                className="cursor-pointer rounded-lg border border-line bg-card px-4 py-2 text-xs font-semibold text-mute hover:bg-soft hover:text-ink disabled:opacity-50"
                            >
                                Continue
                            </button>
                            <button
                                type="button"
                                disabled={isBusy}
                                onClick={handleRestore}
                                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {isRestoring ? (
                                    <Loader2
                                        className="h-3.5 w-3.5 animate-spin"
                                        aria-hidden="true"
                                    />
                                ) : (
                                    <RotateCcw
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                    />
                                )}
                                <span>
                                    {isRestoring
                                        ? "Restoring..."
                                        : "Restore organization"}
                                </span>
                            </button>
                        </div>
                    </div>
                ) : (
                    <form
                        onSubmit={handleDelete}
                        className="bg-card p-6 text-left text-ink"
                    >
                        <div className="flex items-start justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600 dark:bg-red-950/40 dark:text-red-400">
                                    <AlertTriangle
                                        className="h-5 w-5"
                                        aria-hidden="true"
                                    />
                                </div>
                                <div>
                                    <h3 className="text-base font-semibold text-ink">
                                        Delete Organization
                                    </h3>
                                    <p className="text-xs text-mute">
                                        Choose a deletion mode and confirm below.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                disabled={isBusy}
                                onClick={handleClose}
                                aria-label="Close delete organization modal"
                                className="cursor-pointer rounded-lg p-1.5 text-mute hover:bg-soft hover:text-ink disabled:opacity-50"
                            >
                                <X className="h-4 w-4" aria-hidden="true" />
                            </button>
                        </div>

                        {/* Deletion mode */}
                        <div className="mt-4 space-y-2">
                            <p className="text-xs font-semibold text-ink">
                                Deletion mode
                            </p>
                            <div className="space-y-2">
                                {DELETE_MODES.map((opt) => {
                                    const active = mode === opt.value;
                                    return (
                                        <label
                                            key={opt.value}
                                            className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition-colors ${
                                                active
                                                    ? opt.value === "hard"
                                                        ? "border-red-500/60 bg-red-50/70 dark:bg-red-950/25"
                                                        : "border-primary/60 bg-primary/5"
                                                    : "border-line bg-canvas hover:bg-soft/60"
                                            }`}
                                        >
                                            <input
                                                type="radio"
                                                name="delete-org-mode"
                                                value={opt.value}
                                                checked={active}
                                                disabled={isBusy}
                                                onChange={() => setMode(opt.value)}
                                                className="mt-0.5 h-3.5 w-3.5 accent-primary"
                                            />
                                            <span className="min-w-0">
                                                <span className="block text-xs font-semibold text-ink">
                                                    {opt.label}
                                                </span>
                                                <span className="mt-0.5 block text-[11px] leading-relaxed text-mute">
                                                    {opt.description}
                                                </span>
                                            </span>
                                        </label>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="mt-4 space-y-1.5 rounded-xl border border-red-200 bg-red-50/70 p-3.5 text-xs text-ink dark:border-red-500/30 dark:bg-red-950/25">
                            <p>
                                To confirm, type the exact organization name in{" "}
                                <strong>ALL CAPS</strong>:
                            </p>
                            <p className="select-all font-mono text-sm font-bold text-red-600 dark:text-red-400">
                                {expectedName || "ORGANIZATION NAME UNAVAILABLE"}
                            </p>
                            {cleanSlug && (
                                <p className="pt-0.5 text-[11px] text-mute">
                                    Confirmation slug sent to server:{" "}
                                    <span className="font-mono text-ink">
                                        {cleanSlug}
                                    </span>
                                </p>
                            )}
                        </div>

                        <div className="mt-4 flex flex-col gap-1.5">
                            <label
                                htmlFor="confirm-delete-org-name"
                                className="text-xs font-semibold text-ink"
                            >
                                Organization name (ALL CAPS)
                            </label>
                            <input
                                id="confirm-delete-org-name"
                                type="text"
                                value={confirmInput}
                                onChange={(e) => setConfirmInput(e.target.value)}
                                placeholder={expectedName}
                                autoComplete="off"
                                spellCheck={false}
                                disabled={isBusy || !expectedName}
                                className={`rounded-lg border bg-canvas px-3 py-2.5 font-mono text-sm text-ink outline-none focus:border-red-500 disabled:opacity-60 ${
                                    hasMismatch ? "border-red-500" : "border-line"
                                }`}
                            />
                            {hasMismatch && (
                                <p className="text-[11px] font-medium text-red-600 dark:text-red-400">
                                    Please type the exact organization name in ALL CAPS to confirm.
                                </p>
                            )}
                        </div>

                        <div className="mt-5 flex items-center justify-end gap-2 border-t border-line pt-4">
                            <button
                                type="button"
                                disabled={isBusy}
                                onClick={handleClose}
                                className="cursor-pointer rounded-lg border border-line bg-card px-4 py-2 text-xs font-semibold text-mute hover:bg-soft hover:text-ink disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={!isMatch || isBusy}
                                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {isPending ? (
                                    <Loader2
                                        className="h-3.5 w-3.5 animate-spin"
                                        aria-hidden="true"
                                    />
                                ) : (
                                    <Trash2
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                    />
                                )}
                                <span>
                                    {isPending
                                        ? mode === "soft"
                                            ? "Archiving..."
                                            : "Deleting..."
                                        : mode === "soft"
                                          ? "Archive Organization"
                                          : "Delete Organization"}
                                </span>
                            </button>
                        </div>
                    </form>
                )}
            </Modal.Window>
        </>
    );
}

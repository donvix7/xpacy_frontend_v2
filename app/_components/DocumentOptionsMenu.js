"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
    AlertTriangle,
    ArrowUpRight,
    ExternalLink,
    Eye,
    Loader2,
    Trash2,
} from "lucide-react";
import { deleteDocument } from "@/app/_lib/action";
import Modal from "./Modal";
import OptionsMenu from "./OptionsMenu";

export default function DocumentOptionsMenu({
    documentId,
    documentName = "this document",
    documentUrl = null,
    detailHref = null,
    onPreview = null,
    canManage = true,
}) {
    const router = useRouter();
    const reactId = useId();
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [isPending, setIsPending] = useState(false);

    const hasPreview = typeof onPreview === "function";
    const hasDelete = Boolean(canManage && documentId);
    if (!detailHref && !documentUrl && !hasPreview && !hasDelete) return null;

    const handleDelete = () => {
        if (!documentId || isPending) return;
        setIsPending(true);
        toast.promise(deleteDocument(documentId), {
            loading: "Deleting document...",
            success: (res) => {
                setIsPending(false);
                if (!res?.success) {
                    throw new Error(res?.message || "Failed to delete document.");
                }
                setConfirmOpen(false);
                router.refresh();
                return res?.message || "Document deleted successfully!";
            },
            error: (err) => {
                setIsPending(false);
                return err?.message || "Failed to delete document.";
            },
        });
    };

    const menuId = `document-menu-${documentId || reactId}`;

    return (
        <>
            <OptionsMenu id={menuId}>
                {detailHref && (
                    <Link
                        href={detailHref}
                        data-close-menu="true"
                        className="w-full text-left"
                    >
                        <div
                            className={`flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-ink transition-colors hover:bg-soft ${
                                hasPreview || documentUrl || hasDelete ? "border-b border-line/60" : ""
                            }`}
                        >
                            <ArrowUpRight className="h-4 w-4 shrink-0 text-mute" aria-hidden="true" />
                            <span className="text-[13px] font-medium text-ink">
                                View document
                            </span>
                        </div>
                    </Link>
                )}

                {hasPreview && (
                    <button
                        type="button"
                        data-close-menu="true"
                        onClick={() => onPreview()}
                        className="w-full cursor-pointer text-left"
                    >
                        <div
                            className={`flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-ink transition-colors hover:bg-soft ${
                                documentUrl || hasDelete ? "border-b border-line/60" : ""
                            }`}
                        >
                            <Eye className="h-4 w-4 shrink-0 text-mute" aria-hidden="true" />
                            <span className="text-[13px] font-medium text-ink">
                                Preview
                            </span>
                        </div>
                    </button>
                )}

                {documentUrl && (
                    <a
                        href={documentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-close-menu="true"
                        className="w-full text-left"
                    >
                        <div
                            className={`flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-ink transition-colors hover:bg-soft ${
                                hasDelete ? "border-b border-line/60" : ""
                            }`}
                        >
                            <ExternalLink className="h-4 w-4 shrink-0 text-mute" aria-hidden="true" />
                            <span className="text-[13px] font-medium text-ink">
                                Open file
                            </span>
                        </div>
                    </a>
                )}

                {hasDelete && (
                    <button
                        type="button"
                        data-close-menu="true"
                        onClick={() => setConfirmOpen(true)}
                        className="w-full cursor-pointer text-left"
                    >
                        <div className="flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-red-600 transition-colors hover:bg-soft dark:text-red-400">
                            <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span className="text-[13px] font-medium">
                                Delete
                            </span>
                        </div>
                    </button>
                )}
            </OptionsMenu>

            <Modal.Window
                open={confirmOpen}
                onClose={() => !isPending && setConfirmOpen(false)}
                className="max-w-md"
                ariaLabel="Delete document confirmation"
            >
                <div className="p-6 text-left text-ink">
                    <div className="flex items-start gap-3 pr-8">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600 dark:bg-red-950/40 dark:text-red-400">
                            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <div>
                            <h3 className="text-base font-semibold text-ink">
                                Delete Document
                            </h3>
                            <p className="text-xs text-mute">
                                This action cannot be undone.
                            </p>
                        </div>
                    </div>

                    <p className="mt-4 rounded-xl border border-line bg-soft/60 p-3.5 text-xs text-ink">
                        Are you sure you want to permanently delete{" "}
                        <span className="font-semibold">{documentName}</span>?
                    </p>

                    <div className="mt-5 flex items-center justify-end gap-2 border-t border-line pt-4">
                        <button
                            type="button"
                            disabled={isPending}
                            onClick={() => setConfirmOpen(false)}
                            className="cursor-pointer rounded-lg border border-line bg-card px-4 py-2 text-xs font-semibold text-mute hover:bg-soft hover:text-ink"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={isPending}
                            onClick={handleDelete}
                            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                        >
                            {isPending ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>{isPending ? "Deleting..." : "Delete Document"}</span>
                        </button>
                    </div>
                </div>
            </Modal.Window>
        </>
    );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Archive, Eye, Globe, Loader2, PauseCircle, Pencil } from "lucide-react";
import OptionsMenu from "./OptionsMenu";
import { archiveListing, pauseListing, publishListing } from "@/app/_lib/action";

export default function ListingOptionsMenu({
    listingId,
    propertyId,
    detailsHref,
    editHref,
    currentStatus = "DRAFT",
}) {
    const router = useRouter();
    const [status, setStatus] = useState(
        String(currentStatus || "").trim().toUpperCase()
    );
    const [pendingAction, setPendingAction] = useState(null);

    useEffect(() => {
        setStatus(String(currentStatus || "").trim().toUpperCase());
    }, [currentStatus]);

    if (!listingId) return null;

    const isPublished = status === "PUBLISHED" || status === "ACTIVE";
    const isArchived = status === "ARCHIVED";

    const handlePublish = () => {
        if (pendingAction || isPublished) return;
        setPendingAction("publish");
        toast.promise(publishListing(listingId, propertyId), {
            loading: "Publishing listing...",
            success: (res) => {
                setPendingAction(null);
                if (!res?.success) {
                    throw new Error(res?.message || "Failed to publish listing.");
                }
                setStatus("PUBLISHED");
                router.refresh();
                return res?.message || "Listing published successfully!";
            },
            error: (err) => {
                setPendingAction(null);
                return err?.message || "Failed to publish listing.";
            },
        });
    };

    const handlePause = () => {
        if (pendingAction || !isPublished) return;
        setPendingAction("pause");
        toast.promise(pauseListing(listingId, propertyId), {
            loading: "Pausing listing...",
            success: (res) => {
                setPendingAction(null);
                if (!res?.success) {
                    throw new Error(res?.message || "Failed to pause listing.");
                }
                setStatus("PAUSED");
                router.refresh();
                return res?.message || "Listing paused successfully!";
            },
            error: (err) => {
                setPendingAction(null);
                return err?.message || "Failed to pause listing.";
            },
        });
    };

    const handleArchive = () => {
        if (pendingAction || isArchived) return;
        setPendingAction("archive");
        toast.promise(archiveListing(listingId, propertyId), {
            loading: "Archiving listing...",
            success: (res) => {
                setPendingAction(null);
                if (!res?.success) {
                    throw new Error(res?.message || "Failed to archive listing.");
                }
                setStatus("ARCHIVED");
                router.refresh();
                return res?.message || "Listing archived successfully!";
            },
            error: (err) => {
                setPendingAction(null);
                return err?.message || "Failed to archive listing.";
            },
        });
    };

    return (
        <OptionsMenu id={`listing-menu-${listingId}`}>
            <Link
                href={detailsHref}
                data-close-menu="true"
                className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium text-ink transition-colors hover:bg-soft"
            >
                <Eye className="h-4 w-4 text-mute" aria-hidden="true" />
                <span>View details</span>
            </Link>
            <button
                type="button"
                data-close-menu="true"
                disabled={Boolean(pendingAction) || isPublished}
                onClick={handlePublish}
                className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium text-ink transition-colors hover:bg-soft disabled:cursor-not-allowed disabled:opacity-50"
            >
                {pendingAction === "publish" ? (
                    <Loader2 className="h-4 w-4 animate-spin text-mute" aria-hidden="true" />
                ) : (
                    <Globe className="h-4 w-4 text-mute" aria-hidden="true" />
                )}
                <span>Publish listing</span>
            </button>
            <button
                type="button"
                data-close-menu="true"
                disabled={Boolean(pendingAction) || !isPublished}
                onClick={handlePause}
                className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium text-ink transition-colors hover:bg-soft disabled:cursor-not-allowed disabled:opacity-50"
            >
                {pendingAction === "pause" ? (
                    <Loader2 className="h-4 w-4 animate-spin text-mute" aria-hidden="true" />
                ) : (
                    <PauseCircle className="h-4 w-4 text-mute" aria-hidden="true" />
                )}
                <span>Pause listing</span>
            </button>
            <button
                type="button"
                data-close-menu="true"
                disabled={Boolean(pendingAction) || isArchived}
                onClick={handleArchive}
                className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium text-ink transition-colors hover:bg-soft disabled:cursor-not-allowed disabled:opacity-50"
            >
                {pendingAction === "archive" ? (
                    <Loader2 className="h-4 w-4 animate-spin text-mute" aria-hidden="true" />
                ) : (
                    <Archive className="h-4 w-4 text-mute" aria-hidden="true" />
                )}
                <span>Archive listing</span>
            </button>
            <Link
                href={editHref}
                data-close-menu="true"
                className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium text-ink transition-colors hover:bg-soft"
            >
                <Pencil className="h-4 w-4 text-mute" aria-hidden="true" />
                <span>Edit listing</span>
            </Link>
        </OptionsMenu>
    );
}

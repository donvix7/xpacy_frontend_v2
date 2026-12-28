"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Star, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import ConfirmDeleteModal from "./ConfirmDeleteModal";
import Modal from "./Modal";
import {
  createUnitReview,
  deleteReview,
  updateReview,
} from "@/app/_lib/action";

function getAuthorName(review) {
  const raw =
    review?.author ||
    review?.user ||
    review?.reviewer ||
    review?.customer ||
    review?.guest;
  if (typeof raw === "string") return raw.trim() || "Guest";
  if (raw && typeof raw === "object") {
    const full = [
      raw.firstName || raw.firstname || raw.first_name,
      raw.lastName || raw.lastname || raw.last_name,
    ]
      .filter(Boolean)
      .join(" ")
      .trim();
    return full || raw.name || raw.fullName || raw.email || "Guest";
  }
  return review?.authorName || review?.reviewerName || "Guest";
}

function getInitials(name) {
  const parts = String(name || "G")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0]?.[0] || "G").toUpperCase();
}

function formatDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString("en-NG", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

function getReviewId(review) {
  return String(review?.id || review?._id || "").trim();
}

function computeSummaryData(reviews, summary) {
  const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

  const rawDist =
    summary?.distribution ||
    summary?.starDistribution ||
    summary?.breakdown ||
    summary?.ratings ||
    null;

  if (rawDist && typeof rawDist === "object") {
    if (Array.isArray(rawDist)) {
      for (const entry of rawDist) {
        const star = Number(entry?.rating ?? entry?.star ?? entry?.stars);
        const count = Number(entry?.count ?? entry?.total ?? 0);
        if (star >= 1 && star <= 5 && Number.isFinite(count)) {
          counts[Math.round(star)] = count;
        }
      }
    } else {
      for (let star = 1; star <= 5; star += 1) {
        const val = Number(rawDist[star] ?? rawDist[String(star)] ?? 0);
        if (Number.isFinite(val)) counts[star] = val;
      }
    }
  } else {
    for (const r of reviews) {
      const star = Math.round(Number(r?.rating || 0));
      if (star >= 1 && star <= 5) counts[star] += 1;
    }
  }

  const summedCount = Object.values(counts).reduce((a, b) => a + b, 0);
  const totalCount = Number(
    summary?.totalReviews ?? summary?.reviewCount ?? summary?.count ?? summary?.total ?? summedCount
  );
  const effectiveTotal =
    Number.isFinite(totalCount) && totalCount > 0 ? totalCount : summedCount;

  let avg = Number(
    summary?.averageRating ?? summary?.average ?? summary?.avgRating ?? NaN
  );
  if (!Number.isFinite(avg)) {
    const weighted =
      counts[5] * 5 + counts[4] * 4 + counts[3] * 3 + counts[2] * 2 + counts[1] * 1;
    avg = effectiveTotal > 0 ? weighted / effectiveTotal : 0;
  }

  return {
    averageRating: avg,
    totalCount: effectiveTotal,
    counts,
  };
}

function StarRow({ rating = 0, size = "h-4 w-4" }) {
  const rounded = Math.round(Number(rating) || 0);
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          aria-hidden="true"
          className={`${size} ${
            star <= rounded
              ? "fill-amber-400 text-amber-400"
              : "text-line"
          }`}
        />
      ))}
    </span>
  );
}

function StarPicker({ value, onChange, disabled = false }) {
  const [hovered, setHovered] = useState(0);
  const active = hovered || value;

  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={disabled}
          onMouseEnter={() => setHovered(star)}
          onMouseLeave={() => setHovered(0)}
          onClick={() => onChange(star)}
          aria-label={`Rate ${star} star${star === 1 ? "" : "s"}`}
          className="cursor-pointer p-0.5 transition-transform hover:scale-110 disabled:cursor-not-allowed"
        >
          <Star
            className={`h-6 w-6 ${
              star <= active
                ? "fill-amber-400 text-amber-400"
                : "text-mute/40"
            }`}
            aria-hidden="true"
          />
        </button>
      ))}
      <span className="ml-2 font-mono text-xs font-semibold text-mute">
        {value > 0 ? `${value} / 5` : "Select rating"}
      </span>
    </div>
  );
}

export default function ListingReviewsSection({
  unitId = "",
  lockedBookingId = "",
  initialReviews = [],
  initialSummary = null,
  userBookings = [],
  isAuthenticated = false,
  currentUserId = "",
  currentUserEmail = "",
  revalidateTarget = "",
  allowCreate = true,
  allowManageAll = false,
  title = "Reviews",
}) {
  const router = useRouter();
  const reviews = useMemo(
    () => (Array.isArray(initialReviews) ? initialReviews : []),
    [initialReviews]
  );
  const bookings = useMemo(
    () => (Array.isArray(userBookings) ? userBookings : []),
    [userBookings]
  );
  const cleanLockedBookingId = String(lockedBookingId || "").trim();
  const hasReviewedLockedBooking = useMemo(() => {
    if (!cleanLockedBookingId) return false;
    return reviews.some(
      (r) =>
        String(r?.bookingId || r?.booking?.id || r?.booking?._id || "").trim() ===
        cleanLockedBookingId
    );
  }, [reviews, cleanLockedBookingId]);

  const summary = useMemo(
    () => computeSummaryData(reviews, initialSummary),
    [reviews, initialSummary]
  );

  // Create form state
  const [rating, setRating] = useState(5);
  const [bookingId, setBookingId] = useState(() =>
    String(bookings[0]?.id || bookings[0]?._id || "").trim()
  );
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Edit state
  const [editingId, setEditingId] = useState("");
  const [editRating, setEditRating] = useState(5);
  const [editComment, setEditComment] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete state
  const [deletingReview, setDeletingReview] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const canModifyReview = (review) => {
    if (allowManageAll) return true;
    const revUserId = String(
      review?.userId ||
        review?.authorId ||
        review?.user?.id ||
        review?.user?._id ||
        review?.author?.id ||
        ""
    ).trim();
    const revEmail = String(
      review?.user?.email || review?.author?.email || review?.reviewer?.email || ""
    )
      .trim()
      .toLowerCase();
    if (currentUserId && revUserId && revUserId === String(currentUserId).trim()) {
      return true;
    }
    if (
      currentUserEmail &&
      revEmail &&
      revEmail === String(currentUserEmail).trim().toLowerCase()
    ) {
      return true;
    }
    return false;
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (submitting || !unitId) return;

    if (!rating || rating < 1 || rating > 5) {
      toast.error("Please select a star rating between 1 and 5.");
      return;
    }
    if (!comment.trim()) {
      toast.error("Please enter your review comment.");
      return;
    }

    setSubmitting(true);
    try {
      const targetBookingId = cleanLockedBookingId || bookingId.trim();
      const res = await createUnitReview(
        unitId,
        {
          ...(targetBookingId ? { bookingId: targetBookingId } : {}),
          rating,
          comment: comment.trim(),
        },
        revalidateTarget
      );

      if (!res?.success) {
        toast.error(res?.message || "Failed to post review.");
        return;
      }

      toast.success("Review submitted.");
      setComment("");
      setRating(5);
      router.refresh();
    } catch (err) {
      toast.error(err?.message || "Failed to post review.");
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (review) => {
    const rid = getReviewId(review);
    setEditingId(rid);
    setEditRating(Math.max(1, Math.min(5, Math.round(Number(review?.rating) || 5))));
    setEditComment(String(review?.comment || review?.content || review?.text || ""));
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingId || savingEdit) return;
    if (!editComment.trim()) {
      toast.error("Review comment cannot be empty.");
      return;
    }

    setSavingEdit(true);
    try {
      const res = await updateReview(
        editingId,
        {
          rating: editRating,
          comment: editComment.trim(),
        },
        revalidateTarget
      );
      if (!res?.success) {
        toast.error(res?.message || "Failed to update review.");
        return;
      }

      toast.success("Review updated.");
      setEditingId("");
      router.refresh();
    } catch (err) {
      toast.error(err?.message || "Failed to update review.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingReview || isDeleting) return;
    const rid = getReviewId(deletingReview);
    if (!rid) {
      toast.error("Review ID is missing.");
      return;
    }

    setIsDeleting(true);
    try {
      const res = await deleteReview(rid, revalidateTarget);
      if (!res?.success) {
        toast.error(res?.message || "Failed to delete review.");
        return;
      }

      toast.success("Review deleted.");
      setDeletingReview(null);
      router.refresh();
    } catch (err) {
      toast.error(err?.message || "Failed to delete review.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <section
        aria-label={title}
        className="overflow-hidden rounded-2xl border border-line bg-card shadow-sm"
      >
        {/* Header & summary */}
        <div className="border-b border-line px-5 py-5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-ink">{title}</h2>
            <span className="font-mono text-xs text-mute">
              {summary.totalCount.toLocaleString()}{" "}
              {summary.totalCount === 1 ? "review" : "reviews"}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-[auto_1fr] sm:items-center">
            <div className="flex flex-col items-start gap-1">
              <p className="font-mono text-4xl font-bold leading-none text-ink tabular-nums">
                {summary.totalCount > 0 ? summary.averageRating.toFixed(1) : "0.0"}
              </p>
              <StarRow rating={summary.averageRating} size="h-4 w-4" />
              <p className="text-xs text-mute">
                Based on {summary.totalCount.toLocaleString()}{" "}
                {summary.totalCount === 1 ? "rating" : "ratings"}
              </p>
            </div>

            <div className="space-y-1.5">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = summary.counts[star] || 0;
                const pct =
                  summary.totalCount > 0
                    ? Math.round((count / summary.totalCount) * 100)
                    : 0;
                return (
                  <div key={star} className="flex items-center gap-2.5 text-xs">
                    <span className="w-8 shrink-0 font-mono font-semibold text-ink">
                      {star} ★
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-soft">
                      <div
                        className="h-full rounded-full bg-amber-400 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-10 shrink-0 text-right font-mono text-mute tabular-nums">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Create review form */}
        {allowCreate && unitId && (
          <div className="border-b border-line bg-canvas/50 px-5 py-5 sm:px-6">
            {!isAuthenticated ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-mute">
                  Sign in to leave a review for this listing.
                </p>
                <Link
                  href={`/auth/log-in?returnTo=${encodeURIComponent(
                    revalidateTarget || "/"
                  )}`}
                  className="inline-flex items-center rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                >
                  Log in to review
                </Link>
              </div>
            ) : hasReviewedLockedBooking ? (
              <p className="text-sm text-mute">
                You have already reviewed this stay. You can edit or delete your
                review below.
              </p>
            ) : (
              <form onSubmit={handleCreateSubmit} className="space-y-4">
                <p className="text-sm font-semibold text-ink">Write a review</p>

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <StarPicker
                    value={rating}
                    onChange={setRating}
                    disabled={submitting}
                  />

                  {!cleanLockedBookingId && (
                    bookings.length > 0 ? (
                      <label className="flex flex-col gap-1 text-xs font-semibold text-mute">
                        Booking
                        <select
                          value={bookingId}
                          onChange={(e) => setBookingId(e.target.value)}
                          className="rounded-lg border border-line bg-card px-3 py-1.5 text-xs font-normal text-ink outline-none focus:border-primary"
                        >
                          {bookings.map((b) => {
                            const bid = String(b?.id || b?._id || "").trim();
                            if (!bid) return null;
                            const label = b?.checkIn
                              ? `Stay ${formatDate(b.checkIn)}`
                              : `Booking ${bid.slice(0, 8)}`;
                            return (
                              <option key={bid} value={bid}>
                                {label}
                              </option>
                            );
                          })}
                        </select>
                      </label>
                    ) : (
                      <label className="flex flex-col gap-1 text-xs font-semibold text-mute">
                        Booking ID (if applicable)
                        <input
                          type="text"
                          value={bookingId}
                          onChange={(e) => setBookingId(e.target.value)}
                          placeholder="Paste booking ID"
                          className="rounded-lg border border-line bg-card px-3 py-1.5 font-mono text-xs font-normal text-ink outline-none focus:border-primary"
                        />
                      </label>
                    )
                  )}
                </div>

                <textarea
                  rows={3}
                  required
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share your experience staying at or viewing this unit..."
                  className="w-full rounded-xl border border-line bg-card px-4 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-mute focus:border-primary"
                />

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting || !comment.trim()}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submitting && (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    )}
                    <span>{submitting ? "Submitting..." : "Submit review"}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Reviews list */}
        <div className="divide-y divide-line/70 px-5 sm:px-6">
          {reviews.length === 0 ? (
            <div className="py-10 text-center text-sm text-mute">
              No reviews yet.
            </div>
          ) : (
            reviews.map((review, index) => {
              const rid = getReviewId(review);
              const author = getAuthorName(review);
              const unitNum = review?.unit?.unitNumber;
              const isEditing = rid && editingId === rid;
              const canEditDelete = rid && canModifyReview(review);
              const text = String(
                review?.comment || review?.content || review?.text || ""
              ).trim();

              return (
                <article key={rid || index} className="py-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-soft text-xs font-bold text-ink ring-1 ring-line">
                        {getInitials(author)}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-ink">
                            {author}
                          </span>
                          {unitNum && (
                            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                              Unit {unitNum}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2.5">
                          <StarRow rating={review?.rating} size="h-3.5 w-3.5" />
                          <span className="font-mono text-xs text-mute">
                            {formatDate(review?.createdAt || review?.updatedAt)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {canEditDelete && !isEditing && (
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(review)}
                          aria-label="Edit review"
                          className="cursor-pointer rounded-lg border border-line p-1.5 text-mute transition-colors hover:bg-soft hover:text-ink"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingReview(review)}
                          aria-label="Delete review"
                          className="cursor-pointer rounded-lg border border-red-200 p-1.5 text-red-600 transition-colors hover:bg-red-50 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>

                  {isEditing ? (
                    <form onSubmit={handleSaveEdit} className="mt-3 space-y-3 pl-12">
                      <StarPicker
                        value={editRating}
                        onChange={setEditRating}
                        disabled={savingEdit}
                      />
                      <textarea
                        rows={3}
                        required
                        value={editComment}
                        onChange={(e) => setEditComment(e.target.value)}
                        className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-primary"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          disabled={savingEdit}
                          onClick={() => setEditingId("")}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-ink hover:bg-soft"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={savingEdit || !editComment.trim()}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                        >
                          {savingEdit && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          )}
                          Save
                        </button>
                      </div>
                    </form>
                  ) : (
                    <p className="mt-2.5 pl-12 whitespace-pre-line text-sm leading-relaxed text-ink">
                      {text || "No comment provided."}
                    </p>
                  )}
                </article>
              );
            })
          )}
        </div>
      </section>

      <Modal.Window
        open={Boolean(deletingReview)}
        onClose={() => !isDeleting && setDeletingReview(null)}
        hideCloseButton
        closeOnOverlayClick={!isDeleting}
        closeOnEscape={!isDeleting}
        className="max-w-md"
        ariaLabel="Confirm delete review"
      >
        {deletingReview && (
          <ConfirmDeleteModal
            heading="Delete review?"
            description="Are you sure you want to delete this review? This action cannot be undone."
            confirmLabel="Delete"
            cancelLabel="Keep review"
            icon={Trash2}
            variant="danger"
            onConfirm={() => void handleConfirmDelete()}
            onClose={() => setDeletingReview(null)}
            isPending={isDeleting}
          />
        )}
      </Modal.Window>
    </>
  );
}

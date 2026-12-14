"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Heart, MessageCircle, Send, Share2 } from "lucide-react";

function normalizeAuthor(rawAuthor) {
  if (!rawAuthor) return "Guest";
  if (typeof rawAuthor === "string") return rawAuthor.trim() || "Guest";
  const full = [
    rawAuthor.firstName || rawAuthor.firstname,
    rawAuthor.lastName || rawAuthor.lastname,
  ]
    .filter(Boolean)
    .join(" ")
    .trim();
  return full || rawAuthor.name || rawAuthor.username || rawAuthor.email || "Guest";
}

function normalizeComment(comment, index) {
  if (!comment || typeof comment !== "object") {
    return {
      id: `comment-${index}`,
      author: "Guest",
      text: String(comment || ""),
      createdAt: new Date().toISOString(),
      likes: 0,
      liked: false,
    };
  }
  return {
    id: String(comment.id || comment._id || `comment-${index}`),
    author: normalizeAuthor(comment.author || comment.user || comment.authorName),
    text: String(comment.content || comment.text || comment.comment || comment.message || "").trim(),
    createdAt: comment.createdAt || comment.created_at || new Date().toISOString(),
    likes: Number(comment.likesCount ?? comment.likes ?? 0) || 0,
    liked: Boolean(comment.isLiked ?? comment.liked),
  };
}

function getInitials(name) {
  const parts = String(name || "G")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0]?.[0] || "G").toUpperCase();
}

function formatRelativeTime(isoString) {
  if (!isoString) return "Just now";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "Just now";
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d`;
  return date.toLocaleDateString("en-NG", { month: "short", day: "numeric" });
}

export default function ListingCommentsSection({
  listingKey,
  initialLikes = 0,
  initialLiked = false,
  initialComments = [],
  currentUserName = "",
}) {
  const storageKey = `xpacy-listing-engagement:${listingKey || "default"}`;
  const inputRef = useRef(null);

  const normalizedInitial = Array.isArray(initialComments)
    ? initialComments.map(normalizeComment).filter((c) => c.text)
    : [];

  const [liked, setLiked] = useState(Boolean(initialLiked));
  const [likesCount, setLikesCount] = useState(Math.max(0, Number(initialLikes) || 0));
  const [comments, setComments] = useState(normalizedInitial);
  const [draft, setDraft] = useState("");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed?.liked === "boolean") setLiked(parsed.liked);
        if (typeof parsed?.likesCount === "number" && Number.isFinite(parsed.likesCount)) {
          setLikesCount(Math.max(0, parsed.likesCount));
        }
        if (Array.isArray(parsed?.comments)) {
          const saved = parsed.comments.map(normalizeComment).filter((c) => c.text);
          const mergedIds = new Set(saved.map((c) => c.id));
          const remainingInitial = normalizedInitial.filter((c) => !mergedIds.has(c.id));
          setComments([...saved, ...remainingInitial]);
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({ liked, likesCount, comments })
      );
    } catch {
      // ignore storage errors
    }
  }, [storageKey, liked, likesCount, comments, hydrated]);

  const handleToggleLike = () => {
    setLiked((prevLiked) => {
      const nextLiked = !prevLiked;
      setLikesCount((prevCount) => Math.max(0, prevCount + (nextLiked ? 1 : -1)));
      return nextLiked;
    });
  };

  const handleToggleCommentLike = (commentId) => {
    setComments((prev) =>
      prev.map((item) => {
        if (item.id !== commentId) return item;
        const nextLiked = !item.liked;
        return {
          ...item,
          liked: nextLiked,
          likes: Math.max(0, (item.likes || 0) + (nextLiked ? 1 : -1)),
        };
      })
    );
  };

  const handleAddComment = (event) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;

    const newComment = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      author: currentUserName || "Guest",
      text,
      createdAt: new Date().toISOString(),
      likes: 0,
      liked: false,
    };

    setComments((prev) => [newComment, ...prev]);
    setDraft("");
    toast.success("Comment posted");
  };

  const handleShare = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(window.location.href);
        toast.success("Listing link copied");
      }
    } catch {
      toast.error("Could not copy link");
    }
  };

  return (
    <section
      aria-label="Likes and comments"
      className="overflow-hidden rounded-2xl border border-line bg-card shadow-sm"
    >
      {/* Top engagement bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5 sm:px-6">
        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={handleToggleLike}
            aria-pressed={liked}
            className="group inline-flex cursor-pointer items-center gap-2 text-sm font-semibold transition-colors"
          >
            <Heart
              aria-hidden="true"
              className={`h-5 w-5 transition-transform duration-150 group-active:scale-125 ${
                liked
                  ? "fill-rose-500 text-rose-500"
                  : "text-slate-700 group-hover:text-rose-500 dark:text-slate-200 dark:group-hover:text-rose-400"
              }`}
            />
            <span className="tabular-nums text-slate-900 dark:text-white">
              {likesCount.toLocaleString()}{" "}
              <span className="font-normal text-slate-600 dark:text-slate-300">
                {likesCount === 1 ? "like" : "likes"}
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => inputRef.current?.focus()}
            className="group inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-700 transition-colors hover:text-primary dark:text-slate-200 dark:hover:text-white"
          >
            <MessageCircle aria-hidden="true" className="h-5 w-5" />
            <span className="tabular-nums text-slate-900 dark:text-white">
              {comments.length.toLocaleString()}{" "}
              <span className="font-normal text-slate-600 dark:text-slate-300">
                {comments.length === 1 ? "comment" : "comments"}
              </span>
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => void handleShare()}
          aria-label="Share listing link"
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-soft/50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-soft hover:text-slate-900 dark:text-slate-200 dark:hover:text-white"
        >
          <Share2 aria-hidden="true" className="h-3.5 w-3.5" />
          Share
        </button>
      </div>

      {/* Comments list */}
      <div className="max-h-[380px] divide-y divide-line/70 overflow-y-auto px-5 sm:px-6">
        {comments.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No comments yet. Be the first to share your thoughts or ask a question.
          </div>
        ) : (
          comments.map((item) => (
            <div key={item.id} className="flex items-start justify-between gap-3 py-4">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-soft text-[11px] font-bold text-slate-900 ring-1 ring-line dark:text-white">
                  {getInitials(item.author)}
                </span>
                <div className="min-w-0">
                  <p className="text-sm leading-relaxed">
                    <span className="mr-2 font-semibold text-slate-900 dark:text-white">
                      {item.author}
                    </span>
                    <span className="break-words text-slate-700 dark:text-slate-200">
                      {item.text}
                    </span>
                  </p>
                  <div className="mt-1 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span>{formatRelativeTime(item.createdAt)}</span>
                    {item.likes > 0 && (
                      <span className="tabular-nums font-medium">
                        {item.likes.toLocaleString()} {item.likes === 1 ? "like" : "likes"}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                aria-label={item.liked ? "Unlike comment" : "Like comment"}
                aria-pressed={item.liked}
                onClick={() => handleToggleCommentLike(item.id)}
                className="mt-1 shrink-0 cursor-pointer p-1 text-slate-400 transition-colors hover:text-rose-500"
              >
                <Heart
                  aria-hidden="true"
                  className={`h-3.5 w-3.5 ${
                    item.liked ? "fill-rose-500 text-rose-500" : ""
                  }`}
                />
              </button>
            </div>
          ))
        )}
      </div>

      {/* Add comment bar */}
      <form
        onSubmit={handleAddComment}
        className="flex items-center gap-2.5 border-t border-line px-5 py-3.5 sm:px-6"
      >
        <input
          ref={inputRef}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add a comment..."
          aria-label="Add a comment"
          className="min-w-0 flex-1 rounded-xl border border-line bg-soft/50 px-4 py-2.5 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/15 dark:text-white"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          aria-label="Post comment"
          title="Post comment"
          className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-primary text-white transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-side-active"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>
    </section>
  );
}

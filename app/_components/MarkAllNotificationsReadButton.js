"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { CheckCheck, Loader2 } from "lucide-react";
import { markAllAsRead } from "@/app/_lib/action";

export default function MarkAllNotificationsReadButton({
  unreadCount = 0,
  variant = "hero",
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const count = Number(unreadCount) || 0;
  const isDisabled = loading || count <= 0;

  const handleClick = async () => {
    if (isDisabled) return;
    setLoading(true);
    try {
      const result = await markAllAsRead();
      if (!result?.success) {
        toast.error(result?.message || "Failed to mark all notifications as read.");
        return;
      }
      toast.success(result.message || "All notifications marked as read.");
      router.refresh();
    } catch (error) {
      toast.error(error?.message || "Failed to mark all notifications as read.");
    } finally {
      setLoading(false);
    }
  };

  const baseClass =
    "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-[13px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50";
  const variantClass =
    variant === "surface"
      ? "border border-gray-300 bg-white text-ink hover:bg-gray-50"
      : "border border-white/25 bg-white/10 text-white backdrop-blur-sm hover:bg-white/20";

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isDisabled}
      title={count <= 0 ? "All notifications are already read" : "Mark all notifications as read"}
      className={`${baseClass} ${variantClass}`}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        <CheckCheck className="h-4 w-4" aria-hidden="true" />
      )}
      <span>{loading ? "Marking..." : "Mark all as read"}</span>
    </button>
  );
}

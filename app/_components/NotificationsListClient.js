"use client";

import { useMemo, useState } from "react";
import { Check, CheckCheck, Search, X } from "lucide-react";
import NotificationItem from "./NotificationItem";
import EmptyState from "./EmptyState";
import {
  NOTIFICATION_PRIORITY_LEGEND,
  getNotificationChannel,
  getNotificationDeliveryStatus,
  getNotificationPriority,
  isNotificationRead,
} from "@/app/_lib/notification-utils";

const CHANNEL_OPTIONS = [
  { value: "ALL", label: "All channels" },
  { value: "IN_APP", label: "In-App" },
  { value: "EMAIL", label: "Email" },
  { value: "SMS", label: "SMS" },
  { value: "PUSH", label: "Push" },
];

const PRIORITY_OPTIONS = [
  { value: "ALL", label: "All priorities" },
  { value: "URGENT", label: "Urgent" },
  { value: "HIGH", label: "High" },
  { value: "NORMAL", label: "Normal" },
  { value: "LOW", label: "Low" },
];

export default function NotificationsListClient({
  notifications = [],
  showFilters = true,
  compact = false,
  emptyMessage = "No notifications yet.",
}) {
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [channelFilter, setChannelFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [markedReadIds, setMarkedReadIds] = useState(() => new Set());

  const normalizedList = useMemo(() => {
    const raw = Array.isArray(notifications) ? notifications.filter(Boolean) : [];
    return raw.map((item) => {
      const id = String(item?.id || item?.notificationId || item?._id || "");
      const read = isNotificationRead(item) || (id !== "" && markedReadIds.has(id));
      return { item, id, read };
    });
  }, [notifications, markedReadIds]);

  const counts = useMemo(() => {
    const total = normalizedList.length;
    const read = normalizedList.filter((entry) => entry.read).length;
    return { total, read, unread: total - read };
  }, [normalizedList]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return normalizedList.filter(({ item, read }) => {
      if (statusFilter === "UNREAD" && read) return false;
      if (statusFilter === "READ" && !read) return false;

      if (channelFilter !== "ALL") {
        const channel = getNotificationChannel(item);
        if (channel.key !== channelFilter) return false;
      }

      if (priorityFilter !== "ALL") {
        const priority = getNotificationPriority(item);
        if (!priority || priority.key !== priorityFilter) return false;
      }

      if (q) {
        const channel = getNotificationChannel(item);
        const priority = getNotificationPriority(item);
        const delivery = getNotificationDeliveryStatus(item);
        const haystack = [
          item?.title,
          item?.message,
          item?.body,
          channel?.label,
          channel?.key,
          priority?.label,
          priority?.key,
          delivery?.label,
          delivery?.key,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [normalizedList, statusFilter, channelFilter, priorityFilter, searchQuery]);

  const hasActiveFilters =
    statusFilter !== "ALL" ||
    channelFilter !== "ALL" ||
    priorityFilter !== "ALL" ||
    searchQuery.trim() !== "";

  const clearFilters = () => {
    setStatusFilter("ALL");
    setChannelFilter("ALL");
    setPriorityFilter("ALL");
    setSearchQuery("");
  };

  const handleMarkedRead = (id) => {
    if (!id) return;
    setMarkedReadIds((prev) => {
      const next = new Set(prev);
      next.add(String(id));
      return next;
    });
  };

  if (normalizedList.length === 0) {
    return <EmptyState message={emptyMessage} />;
  }

  return (
    <div className="space-y-4">
      {showFilters ? (
        <div className="flex flex-col gap-3 rounded-xl border border-gray-200/80 bg-gray-50/70 p-3 sm:p-3.5">
          {/* Top row: Status segmented tabs + search */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div
              role="tablist"
              aria-label="Filter notifications by read status"
              className="inline-flex w-full items-center gap-1 rounded-lg border border-gray-200 bg-white p-1 sm:w-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={statusFilter === "ALL"}
                onClick={() => setStatusFilter("ALL")}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors sm:flex-initial ${
                  statusFilter === "ALL"
                    ? "bg-side text-white shadow-xs"
                    : "text-gray-600 hover:bg-gray-100 hover:text-ink"
                }`}
              >
                <span>All</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums ${
                    statusFilter === "ALL"
                      ? "bg-white/20 text-white"
                      : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {counts.total}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={statusFilter === "UNREAD"}
                onClick={() => setStatusFilter("UNREAD")}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors sm:flex-initial ${
                  statusFilter === "UNREAD"
                    ? "bg-side text-white shadow-xs"
                    : "text-gray-600 hover:bg-gray-100 hover:text-ink"
                }`}
              >
                <Check
                  className={`h-3.5 w-3.5 ${
                    statusFilter === "UNREAD" ? "text-white/80" : "text-gray-400"
                  }`}
                  aria-hidden="true"
                />
                <span>Unread</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums ${
                    statusFilter === "UNREAD"
                      ? "bg-white/20 text-white"
                      : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {counts.unread}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={statusFilter === "READ"}
                onClick={() => setStatusFilter("READ")}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors sm:flex-initial ${
                  statusFilter === "READ"
                    ? "bg-side text-white shadow-xs"
                    : "text-gray-600 hover:bg-gray-100 hover:text-ink"
                }`}
              >
                <CheckCheck
                  className={`h-3.5 w-3.5 ${
                    statusFilter === "READ" ? "text-emerald-300" : "text-emerald-600"
                  }`}
                  aria-hidden="true"
                />
                <span>Read</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums ${
                    statusFilter === "READ"
                      ? "bg-white/20 text-white"
                      : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {counts.read}
                </span>
              </button>
            </div>

            {/* Search input */}
            <div className="relative w-full lg:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title or message..."
                aria-label="Search notifications"
                className="w-full rounded-lg border border-gray-200 bg-white py-2 pl-9 pr-8 text-[13px] text-ink placeholder:text-gray-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>

          {/* Bottom row: Channel pills + Priority selector */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {CHANNEL_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setChannelFilter(opt.value)}
                  className={`rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                    channelFilter === opt.value
                      ? "border-primary bg-primary text-white"
                      : "border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:text-ink"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                aria-label="Filter by priority"
                className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-[12px] font-medium text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
              >
                {PRIORITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[12px] font-medium text-gray-500 transition-colors hover:bg-gray-200/60 hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {/* Color guide legend */}
      <div
        aria-label="Notification color guide"
        className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-gray-200/80 bg-white px-3 py-2 text-[11.5px] text-gray-600"
      >
        <span className="font-semibold uppercase tracking-[0.08em] text-[10.5px] text-gray-500">
          Color guide:
        </span>
        {NOTIFICATION_PRIORITY_LEGEND.map((item) => {
          const isReadLegend = item.kind === "status";
          const isActive =
            showFilters &&
            (isReadLegend
              ? statusFilter === "READ"
              : priorityFilter === item.key && statusFilter !== "READ");
          if (showFilters) {
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  if (isReadLegend) {
                    setPriorityFilter("ALL");
                    setStatusFilter((prev) => (prev === "READ" ? "ALL" : "READ"));
                  } else {
                    if (statusFilter === "READ") setStatusFilter("ALL");
                    setPriorityFilter((prev) =>
                      prev === item.key ? "ALL" : item.key
                    );
                  }
                }}
                aria-pressed={isActive}
                title={
                  isReadLegend
                    ? "Filter read notifications"
                    : `Filter by ${item.label.toLowerCase()} priority`
                }
                className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 transition-all ${
                  isActive
                    ? `${item.swatch} font-semibold text-ink ring-2 ring-ink/15`
                    : "border-transparent hover:border-gray-200 hover:bg-gray-50"
                }`}
              >
                <span
                  className={`h-3 w-3 shrink-0 rounded-sm border ${item.swatch}`}
                  aria-hidden="true"
                />
                <span>{item.description}</span>
              </button>
            );
          }
          return (
            <span
              key={item.key}
              className="inline-flex items-center gap-1.5"
            >
              <span
                className={`h-3 w-3 shrink-0 rounded-sm border ${item.swatch}`}
                aria-hidden="true"
              />
              <span>{item.description}</span>
            </span>
          );
        })}
      </div>

      {/* Notification Cards */}
      {filteredList.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-200 bg-white px-4 py-10 text-center">
          <p className="text-[13.5px] font-medium text-gray-600">
            No notifications match your current filters.
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-[12.5px] font-medium text-ink transition-colors hover:bg-gray-50"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {filteredList.map(({ item, id }, index) => (
            <NotificationItem
              notification={item}
              compact={compact}
              onMarkedRead={handleMarkedRead}
              key={id || index}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

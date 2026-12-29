"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { BellPlus, Loader2, Megaphone, Search, Send, X } from "lucide-react";
import Modal from "./Modal";
import { createNotification, sendBulkNotification } from "@/app/_lib/action";

const CHANNELS = [
  { value: "IN_APP", label: "In-App" },
  { value: "EMAIL", label: "Email" },
  { value: "SMS", label: "SMS" },
  { value: "PUSH", label: "Push" },
];

const PRIORITIES = [
  { value: "LOW", label: "Low" },
  { value: "NORMAL", label: "Normal" },
  { value: "HIGH", label: "High" },
  { value: "URGENT", label: "Urgent" },
];

const emptyCreateForm = {
  title: "",
  message: "",
  channel: "IN_APP",
  priority: "NORMAL",
  broadcast: false,
  manualUserIds: "",
  scheduledAt: "",
  expiresAt: "",
  dataJson: "",
};

const emptyBulkForm = {
  title: "",
  message: "",
  channel: "IN_APP",
  priority: "NORMAL",
  dataJson: "",
};

function getUserOption(user) {
  const id = String(user?.id || user?._id || user?.userId || "").trim();
  if (!id) return null;
  const fullName = [
    user?.firstName || user?.firstname || user?.first_name,
    user?.lastName || user?.lastname || user?.last_name,
  ]
    .filter(Boolean)
    .join(" ")
    .trim();
  const name = fullName || user?.name || user?.username || user?.email || id;
  const email = String(user?.email || "").trim();
  return { id, name, email };
}

function parseOptionalJsonObject(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return { ok: true, value: undefined };
  try {
    const parsed = JSON.parse(trimmed);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        ok: false,
        error: 'Additional data must be a valid JSON object (e.g. {"key": "value"}).',
      };
    }
    return { ok: true, value: parsed };
  } catch {
    return {
      ok: false,
      error: "Additional data must be valid JSON.",
    };
  }
}

export default function AdminNotificationActions({ users = [] }) {
  const router = useRouter();

  const userOptions = useMemo(() => {
    const list = Array.isArray(users) ? users : [];
    const seen = new Set();
    const result = [];
    for (const u of list) {
      const opt = getUserOption(u);
      if (!opt || seen.has(opt.id)) continue;
      seen.add(opt.id);
      result.push(opt);
    }
    return result;
  }, [users]);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(emptyCreateForm);
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [userSearch, setUserSearch] = useState("");
  const [creating, setCreating] = useState(false);

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkForm, setBulkForm] = useState(emptyBulkForm);
  const [sendingBulk, setSendingBulk] = useState(false);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return userOptions;
    return userOptions.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q)
    );
  }, [userOptions, userSearch]);

  const toggleUserId = (uid) => {
    setSelectedUserIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const resetCreateModal = () => {
    setCreateForm(emptyCreateForm);
    setSelectedUserIds([]);
    setUserSearch("");
  };

  const handleCloseCreate = () => {
    if (creating) return;
    setCreateOpen(false);
    resetCreateModal();
  };

  const handleCloseBulk = () => {
    if (sendingBulk) return;
    setBulkOpen(false);
    setBulkForm(emptyBulkForm);
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (creating) return;

    const title = createForm.title.trim();
    const message = createForm.message.trim();
    if (!title) {
      toast.error("Notification title is required.");
      return;
    }
    if (!message) {
      toast.error("Notification message is required.");
      return;
    }

    const parsedData = parseOptionalJsonObject(createForm.dataJson);
    if (!parsedData.ok) {
      toast.error(parsedData.error);
      return;
    }

    const manualIds = createForm.manualUserIds
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const mergedUserIds = Array.from(new Set([...selectedUserIds, ...manualIds]));

    if (!createForm.broadcast && mergedUserIds.length === 0) {
      toast.error("Select at least one recipient or enable Broadcast.");
      return;
    }

    let scheduledAtIso;
    if (createForm.scheduledAt) {
      const d = new Date(createForm.scheduledAt);
      if (Number.isNaN(d.getTime())) {
        toast.error("Scheduled date/time is invalid.");
        return;
      }
      scheduledAtIso = d.toISOString();
    }

    let expiresAtIso;
    if (createForm.expiresAt) {
      const d = new Date(createForm.expiresAt);
      if (Number.isNaN(d.getTime())) {
        toast.error("Expiry date/time is invalid.");
        return;
      }
      expiresAtIso = d.toISOString();
    }

    if (scheduledAtIso && expiresAtIso && new Date(expiresAtIso) <= new Date(scheduledAtIso)) {
      toast.error("Expiry date/time must be after scheduled date/time.");
      return;
    }

    const payload = {
      channel: createForm.channel,
      title,
      message,
      priority: createForm.priority,
      broadcast: Boolean(createForm.broadcast),
      ...(!createForm.broadcast && mergedUserIds.length > 0
        ? { userIds: mergedUserIds }
        : {}),
      ...(parsedData.value !== undefined ? { data: parsedData.value } : {}),
      ...(scheduledAtIso ? { scheduledAt: scheduledAtIso } : {}),
      ...(expiresAtIso ? { expiresAt: expiresAtIso } : {}),
    };

    setCreating(true);
    toast.promise(createNotification(payload), {
      loading: "Creating notification...",
      success: (res) => {
        setCreating(false);
        if (!res?.success) {
          throw new Error(res?.message || "Failed to create notification.");
        }
        setCreateOpen(false);
        resetCreateModal();
        router.refresh();
        return res?.message || "Notification created successfully!";
      },
      error: (err) => {
        setCreating(false);
        return err?.message || "Failed to create notification.";
      },
    });
  };

  const handleBulkSubmit = async (e) => {
    e.preventDefault();
    if (sendingBulk) return;

    const title = bulkForm.title.trim();
    const message = bulkForm.message.trim();
    if (!title) {
      toast.error("Notification title is required.");
      return;
    }
    if (!message) {
      toast.error("Notification message is required.");
      return;
    }

    const parsedData = parseOptionalJsonObject(bulkForm.dataJson);
    if (!parsedData.ok) {
      toast.error(parsedData.error);
      return;
    }

    const payload = {
      title,
      message,
      channel: bulkForm.channel,
      priority: bulkForm.priority,
      ...(parsedData.value !== undefined ? { data: parsedData.value } : {}),
    };

    setSendingBulk(true);
    toast.promise(sendBulkNotification(payload), {
      loading: "Sending bulk notification...",
      success: (res) => {
        setSendingBulk(false);
        if (!res?.success) {
          throw new Error(res?.message || "Failed to send bulk notification.");
        }
        setBulkOpen(false);
        setBulkForm(emptyBulkForm);
        router.refresh();
        return res?.message || "Bulk notification sent successfully!";
      },
      error: (err) => {
        setSendingBulk(false);
        return err?.message || "Failed to send bulk notification.";
      },
    });
  };

  const inputClass =
    "w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink outline-none focus:border-primary disabled:opacity-60";

  return (
    <>
      <button
        type="button"
        onClick={() => setBulkOpen(true)}
        className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 py-2 text-[12.5px] font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20"
      >
        <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
        Send bulk notification
      </button>

      <button
        type="button"
        onClick={() => setCreateOpen(true)}
        className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-white/95 px-4 py-2 text-[12.5px] font-semibold text-side transition-colors hover:bg-white"
      >
        <BellPlus className="h-3.5 w-3.5" aria-hidden="true" />
        Create notification
      </button>

      {/* ---------- Create Notification Modal ---------- */}
      <Modal.Window
        open={createOpen}
        onClose={handleCloseCreate}
        hideCloseButton
        closeOnOverlayClick={!creating}
        closeOnEscape={!creating}
        className="max-w-2xl"
        ariaLabel="Create notification"
      >
        <div className="flex max-h-[88vh] flex-col bg-card text-ink">
          <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <BellPlus className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-ink">
                  Create Notification
                </h2>
                <p className="mt-0.5 text-xs text-mute">
                  Send a targeted or scheduled notification to specific users or broadcast to everyone.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={creating}
              onClick={handleCloseCreate}
              aria-label="Close create notification modal"
              className="cursor-pointer rounded-lg border border-line p-2 text-mute transition-colors hover:bg-soft hover:text-ink disabled:opacity-50"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          <form
            onSubmit={handleCreateSubmit}
            className="flex flex-1 flex-col overflow-hidden"
          >
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
                  Channel *
                  <select
                    disabled={creating}
                    value={createForm.channel}
                    onChange={(e) =>
                      setCreateForm((prev) => ({
                        ...prev,
                        channel: e.target.value,
                      }))
                    }
                    className={inputClass}
                  >
                    {CHANNELS.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
                  Priority *
                  <select
                    disabled={creating}
                    value={createForm.priority}
                    onChange={(e) =>
                      setCreateForm((prev) => ({
                        ...prev,
                        priority: e.target.value,
                      }))
                    }
                    className={inputClass}
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
                Title *
                <input
                  type="text"
                  required
                  disabled={creating}
                  value={createForm.title}
                  onChange={(e) =>
                    setCreateForm((prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="e.g. Scheduled System Maintenance"
                  className={inputClass}
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
                Message *
                <textarea
                  rows={3}
                  required
                  disabled={creating}
                  value={createForm.message}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      message: e.target.value,
                    }))
                  }
                  placeholder="Write the notification message..."
                  className={inputClass}
                />
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-soft/40 px-3.5 py-2.5 text-xs font-semibold text-ink">
                <input
                  type="checkbox"
                  disabled={creating}
                  checked={createForm.broadcast}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      broadcast: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-primary"
                />
                <span>Broadcast to all users</span>
              </label>

              {!createForm.broadcast && (
                <div className="space-y-3 rounded-xl border border-line bg-canvas/60 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink">
                      Recipients (userIds)
                    </span>
                    <span className="font-mono text-[11px] text-mute">
                      {selectedUserIds.length} selected
                    </span>
                  </div>

                  {userOptions.length > 0 && (
                    <div className="space-y-2">
                      <div className="relative">
                        <Search
                          className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-mute"
                          aria-hidden="true"
                        />
                        <input
                          type="text"
                          disabled={creating}
                          value={userSearch}
                          onChange={(e) => setUserSearch(e.target.value)}
                          placeholder="Search users by name or email..."
                          className="w-full rounded-lg border border-line bg-card py-2 pl-8 pr-3 text-xs text-ink outline-none focus:border-primary"
                        />
                      </div>

                      <div className="max-h-36 divide-y divide-line overflow-y-auto rounded-lg border border-line bg-card">
                        {filteredUsers.length === 0 ? (
                          <p className="px-3 py-3 text-center text-xs text-mute">
                            No matching users found.
                          </p>
                        ) : (
                          filteredUsers.map((u) => {
                            const checked = selectedUserIds.includes(u.id);
                            return (
                              <label
                                key={u.id}
                                className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-xs hover:bg-soft/60"
                              >
                                <input
                                  type="checkbox"
                                  disabled={creating}
                                  checked={checked}
                                  onChange={() => toggleUserId(u.id)}
                                  className="h-3.5 w-3.5 accent-primary"
                                />
                                <span className="min-w-0 flex-1 truncate font-medium text-ink">
                                  {u.name}
                                  {u.email && u.email !== u.name ? (
                                    <span className="ml-1.5 font-normal text-mute">
                                      ({u.email})
                                    </span>
                                  ) : null}
                                </span>
                              </label>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}

                  <label className="flex flex-col gap-1 text-xs font-medium text-mute">
                    Additional User IDs (optional, comma-separated)
                    <input
                      type="text"
                      disabled={creating}
                      value={createForm.manualUserIds}
                      onChange={(e) =>
                        setCreateForm((prev) => ({
                          ...prev,
                          manualUserIds: e.target.value,
                        }))
                      }
                      placeholder="uuid-1, uuid-2"
                      className="w-full rounded-lg border border-line bg-card px-3 py-2 font-mono text-xs text-ink outline-none focus:border-primary"
                    />
                  </label>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
                  Scheduled At (optional)
                  <input
                    type="datetime-local"
                    disabled={creating}
                    value={createForm.scheduledAt}
                    onChange={(e) =>
                      setCreateForm((prev) => ({
                        ...prev,
                        scheduledAt: e.target.value,
                      }))
                    }
                    className={inputClass}
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
                  Expires At (optional)
                  <input
                    type="datetime-local"
                    disabled={creating}
                    value={createForm.expiresAt}
                    onChange={(e) =>
                      setCreateForm((prev) => ({
                        ...prev,
                        expiresAt: e.target.value,
                      }))
                    }
                    className={inputClass}
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
                Data Payload JSON (optional)
                <textarea
                  rows={2}
                  disabled={creating}
                  value={createForm.dataJson}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      dataJson: e.target.value,
                    }))
                  }
                  placeholder='{"actionUrl": "/dashboard"}'
                  className={`${inputClass} font-mono text-xs`}
                />
              </label>
            </div>

            <footer className="flex items-center justify-end gap-2 border-t border-line px-6 py-4">
              <button
                type="button"
                disabled={creating}
                onClick={handleCloseCreate}
                className="cursor-pointer rounded-xl border border-line px-4 py-2 text-xs font-semibold text-mute hover:bg-soft hover:text-ink disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {creating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{creating ? "Creating..." : "Create Notification"}</span>
              </button>
            </footer>
          </form>
        </div>
      </Modal.Window>

      {/* ---------- Send Bulk Notification Modal ---------- */}
      <Modal.Window
        open={bulkOpen}
        onClose={handleCloseBulk}
        hideCloseButton
        closeOnOverlayClick={!sendingBulk}
        closeOnEscape={!sendingBulk}
        className="max-w-lg"
        ariaLabel="Send bulk notification"
      >
        <div className="flex max-h-[88vh] flex-col bg-card text-ink">
          <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                <Megaphone className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-ink">
                  Send Bulk Notification
                </h2>
                <p className="mt-0.5 text-xs text-mute">
                  Broadcast a message to all users across the selected channel.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={sendingBulk}
              onClick={handleCloseBulk}
              aria-label="Close bulk notification modal"
              className="cursor-pointer rounded-lg border border-line p-2 text-mute transition-colors hover:bg-soft hover:text-ink disabled:opacity-50"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          <form
            onSubmit={handleBulkSubmit}
            className="flex flex-1 flex-col overflow-hidden"
          >
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
                  Channel *
                  <select
                    disabled={sendingBulk}
                    value={bulkForm.channel}
                    onChange={(e) =>
                      setBulkForm((prev) => ({
                        ...prev,
                        channel: e.target.value,
                      }))
                    }
                    className={inputClass}
                  >
                    {CHANNELS.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
                  Priority *
                  <select
                    disabled={sendingBulk}
                    value={bulkForm.priority}
                    onChange={(e) =>
                      setBulkForm((prev) => ({
                        ...prev,
                        priority: e.target.value,
                      }))
                    }
                    className={inputClass}
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
                Title *
                <input
                  type="text"
                  required
                  disabled={sendingBulk}
                  value={bulkForm.title}
                  onChange={(e) =>
                    setBulkForm((prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="e.g. Platform Announcement"
                  className={inputClass}
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
                Message *
                <textarea
                  rows={4}
                  required
                  disabled={sendingBulk}
                  value={bulkForm.message}
                  onChange={(e) =>
                    setBulkForm((prev) => ({
                      ...prev,
                      message: e.target.value,
                    }))
                  }
                  placeholder="Write the broadcast message for all users..."
                  className={inputClass}
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
                Data Payload JSON (optional)
                <textarea
                  rows={2}
                  disabled={sendingBulk}
                  value={bulkForm.dataJson}
                  onChange={(e) =>
                    setBulkForm((prev) => ({
                      ...prev,
                      dataJson: e.target.value,
                    }))
                  }
                  placeholder='{"campaign": "q4-update"}'
                  className={`${inputClass} font-mono text-xs`}
                />
              </label>
            </div>

            <footer className="flex items-center justify-end gap-2 border-t border-line px-6 py-4">
              <button
                type="button"
                disabled={sendingBulk}
                onClick={handleCloseBulk}
                className="cursor-pointer rounded-xl border border-line px-4 py-2 text-xs font-semibold text-mute hover:bg-soft hover:text-ink disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={sendingBulk}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {sendingBulk ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {sendingBulk ? "Sending..." : "Send Bulk Notification"}
                </span>
              </button>
            </footer>
          </form>
        </div>
      </Modal.Window>
    </>
  );
}

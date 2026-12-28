"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Video, X } from "lucide-react";
import toast from "react-hot-toast";
import Modal from "./Modal";
import VideoLinkPreview from "./VideoLinkPreview";
import { updateUnit } from "@/app/_lib/action";
import { parseVideoUrl } from "@/app/_lib/video-preview";

export default function UnitVideoModalButton({
  unitId,
  propertyId = null,
  unitLabel = "this unit",
  initialVideoUrl = "",
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [videoUrl, setVideoUrl] = useState(initialVideoUrl || "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setVideoUrl(initialVideoUrl || "");
  }, [initialVideoUrl]);

  if (!unitId) return null;

  const trimmed = videoUrl.trim();
  const parsed = parseVideoUrl(trimmed);
  const hasExisting = Boolean(String(initialVideoUrl || "").trim());

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (!trimmed) {
      toast.error("Please paste a video URL.");
      return;
    }

    if (!parsed.isValid) {
      toast.error("Please enter a valid http(s) video URL.");
      return;
    }

    setSaving(true);
    try {
      const res = await updateUnit(unitId, { videoUrl: trimmed }, propertyId);
      if (!res?.success) {
        toast.error(res?.message || "Failed to save video link.");
        return;
      }

      toast.success(
        hasExisting
          ? "Video link updated successfully."
          : "Video link added successfully."
      );
      setOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err?.message || "Failed to save video link.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-[12.5px] font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20"
      >
        <Video className="h-3.5 w-3.5" aria-hidden="true" />
        {hasExisting ? "Edit video link" : "Add video link"}
      </button>

      <Modal.Window
        open={open}
        onClose={() => !saving && setOpen(false)}
        hideCloseButton
        closeOnOverlayClick={!saving}
        closeOnEscape={!saving}
        className="max-w-xl"
        ariaLabel="Add video link"
      >
        <div className="flex max-h-[88vh] flex-col bg-card text-ink">
          <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
            <div>
              <h2 className="text-lg font-bold text-ink">
                {hasExisting ? "Edit video link" : "Add video link"}
              </h2>
              <p className="mt-0.5 text-xs text-mute">
                Paste a YouTube, Vimeo, TikTok, Instagram, or direct video URL for{" "}
                {unitLabel}.
              </p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => setOpen(false)}
              aria-label="Close video link modal"
              className="cursor-pointer rounded-lg border border-line p-2 text-mute transition-colors hover:bg-soft hover:text-ink disabled:opacity-50"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          <form
            onSubmit={handleSubmit}
            className="flex-1 space-y-4 overflow-y-auto px-6 py-5"
          >
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
              Video URL *
              <input
                type="url"
                required
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=dQw4w9WgXcQ"
                className="rounded-lg border border-line bg-canvas px-3 py-2 text-sm font-normal text-ink outline-none focus:border-primary"
              />
            </label>

            {trimmed && !parsed.isValid && (
              <p className="text-xs text-red-500">
                Please enter a valid http:// or https:// video URL.
              </p>
            )}

            {parsed.isValid && (
              <div className="space-y-2 rounded-xl border border-line bg-canvas/50 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-mute">
                  Preview
                </p>
                <VideoLinkPreview
                  url={trimmed}
                  title={`${unitLabel} video preview`}
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
              <button
                type="button"
                disabled={saving}
                onClick={() => setOpen(false)}
                className="cursor-pointer rounded-xl border border-line px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-soft disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || !parsed.isValid}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>{saving ? "Saving..." : "Save video link"}</span>
              </button>
            </div>
          </form>
        </div>
      </Modal.Window>
    </>
  );
}

"use client";

import DashboardGridItem from "./DashboardGridItems";
import VideoLinkPreview from "./VideoLinkPreview";

export default function UnitVideoSection({ videoUrl = "", unitLabel = "Unit" }) {
  const cleanUrl = String(videoUrl || "").trim();
  if (!cleanUrl) return null;

  return (
    <DashboardGridItem title="Video Tour">
      <VideoLinkPreview url={cleanUrl} title={`${unitLabel} video tour`} />
    </DashboardGridItem>
  );
}

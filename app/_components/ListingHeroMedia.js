"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { Maximize2, X } from "lucide-react";
import ListingMediaGallery from "@/app/_components/ListingMediaGallery";
import { DEFAULT_PROPERTY_IMAGE } from "@/app/_lib/media-url";

export default function ListingHeroMedia({
  defaultImage = DEFAULT_PROPERTY_IMAGE,
  media = [],
  title = "Listing",
}) {
  const [selectedImage, setSelectedImage] = useState(null);
  const [isFullViewOpen, setIsFullViewOpen] = useState(false);

  useEffect(() => {
    setSelectedImage(null);
    setIsFullViewOpen(false);
  }, [defaultImage]);

  useEffect(() => {
    if (!isFullViewOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsFullViewOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isFullViewOpen]);

  const resolvedDefault = defaultImage || DEFAULT_PROPERTY_IMAGE;
  const mainImage = selectedImage?.url || resolvedDefault;
  const mainAlt = selectedImage?.caption || title;

  return (
    <>
      <div className="grid min-w-0 grid-cols-1 gap-4 sm:gap-5 md:grid-cols-4 md:gap-6">
        <div className="relative h-[280px] overflow-hidden rounded-2xl border border-line bg-soft sm:h-[360px] md:col-span-3 md:h-[520px]">
          <Image
            fill
            src={mainImage}
            unoptimized
            alt={mainAlt}
            className="object-cover"
          />
          <button
            type="button"
            onClick={() => setIsFullViewOpen(true)}
            aria-label="View full image"
            title="View full image"
            className="absolute bottom-3 right-3 z-10 flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-black/65 text-white shadow-md backdrop-blur-xs transition hover:bg-black/85 focus:outline-none focus:ring-2 focus:ring-white/80"
          >
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="md:col-span-1 md:h-[520px]">
          <ListingMediaGallery
            media={media}
            title={title}
            className="h-full"
            selectedUrl={mainImage}
            onSelectImage={(item) => setSelectedImage(item)}
          />
        </div>
      </div>

      {isFullViewOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={mainAlt}
            onClick={() => setIsFullViewOpen(false)}
            className="fixed inset-0 z-[11000] flex items-center justify-center bg-black/90 p-4 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative flex max-h-[92vh] max-w-[95vw] flex-col overflow-hidden rounded-2xl border border-white/15 bg-slate-950 text-white shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
                <p className="truncate text-xs font-semibold text-white/90 sm:text-sm">
                  {mainAlt}
                </p>
                <button
                  type="button"
                  onClick={() => setIsFullViewOpen(false)}
                  aria-label="Close full image view"
                  className="shrink-0 cursor-pointer rounded-lg p-1.5 text-white/75 transition hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex items-center justify-center bg-black p-2 sm:p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={mainImage}
                  alt={mainAlt}
                  className="h-auto max-h-[82vh] w-auto max-w-[92vw] object-contain"
                />
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

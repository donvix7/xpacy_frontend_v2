"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import ListingMediaGallery from "@/app/_components/ListingMediaGallery";
import { DEFAULT_PROPERTY_IMAGE } from "@/app/_lib/media-url";

export default function ListingHeroMedia({
  defaultImage = DEFAULT_PROPERTY_IMAGE,
  media = [],
  title = "Listing",
}) {
  const [selectedImage, setSelectedImage] = useState(null);

  useEffect(() => {
    setSelectedImage(null);
  }, [defaultImage]);

  const resolvedDefault = defaultImage || DEFAULT_PROPERTY_IMAGE;
  const mainImage = selectedImage?.url || resolvedDefault;
  const mainAlt = selectedImage?.caption || title;

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 sm:gap-5 md:grid-cols-4 md:gap-6">
      <div className="relative h-[280px] overflow-hidden rounded-2xl border border-line bg-soft sm:h-[360px] md:col-span-3 md:h-[520px]">
        <Image
          fill
          src={mainImage}
          unoptimized
          alt={mainAlt}
          className="object-cover"
        />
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
  );
}

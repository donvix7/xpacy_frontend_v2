import { getOrganizationMedia } from "@/app/_lib/data-services";
import FacilityMediaLibrary from "@/app/_components/FacilityMediaLibrary";

export const metadata = {
  title: "Media Library | Facility Manager",
  description: "Upload, preview, and reuse all property images and videos.",
};

export default async function FacilityManagerMediaPage() {
  const { media, properties } = await getOrganizationMedia();

  const today = new Date().toLocaleDateString("en-NG", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <FacilityMediaLibrary
      initialMedia={media}
      properties={properties}
      today={today}
    />
  );
}

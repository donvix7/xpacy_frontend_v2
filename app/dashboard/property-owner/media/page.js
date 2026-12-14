import { getOrganizationMedia } from "@/app/_lib/data-services";
import FacilityMediaLibrary from "@/app/_components/FacilityMediaLibrary";

export const metadata = {
  title: "Media Library | Property Owner",
  description: "Preview and browse property images and videos.",
};

export default async function PropertyOwnerMediaPage() {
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
      basePath="/dashboard/property-owner"
      roleLabel="Property owner"
      canManage={false}
    />
  );
}

import BookingDetailsPage from "@/app/_components/BookingDetailsPage";

export default async function Page({ params }) {
  const { id } = await params;
  return <BookingDetailsPage id={id} role="property-manager" />;
}

import { getAdminBooking } from "../_lib/data-services";
import { cookies } from "next/headers";
import EmptyState from "./EmptyState";
import BookingTableClient from "./BookingTableClient";

export default async function AdminBookingList({
  bookings,
  readOnly = false,
  hideAdminLinks = false,
}) {
  let bookedData = bookings;

  if (!bookedData) {
    const cookieStore = await cookies();
    const token = cookieStore.get("token");
    bookedData = await getAdminBooking(token);
  }

  const list = Array.isArray(bookedData) ? bookedData : [];

  if (list.length <= 0) {
    return <EmptyState message="Oops!... No bookings found." />;
  }

  return (
    <BookingTableClient
      bookings={list}
      readOnly={readOnly}
      hideAdminLinks={hideAdminLinks}
    />
  );
}

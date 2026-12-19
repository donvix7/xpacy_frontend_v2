"use server";

import { cookies } from "next/headers";
import { safeFetch } from "./safe-fetch";
import { getPropertyById, getUnitById, getSingleListing, getBookingById, getAdminBookingById } from "./data-services";

function unwrap(value, key) {
  return value?.data?.[key] ?? value?.[key] ?? value?.data ?? value ?? null;
}

function cleanId(value) {
  return typeof value === "string" ? value.trim() : "";
}

export async function getBookingNames(booking) {
  const propertyId = cleanId(booking?.propertyId || booking?.property_id || booking?.property?.id || booking?.property?._id);
  const unitId = cleanId(booking?.unitId || booking?.unit_id || booking?.unit?.id || booking?.unit?._id);
  const listingId = cleanId(booking?.listingId || booking?.listing_id || booking?.listing?.id || booking?.listing?._id);
  const results = await Promise.allSettled([
    propertyId ? getPropertyById(propertyId) : null,
    unitId ? getUnitById(unitId) : null,
    listingId ? getSingleListing(listingId) : null,
  ]);
  const read = (index, key) => results[index].status === "fulfilled" ? unwrap(results[index].value, key) : null;
  const property = read(0, "property") || booking?.property;
  const unit = read(1, "unit") || booking?.unit;
  const listing = read(2, "listing") || booking?.listing;
  return {
    property: property?.name || property?.property_name || property?.title || "",
    unit: unit?.name || unit?.title || (unit?.unitNumber ? `Unit ${unit.unitNumber}` : ""),
    listing: listing?.title || listing?.name || "",
  };
}

export async function getBookingDetails(id) {
  const token = (await cookies()).get("token")?.value;
  if (!token || !cleanId(id)) return null;
  try {
    const response = await safeFetch(`https://services.xpacy.com/api/v1/bookings/${encodeURIComponent(id)}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
    });
    if (response.ok) {
      const result = await response.json();
      console.log(result)
      const booking = unwrap(result, "booking");
      if (result?.success !== false && (booking?.id || booking?._id)) return booking;
    }
  } catch {}
  const results = await Promise.allSettled([getBookingById(token, id), getAdminBookingById(token, id)]);
  return results.find((result) => result.status === "fulfilled" && result.value)?.value || null;
}

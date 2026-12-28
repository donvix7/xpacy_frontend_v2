"use server";

import {
  getAllUnits,
  getBlogCategories,
  getMyBookings,
  getProperty,
  getPropertyBookings,
} from "./data-services";

export async function getPropertyForInspection(propertyId) {
  return getProperty(propertyId);
}

export async function getPropertyBookingsForCalendar(propertyId) {
  const targetPropertyId = String(propertyId || "").trim();
  if (!targetPropertyId) return [];

  const [propertyBookingsRes, myBookingsRes, propertyRes] =
    await Promise.allSettled([
      (async () => {
        const collected = [];
        const pageSize = 20;
        for (let page = 1; page <= 5; page += 1) {
          const batch = await getPropertyBookings(targetPropertyId, {
            page,
            limit: pageSize,
          });
          if (!Array.isArray(batch) || batch.length === 0) break;
          collected.push(...batch);
          if (batch.length < pageSize) break;
        }
        return collected;
      })(),
      getMyBookings().catch(() => []),
      getProperty(targetPropertyId).catch(() => null),
    ]);

  const propertyBookings =
    propertyBookingsRes.status === "fulfilled" &&
    Array.isArray(propertyBookingsRes.value)
      ? propertyBookingsRes.value
      : [];

  const myBookings =
    myBookingsRes.status === "fulfilled" && Array.isArray(myBookingsRes.value)
      ? myBookingsRes.value.filter((booking) => {
          const bPropId = String(
            booking?.propertyId ||
              booking?.property_id ||
              booking?.property?.id ||
              booking?.property?._id ||
              booking?.unit?.propertyId ||
              booking?.unit?.property_id ||
              ""
          ).trim();
          return bPropId === targetPropertyId;
        })
      : [];

  const embeddedBookings =
    propertyRes.status === "fulfilled" &&
    Array.isArray(propertyRes.value?.bookings)
      ? propertyRes.value.bookings
      : [];

  const seen = new Set();
  const merged = [];
  for (const booking of [
    ...propertyBookings,
    ...myBookings,
    ...embeddedBookings,
  ]) {
    if (!booking || typeof booking !== "object") continue;
    const id = String(booking.id || booking._id || booking.bookingId || "").trim();
    const fallbackKey = `${booking.unitId || booking.unit?.id || ""}|${
      booking.checkIn || booking.check_in || booking.startDate || booking.start_date || ""
    }|${
      booking.checkOut || booking.check_out || booking.endDate || booking.end_date || ""
    }`;
    const key = id || fallbackKey;
    if (key && key !== "||") {
      if (seen.has(key)) continue;
      seen.add(key);
    }
    merged.push(booking);
  }

  return merged;
}

export async function getBlogCategoriesForForm() {
  return getBlogCategories();
}

export async function getPropertyUnitsForForm(propertyId) {
  const cleanPropertyId = String(propertyId || "").trim();
  if (!cleanPropertyId) return [];
  try {
    const res = await getAllUnits(cleanPropertyId);
    if (Array.isArray(res)) return res;
    if (Array.isArray(res?.data)) return res.data;
    return [];
  } catch {
    return [];
  }
}

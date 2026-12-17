"use server";

import { getBlogCategories, getProperty, getPropertyBookings } from "./data-services";

export async function getPropertyForInspection(propertyId) {
  return getProperty(propertyId);
}

export async function getPropertyBookingsForCalendar(propertyId) {
  if (!propertyId) return [];
  try {
    const list = await getPropertyBookings(propertyId, { limit: 100 });
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export async function getBlogCategoriesForForm() {
  return getBlogCategories();
}

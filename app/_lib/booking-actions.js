"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { safeFetch } from "./safe-fetch";

export async function changeBookingStatus(id, action) {
  const token = (await cookies()).get("token")?.value;
  if (!token) return { success: false, message: "Please log in to continue." };
  if (typeof id !== "string" || !id.trim() || !["confirm", "cancel", "check-in", "check-out"].includes(action)) {
    return { success: false, message: "Invalid booking action." };
  }
  try {
    const response = await safeFetch(`https://services.xpacy.com/api/v1/bookings/${encodeURIComponent(id)}/${action}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json", "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({ })
    });
    console.log(action,response)
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.success === false) {
      const message = Array.isArray(result?.message) ? result.message.join(", ") : result?.message;
      return { success: false, message: message || "The booking could not be updated." };
    }
    revalidatePath("/dashboard", "layout");
    return { success: true, message: result?.message || "Booking updated." };
  } catch {
    return { success: false, message: "The booking could not be updated. Please try again." };
  }
}

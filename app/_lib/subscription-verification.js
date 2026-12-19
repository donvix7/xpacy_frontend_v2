"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { safeFetch } from "./safe-fetch";

export async function verifySubscriptionCheckout(paymentId = "") {
  const store = await cookies();
  const token = store.get("token")?.value;
  const id = String(paymentId || store.get("pendingSubscriptionPaymentId")?.value || "").trim();
  if (!token || !id) return { success: false, message: "Sign in and provide the subscription payment ID to verify checkout." };
  try {
    const response = await safeFetch(`https://services.xpacy.com/api/v1/subscription-payments/${encodeURIComponent(id)}/verify`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ }), 
      cache: "no-store",
    });
    const result = await response.json().catch(() => ({}));
    const payment = result?.data?.payment || result?.data?.subscriptionPayment || result?.data || result;
    const status = String(payment?.status || payment?.paymentStatus || "").toUpperCase();
    if (!response.ok || result?.success === false || result?.error) {
      return { success: false, message: result?.message || "Payment verification failed." };
    }
    if (!["PAID", "SUCCESS", "SUCCESSFUL", "SUCCEEDED", "COMPLETED", "VERIFIED"].includes(status)) {
      return { success: false, message: "Payment has not been confirmed yet. Please check again shortly." };
    }
    store.delete("pendingSubscriptionPaymentId");
    if (store.get("organizationSubscriptionPlan")) {
      store.set("organizationSubscriptionPaymentVerified", "verified", {
        httpOnly: true, secure: process.env.NODE_ENV === "production",
        sameSite: "lax", path: "/", maxAge: 60 * 60 * 24,
      });
    }
    revalidatePath("/dashboard", "layout");
    return { success: true, message: "Subscription payment verified." };
  } catch {
    return { success: false, message: "Payment verification is temporarily unavailable." };
  }
}

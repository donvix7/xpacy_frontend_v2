import { cookies } from "next/headers";
import Link from "next/link";
import AppHeader from "@/app/_components/AppHeader";
import Footer from "@/app/_components/Footer";
import { verifyPayment } from "@/app/_lib/action";

export const metadata = { title: "Verify booking payment | Xpacy" };

export default async function BookingPaymentVerification({ searchParams }) {
  const query = await searchParams;
  const cookieStore = await cookies();
  const reference = String(
    query?.reference || query?.paymentReference || query?.transactionReference ||
      cookieStore.get("pendingBookingPaymentReference")?.value || ""
  ).trim();
  let status = "unavailable";
  let message = "No payment reference was found. Return to your bookings to check your reservation.";

  if (reference) {
    try {
      const result = await verifyPayment(reference);
      const payment = result?.data?.payment || result?.payment || result?.data?.data || result?.data || result;
      const state = String(payment?.status || payment?.paymentStatus || payment?.payment_status || payment?.transactionStatus || "").toUpperCase();
      if (["PAID", "SUCCESS", "SUCCESSFUL", "SUCCEEDED", "COMPLETED"].includes(state) || payment?.paid === true || payment?.isPaid === true) {
        status = "paid";
        message = "Your payment has been verified successfully.";
      } else if (["FAILED", "CANCELLED", "CANCELED", "EXPIRED", "REFUNDED"].includes(state)) {
        status = "failed";
        message = "The payment service reported that this payment was not completed.";
      } else {
        status = "pending";
        message = "Your payment has not been confirmed yet. You can check again shortly.";
      }
    } catch (error) {
      message = error?.message || "Payment verification is unavailable. Please try again.";
    }
  }

  const title = { paid: "Payment verified", failed: "Payment unsuccessful", pending: "Payment pending", unavailable: "Unable to verify payment" }[status];
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <AppHeader />
      <main className="mx-auto flex w-full max-w-xl grow items-center px-4 py-12">
        <section className="w-full rounded-3xl border border-line bg-card p-6 shadow-sm sm:p-8">
          <p className="text-xs font-bold uppercase tracking-widest text-secondary">Booking payment</p>
          <h1 className="mt-2 text-2xl font-bold">{title}</h1>
          <p className="mt-3 text-sm text-mute">{message}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {reference && status !== "paid" && <Link className="rounded-xl border border-line px-4 py-3 text-sm font-semibold" href={`/payments/booking/verify?reference=${encodeURIComponent(reference)}`}>Check again</Link>}
            <Link className="rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white" href="/dashboard/user/bookings">View my bookings</Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

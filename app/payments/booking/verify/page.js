import { cookies } from "next/headers";
import AppHeader from "@/app/_components/AppHeader";
import Footer from "@/app/_components/Footer";
import BookingPaymentVerifyClient from "./BookingPaymentVerifyClient";

export const metadata = { title: "Verify booking payment | Xpacy" };

export default async function BookingPaymentVerification({ searchParams }) {
  const query = await searchParams;
  const cookieStore = await cookies();
  const reference = String(
    query?.reference ||
      query?.paymentReference ||
      query?.transactionReference ||
      cookieStore.get("pendingBookingPaymentReference")?.value ||
      ""
  ).trim();

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <AppHeader />
      <main className="mx-auto flex w-full max-w-xl grow items-center px-4 py-12">
        <BookingPaymentVerifyClient initialReference={reference} />
      </main>
      <Footer />
    </div>
  );
}

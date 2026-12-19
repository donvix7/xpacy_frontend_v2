const getStatus = (b) => String(b?.status || "").toLowerCase();
const getPaymentStatus = (b) =>
  String(b?.paymentStatus || b?.payment_status || "").toLowerCase();
const getCheckIn = (b) => b?.checkIn || b?.check_in || b?.start_date;
const getAmount = (b) => {
  const n = parseFloat(b?.total ?? b?.subtotal ?? b?.subTotal ?? b?.amount ?? b?.total_amount ?? 0);
  return Number.isFinite(n) ? n : 0;
};

export function formatHeroDate(date = new Date()) {
  return date.toLocaleDateString("en-NG", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function computeBookingHeroStats(bookings, { includeRevenue = true } = {}) {
  const list = Array.isArray(bookings) ? bookings : [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const upcoming = list.filter((b) => {
    const d = new Date(getCheckIn(b));
    return (
      !Number.isNaN(d.getTime()) &&
      d >= today &&
      !["cancelled", "canceled", "completed"].includes(getStatus(b))
    );
  }).length;

  const completed = list.filter((b) =>
    ["completed", "complete", "checked-out", "checked_out", "departed"].includes(
      getStatus(b)
    )
  ).length;

  const pending = list.filter(
    (b) =>
      ["pending", "awaiting payment"].includes(getStatus(b)) ||
      ["unpaid", "pending", "partially_paid", "partially paid"].includes(
        getPaymentStatus(b)
      )
  ).length;

  const totalRevenue = list
    .filter(
      (b) =>
        ["paid", "completed", "checked-out", "checked_out"].includes(
          getStatus(b)
        ) || ["paid", "completed", "settled"].includes(getPaymentStatus(b))
    )
    .reduce((sum, b) => sum + getAmount(b), 0);

  if (!includeRevenue) {
    return [
      { label: "Total bookings", value: list.length, hint: "All time" },
      { label: "Upcoming", value: upcoming, hint: "Confirmed & ahead" },
      { label: "Pending", value: pending, hint: "Awaiting payment" },
      { label: "Completed", value: completed, hint: "Past stays" },
    ];
  }

  return [
    { label: "Total Bookings", value: list.length, hint: "All time" },
    { label: "Upcoming", value: upcoming, hint: "Confirmed & ahead" },
    { label: "Pending", value: pending, hint: "Awaiting payment" },
    {
      label: "Revenue",
      value: `₦${totalRevenue.toLocaleString()}`,
      hint: `${completed} completed stays`,
    },
  ];
}

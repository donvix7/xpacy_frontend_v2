const CLOSED_INVOICE_STATUSES = new Set([
  "PAID",
  "CANCELLED",
  "CANCELED",
  "VOID",
  "REFUNDED",
]);

function normalizeList(input) {
  if (Array.isArray(input)) return input;
  if (Array.isArray(input?.data)) return input.data;
  if (Array.isArray(input?.invoices)) return input.invoices;
  if (Array.isArray(input?.items)) return input.items;
  return [];
}

function getInvoiceTimestamp(invoice) {
  const raw = invoice?.issuedAt || invoice?.updatedAt || invoice?.createdAt;
  if (!raw) return 0;
  const ts = new Date(raw).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

export function attachInvoicesToBookings(bookings = [], invoices = []) {
  const bookingList = normalizeList(bookings);
  const invoiceList = normalizeList(invoices);

  if (bookingList.length === 0) return [];

  const openInvoices = invoiceList
    .filter((inv) => {
      if (!inv || typeof inv !== "object") return false;
      const status = String(inv.status || "").trim().toUpperCase();
      return !CLOSED_INVOICE_STATUSES.has(status);
    })
    .sort((a, b) => getInvoiceTimestamp(b) - getInvoiceTimestamp(a));

  return bookingList.map((booking) => {
    if (!booking || typeof booking !== "object") return booking;

    const embeddedInvoice =
      booking.invoice && typeof booking.invoice === "object"
        ? booking.invoice
        : null;
    const embeddedInvoiceId = String(
      booking.invoiceId || embeddedInvoice?.id || embeddedInvoice?._id || ""
    ).trim();

    if (embeddedInvoiceId) {
      return {
        ...booking,
        resolvedInvoiceId: embeddedInvoiceId,
        resolvedInvoiceAmount:
          embeddedInvoice?.total ??
          embeddedInvoice?.amount ??
          booking.total ??
          booking.subtotal ??
          null,
        resolvedInvoiceCurrency:
          embeddedInvoice?.currency || booking.currency || "NGN",
        resolvedInvoiceStatus: embeddedInvoice?.status || null,
      };
    }

    const bookingId = String(booking.id || booking._id || "").trim();
    const propertyId = String(
      booking.propertyId ||
        booking.property_id ||
        booking.property?.id ||
        booking.property?._id ||
        ""
    ).trim();
    const unitId = String(
      booking.unitId ||
        booking.unit_id ||
        booking.unit?.id ||
        booking.unit?._id ||
        ""
    ).trim();

    const matchedByBookingId = bookingId
      ? openInvoices.find((inv) => {
          const invBookingId = String(
            inv.bookingId ||
              inv.booking_id ||
              inv.booking?.id ||
              inv.booking?._id ||
              ""
          ).trim();
          return invBookingId && invBookingId === bookingId;
        })
      : null;

    const matchedInvoice =
      matchedByBookingId ||
      (propertyId
        ? openInvoices.find((inv) => {
            const invType = String(
              inv.type || inv.invoiceType || inv.invoice_reason || ""
            )
              .trim()
              .toUpperCase();
            if (invType && invType !== "BOOKING") return false;
            const invPropertyId = String(
              inv.propertyId ||
                inv.property_id ||
                inv.property?.id ||
                inv.property?._id ||
                ""
            ).trim();
            if (!invPropertyId || invPropertyId !== propertyId) return false;
            const invUnitId = String(
              inv.unitId || inv.unit_id || inv.unit?.id || inv.unit?._id || ""
            ).trim();
            if (unitId && invUnitId && invUnitId !== unitId) return false;
            return true;
          })
        : null);

    if (!matchedInvoice) {
      return booking;
    }

    return {
      ...booking,
      resolvedInvoiceId: String(
        matchedInvoice.id || matchedInvoice._id || ""
      ).trim(),
      resolvedInvoiceAmount:
        matchedInvoice.total ??
        matchedInvoice.amount ??
        booking.total ??
        booking.subtotal ??
        null,
      resolvedInvoiceCurrency:
        matchedInvoice.currency || booking.currency || "NGN",
      resolvedInvoiceStatus: matchedInvoice.status || null,
    };
  });
}

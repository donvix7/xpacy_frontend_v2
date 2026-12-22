import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import AppHeader from "@/app/_components/AppHeader";
import Footer from "@/app/_components/Footer";
import {
  getAllMedia,
  getAllUnits,
  getPropertyById,
  getSingleListing,
  getWallet,
} from "@/app/_lib/data-services";
import {
  DEFAULT_PROPERTY_IMAGE,
  resolvePropertyImage,
} from "@/app/_lib/media-url";
import { extractCancellationPolicy } from "@/app/_lib/cancellation-policy";
import ConfirmAndPayClient from "./ConfirmAndPayClient";

export const metadata = {
  title: "Confirm and pay | Xpacy",
  description: "Review cancellation rules, booking dates, and payment method before confirming.",
};

function unwrapPayload(raw) {
  if (!raw || typeof raw !== "object") return null;
  return raw?.data?.listing || raw?.data?.property || raw?.data || raw?.listing || raw;
}

function firstImageFromCollection(mediaList) {
  if (!Array.isArray(mediaList)) return null;
  for (const item of mediaList) {
    const resolved = resolvePropertyImage(item);
    if (resolved && resolved !== DEFAULT_PROPERTY_IMAGE) return resolved;
  }
  return null;
}

export default async function ListingCheckoutPage({ params, searchParams }) {
  const { id } = await params;
  const query = (await searchParams) || {};
  const cookieStore = await cookies();
  const isAuthenticated = Boolean(cookieStore.get("token")?.value);

  const rawListing = await getSingleListing(id).catch(() => null);
  let listing = unwrapPayload(rawListing);
  if (!listing) {
    const rawProp = await getPropertyById(id).catch(() => null);
    listing = unwrapPayload(rawProp);
  }

  if (!listing) {
    notFound();
  }

  const resolvedListingId = String(
    listing.id || listing._id || listing.listingId || id
  );
  const resolvedPropertyId = String(
    listing.propertyId ||
      listing.property?.id ||
      listing.property?._id ||
      listing.unit?.propertyId ||
      ""
  );

  let effectiveUnitId = String(
    query.unitId ||
      listing.unitId ||
      listing.unit?.id ||
      listing.unit?._id ||
      ""
  );

  const organizationId = String(
    listing.organizationId ||
      listing.organization?.id ||
      listing.organization?._id ||
      listing.property?.organizationId ||
      listing.property?.organization?.id ||
      listing.property?.organization?._id ||
      ""
  );

  const [mediaRes, unitsRes, walletRes] = await Promise.all([
    resolvedPropertyId ? getAllMedia(resolvedPropertyId).catch(() => []) : [],
    !listing.unit && resolvedPropertyId
      ? getAllUnits(resolvedPropertyId).catch(() => [])
      : [],
    isAuthenticated ? getWallet().catch(() => null) : null,
  ]);

  const unitsList = Array.isArray(unitsRes)
    ? unitsRes
    : Array.isArray(unitsRes?.data)
      ? unitsRes.data
      : Array.isArray(unitsRes?.data?.units)
        ? unitsRes.data.units
        : [];

  if (!effectiveUnitId) {
    const firstUnit = unitsList[0];
    if (firstUnit) {
      effectiveUnitId = String(firstUnit.id || firstUnit._id || "");
    }
  }

  const matchedUnit =
    listing.unit ||
    unitsList.find(
      (u) => String(u?.id || u?._id || "") === String(effectiveUnitId)
    ) ||
    unitsList[0] ||
    null;

  const cancellationPolicy = extractCancellationPolicy({
    listing,
    unit: matchedUnit,
    property: listing.property,
  });

  const mediaList = Array.isArray(mediaRes)
    ? mediaRes
    : Array.isArray(mediaRes?.data)
      ? mediaRes.data
      : Array.isArray(mediaRes?.data?.media)
        ? mediaRes.data.media
        : [];

  const thumbnail =
    resolvePropertyImage(listing) !== DEFAULT_PROPERTY_IMAGE
      ? resolvePropertyImage(listing)
      : firstImageFromCollection(listing?.images || listing?.media) ||
        firstImageFromCollection(mediaList) ||
        DEFAULT_PROPERTY_IMAGE;

  const listingTitle =
    listing.title ||
    listing.name ||
    listing.property?.name ||
    "Xpacy Verified Property";
  const listingType = String(
    query.listingType || listing.listingType || listing.type || "RENT"
  ).toUpperCase();
  const flowType = String(
    query.flowType ||
      (listingType.includes("SHORT")
        ? "shortlet"
        : listingType.includes("SALE") || listingType.includes("BUY")
          ? "buy"
          : "rent")
  ).toLowerCase();

  const unitPrice = Number(
    query.unitPrice ||
      listing.price ||
      listing.amount ||
      listing.rentPrice ||
      0
  );
  const nights = Math.max(0, Number(query.nights || 0) || 0);
  const parsedTotal = Number(query.total);
  const totalAmount =
    Number.isFinite(parsedTotal) && parsedTotal >= 0
      ? parsedTotal
      : flowType === "shortlet" && nights > 0 && unitPrice > 0
        ? unitPrice * nights
        : 0;
  const currency = String(
    query.currency || listing.currency || "NGN"
  ).toUpperCase();

  const locationLabel = [
    listing.address || listing.property?.address,
    listing.city || listing.property?.city,
    listing.state || listing.property?.state,
  ]
    .filter(Boolean)
    .slice(0, 2)
    .join(", ");

  const walletPayload = walletRes?.data || walletRes || null;
  const virtualAccount = walletPayload
    ? {
        accountNumber:
          walletPayload.accountNumber ||
          walletPayload.virtualAccountNumber ||
          walletPayload.nuban ||
          "",
        accountName:
          walletPayload.accountName ||
          walletPayload.virtualAccountName ||
          "",
        bankName:
          walletPayload.bankName ||
          walletPayload.virtualBankName ||
          "",
      }
    : null;

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <AppHeader />
      <ConfirmAndPayClient
        listingId={resolvedListingId}
        propertyId={resolvedPropertyId}
        unitId={effectiveUnitId}
        organizationId={organizationId}
        listingTitle={listingTitle}
        locationLabel={locationLabel}
        thumbnail={thumbnail}
        flowType={flowType}
        listingType={listingType}
        checkIn={String(query.checkIn || "")}
        checkOut={String(query.checkOut || "")}
        nights={nights}
        adults={Math.max(1, Number(query.adults || 1) || 1)}
        childrenCount={Math.max(0, Number(query.children || 0) || 0)}
        slotLabel={String(query.slotLabel || "")}
        bookingReason={String(query.reason || "")}
        specialRequests={String(query.specialRequests || "")}
        preferredMoveIn={String(query.preferredMoveIn || "")}
        rentPaymentPlan={String(query.rentPaymentPlan || "")}
        financingOption={String(query.financingOption || "")}
        unitPrice={Number.isFinite(unitPrice) ? unitPrice : 0}
        totalAmount={Number.isFinite(totalAmount) ? totalAmount : 0}
        currency={currency}
        isAuthenticated={isAuthenticated}
        virtualAccount={virtualAccount}
        cancellationPolicy={cancellationPolicy}
      />
      <Footer />
    </div>
  );
}

export const CANCELLATION_POLICY_JOURNAL = {
  id: "understanding-cancellation-policies",
  slug: "understanding-cancellation-policies",
  title: "Understanding home cancellation policies as a guest",
  excerpt:
    "Learn how Xpacy cancellation policies work for shortlet stays and property inspections, when reservations are refundable or non-refundable, and how refund timelines are handled.",
  summary:
    "For home reservations and scheduled property inspections on Xpacy, cancellation rules depend on the listing policy and how close you are to check-in or your appointment window.",
  category: "Cancellation policies",
  badgeLabel: "How-to · Guest",
  coverImage: "/image1.png",
  image: "/image1.png",
  readTime: "5 min read",
  publishedAt: "2026-12-17T00:00:00.000Z",
  createdAt: "2026-12-17T00:00:00.000Z",
  author: {
    name: "Xpacy Trust & Support",
    role: "Guest Operations",
  },
  breadcrumbs: [
    { label: "Home", href: "/" },
    { label: "Journal", href: "/journal" },
    { label: "Your reservations as a guest" },
    { label: "Cancellations" },
    { label: "Cancellation policies" },
    { label: "Understanding home cancellation policies as a guest" },
  ],
  isBuiltIn: true,
  sections: [
    {
      id: "what-happens-when-you-cancel",
      heading: "What happens when you cancel your home reservation",
      paragraphs: [
        "When you cancel a confirmed shortlet reservation or scheduled property inspection on Xpacy, any refund or rescheduling eligibility is determined by the policy active at the time you completed checkout.",
        "Before you pay, Xpacy shows the exact cutoff date and time—matching the local time zone of the listing—alongside whether your booking becomes non-refundable after that point.",
      ],
    },
    {
      id: "the-24-hour-cancellation-period",
      heading: "The 24-hour cancellation period",
      paragraphs: [
        "Many Xpacy shortlet listings enforce a strict cutoff 24 hours before check-in or immediately after confirmation for same-day and next-day stays. Once the cutoff time passes, the reservation is non-refundable.",
        "For scheduled inspections on properties for rent or sale, rescheduling at least 24 hours ahead is free of charge, while late cancellations or missed appointments do not qualify for an inspection fee refund.",
      ],
    },
    {
      id: "where-to-find-the-cancellation-policy",
      heading: "Where to find the cancellation policy",
      paragraphs: [
        "You can review the full cancellation rules in three places: directly inside the booking window before proceeding, inside the Cancellation policy popup modal, and under the summary card on the Confirm and pay checkout page via the 'Full policy' link.",
        "All timestamps shown inside the cancellation summary reflect the local time of the property's location so there is no ambiguity across time zones.",
      ],
    },
    {
      id: "cancellation-policies-may-change-for-specific-dates",
      heading: "Cancellation policies may change for specific dates",
      paragraphs: [
        "Hosts and property managers may apply tighter cancellation terms for peak holiday weekends, festive December stays in Lagos, or high-demand shortlet dates.",
        "Always check the exact 'After' cutoff date shown on your Confirm and pay screen rather than assuming previous bookings share identical terms.",
      ],
    },
    {
      id: "altering-an-existing-home-reservation",
      heading: "Altering an existing home reservation",
      paragraphs: [
        "If you need to adjust check-in dates, guest counts, or an inspection slot, reach out through your dashboard or contact Xpacy Support prior to the cutoff timestamp shown on your receipt.",
        "Approved date modifications may adjust the total nightly rate if seasonal pricing differs for the updated dates.",
      ],
    },
    {
      id: "refunds-and-timing",
      heading: "Refunds and timing",
      paragraphs: [
        "If you are making scheduled or partial payments, any eligible refund or remaining amount due depends on how much you have already paid at the time of cancellation.",
        "Approved refunds to Nigerian bank accounts, cards, or your Xpacy wallet are typically processed within 3 to 5 business days depending on your payment provider.",
      ],
    },
  ],
};

export const BUILT_IN_JOURNALS = [CANCELLATION_POLICY_JOURNAL];

export function getBuiltInJournal(idOrSlug) {
  if (!idOrSlug) return null;
  const normalized = String(idOrSlug).trim().toLowerCase();
  return (
    BUILT_IN_JOURNALS.find(
      (entry) =>
        String(entry.id).toLowerCase() === normalized ||
        String(entry.slug).toLowerCase() === normalized
    ) || null
  );
}

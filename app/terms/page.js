import Link from "next/link";
import AppHeader from "@/app/_components/AppHeader";
import Footer from "@/app/_components/Footer";

export const metadata = {
  title: "Terms and Conditions | Xpacy",
  description:
    "Terms and conditions governing bookings, rentals, sales enquiries, and Xpacy For Business services.",
};

const TERMS_SECTIONS = [
  {
    id: "section-1",
    number: "1",
    title: "About these terms",
    body: "These Terms and Conditions govern your use of xpacy.com, our mobile experiences, and Xpacy For Business services operated by Xpacy Limited across Nigeria. By accessing or booking through Xpacy, you agree to be bound by these terms.",
  },
  {
    id: "section-2",
    number: "2",
    title: "Using Xpacy",
    body: "You must be at least 18 years old and provide accurate account and identification information when creating an account, booking a property, or submitting an enquiry. You are responsible for safeguarding your login credentials and all activity under your account.",
  },
  {
    id: "section-3",
    number: "3",
    title: "Bookings and payments",
    body: "Shortlet bookings confirmed through Xpacy require payment via our approved payment channels (card or bank transfer). All displayed rates clearly state the nightly fee, applicable taxes, and any refundable caution deposit before checkout.",
  },
  {
    id: "section-4",
    number: "4",
    title: "Cancellations and refunds",
    body: "Cancellation windows vary by property and are displayed clearly on every listing page before you complete payment. Eligible refunds are processed back to your original payment method or Xpacy wallet within standard settlement timelines.",
  },
  {
    id: "section-5",
    number: "5",
    title: "Caution deposits",
    body: "Where a refundable caution deposit applies to a shortlet stay, it is held as security against property damage, missing inventory, or house-rule violations and is released after checkout inspection.",
  },
  {
    id: "section-6",
    number: "6",
    title: "Rentals and sales enquiries",
    body: "Long-term rental and purchase listings allow prospective tenants and buyers to request inspections with verified owners or Xpacy sales advisors. Final lease agreements and property conveyancing instruments are executed separately with full documentation.",
  },
  {
    id: "section-7",
    number: "7",
    title: "Owners and property managers",
    body: "Owners and managers listing properties or subscribing to Xpacy For Business warrant that they hold lawful authority to market, lease, or manage those units and that all photos, pricing, and availability schedules remain accurate.",
  },
  {
    id: "section-8",
    number: "8",
    title: "Interior design and facility management",
    body: "Interior design engagements and facility management work orders are quoted based on confirmed property scope and site inspection. Service technicians and designers operate under agreed schedules and access approvals.",
  },
  {
    id: "section-9",
    number: "9",
    title: "Reviews and content",
    body: "Comments, reviews, and feedback posted on Xpacy must reflect genuine experiences and comply with respectful conduct standards. Xpacy may remove unlawful, misleading, or abusive content.",
  },
  {
    id: "section-10",
    number: "10",
    title: "Liability",
    body: "To the maximum extent permitted under applicable law, Xpacy is not liable for indirect or consequential losses arising from third-party service interruptions or inaccurate information submitted by independent property hosts.",
  },
  {
    id: "section-11",
    number: "11",
    title: "Changes to these terms",
    body: "We may update these Terms and Conditions from time to time to reflect service improvements or regulatory requirements. The effective date at the top of this page indicates the most recent revision.",
  },
  {
    id: "section-12",
    number: "12",
    title: "Contact",
    body: "For questions regarding these terms, reach us at info@xpacy.com, call 09068557780, or write to No. 1 Joe Akonobi Street, Ojodu Berger, Lagos.",
  },
];

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <AppHeader />

      {/* Hero Header */}
      <section className="border-b border-line bg-[#F7F4ED] dark:bg-soft/35">
        <div className="mx-auto max-w-7xl space-y-4 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
          <div className="space-y-2">
            <h1 className="font-sans text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
              Terms and conditions
            </h1>
            <p className="text-xs text-mute sm:text-sm">
              Last updated: December 2026 · Applies to xpacy.com and Xpacy For Business
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Link
              href="/terms"
              aria-current="page"
              className="rounded-full bg-[#0F223A] px-4 py-1.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0F223A]"
            >
              Terms and conditions
            </Link>
            <Link
              href="/privacy"
              className="rounded-full border border-line bg-card px-4 py-1.5 text-xs font-semibold text-ink transition hover:bg-soft"
            >
              Privacy policy
            </Link>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[240px_1fr] lg:px-8">
        {/* Sidebar TOC */}
        <aside className="space-y-6 lg:sticky lg:top-24 lg:h-fit">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-mute">
              On This Page
            </p>
            <nav aria-label="Terms table of contents" className="mt-3 flex flex-col space-y-1.5 !bg-transparent">
              {TERMS_SECTIONS.map((sec) => (
                <a
                  key={sec.id}
                  href={`#${sec.id}`}
                  className="text-xs font-medium text-mute transition-colors hover:text-ink"
                >
                  {sec.number}. {sec.title}
                </a>
              ))}
            </nav>
          </div>

          <div className="border-t border-line pt-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-mute">
              Related
            </p>
            <Link
              href="/privacy"
              className="mt-2 inline-block text-xs font-semibold text-[#8A6732] hover:underline dark:text-[#E5C68E]"
            >
              Privacy policy →
            </Link>
          </div>
        </aside>

        {/* Body Sections */}
        <div className="max-w-3xl space-y-8">
          <div className="rounded-2xl border border-line bg-[#F7F4ED] p-5 text-xs leading-relaxed text-ink dark:bg-soft/40 sm:text-sm">
            Clear, plain-English overview of how bookings, property listings,
            payments, and management services work on Xpacy.
          </div>

          <div className="space-y-8">
            {TERMS_SECTIONS.map((sec) => (
              <section key={sec.id} id={sec.id} className="scroll-mt-24 space-y-2 border-b border-line pb-6 last:border-b-0">
                <h2 className="text-base font-extrabold text-ink sm:text-lg">
                  {sec.number}. {sec.title}
                </h2>
                <p className="text-sm leading-relaxed text-mute">{sec.body}</p>
              </section>
            ))}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

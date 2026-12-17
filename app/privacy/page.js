import Link from "next/link";
import AppHeader from "@/app/_components/AppHeader";
import Footer from "@/app/_components/Footer";

export const metadata = {
  title: "Privacy Policy | Xpacy",
  description:
    "How Xpacy Limited collects, uses, protects, and stores personal data across xpacy.com and Xpacy For Business.",
};

const PRIVACY_SECTIONS = [
  {
    id: "section-1",
    number: "1",
    title: "Who we are",
    body: "Xpacy Limited operates the xpacy.com marketplace, facility management booking platform, interior design consultation service, and Xpacy For Business property management suite across Lagos and Nigeria.",
  },
  {
    id: "section-2",
    number: "2",
    title: "What we collect",
    body: "We collect information you provide directly (such as name, email, phone number, identification details for bookings or tenancy verification, and payment metadata) alongside technical usage logs needed to keep accounts secure.",
  },
  {
    id: "section-3",
    number: "3",
    title: "How we use it",
    body: "We use your information to confirm shortlet reservations, schedule rental and sales inspections, dispatch maintenance teams, process owner payouts and receipts, prevent fraud, and deliver support on WhatsApp and email.",
  },
  {
    id: "section-4",
    number: "4",
    title: "Legal basis",
    body: "We process personal data in accordance with the Nigeria Data Protection Act (NDPA) based on contractual necessity, legitimate operational interests, legal compliance, and your explicit consent where required.",
  },
  {
    id: "section-5",
    number: "5",
    title: "Sharing your information",
    body: "Relevant details are shared strictly as needed to fulfil your requests — for example, sharing guest check-in names with verified property hosts or passing payment references to regulated payment processors.",
  },
  {
    id: "section-6",
    number: "6",
    title: "Storage and security",
    body: "We employ encrypted HTTPS transport, role-based access controls across organization workspaces, and secure server infrastructure to safeguard your records against unauthorized access.",
  },
  {
    id: "section-7",
    number: "7",
    title: "How long we keep it",
    body: "Account profiles, booking histories, invoices, and lease records are retained for as long as your account remains active or as required for financial accounting and statutory obligations.",
  },
  {
    id: "section-8",
    number: "8",
    title: "Your rights",
    body: "You may request access to, correction of, export of, or deletion of your personal data at any time by contacting our data protection team via email.",
  },
  {
    id: "section-9",
    number: "9",
    title: "Cookies",
    body: "Xpacy uses essential authentication cookies and theme/session preferences so your login state, organization workspace selection, and display settings remain seamless across visits.",
  },
  {
    id: "section-10",
    number: "10",
    title: "Changes to this policy",
    body: "Updates to this Privacy Policy will be published on this page with an updated revision date. Significant changes affecting active users may also be communicated via email.",
  },
  {
    id: "section-11",
    number: "11",
    title: "Contact",
    body: "Questions or privacy requests can be sent to info@xpacy.com, or by writing to Xpacy Limited, No. 1 Joe Akonobi Street, Ojodu Berger, Lagos.",
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <AppHeader />

      {/* Hero Header */}
      <section className="border-b border-line bg-[#F7F4ED] dark:bg-soft/35">
        <div className="mx-auto max-w-7xl space-y-4 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
          <div className="space-y-2">
            <h1 className="font-sans text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
              Privacy policy
            </h1>
            <p className="text-xs text-mute sm:text-sm">
              Last updated: December 2026 · Applies to xpacy.com and Xpacy For Business
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Link
              href="/terms"
              className="rounded-full border border-line bg-card px-4 py-1.5 text-xs font-semibold text-ink transition hover:bg-soft"
            >
              Terms and conditions
            </Link>
            <Link
              href="/privacy"
              aria-current="page"
              className="rounded-full bg-[#0F223A] px-4 py-1.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0F223A]"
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
            <nav aria-label="Privacy table of contents" className="mt-3 flex flex-col space-y-1.5 !bg-transparent">
              {PRIVACY_SECTIONS.map((sec) => (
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
              href="/terms"
              className="mt-2 inline-block text-xs font-semibold text-[#8A6732] hover:underline dark:text-[#E5C68E]"
            >
              Terms and conditions →
            </Link>
          </div>
        </aside>

        {/* Body Sections */}
        <div className="max-w-3xl space-y-8">
          <div className="rounded-2xl border border-line bg-[#F7F4ED] p-5 text-xs leading-relaxed text-ink dark:bg-soft/40 sm:text-sm">
            Clear, plain-English overview of how Xpacy handles your personal data
            in compliance with Nigerian data protection standards.
          </div>

          <div className="space-y-8">
            {PRIVACY_SECTIONS.map((sec) => (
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

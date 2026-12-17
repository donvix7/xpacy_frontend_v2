import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle } from "lucide-react";
import AppHeader from "@/app/_components/AppHeader";
import Footer from "@/app/_components/Footer";
import InteriorConsultationForm from "./InteriorConsultationForm";
import {
  filterPropertiesByOrganization,
  getProperties,
  getPublicOrganizationById,
} from "@/app/_lib/data-services";
import { isValidOrganizationId } from "@/app/_lib/public-navigation";

export const metadata = {
  title: "Interior Design Services | Xpacy",
  description:
    "Spaces designed to live in, work in and earn from. Shortlets, homes, offices and new developments.",
};

const DESIGN_CATEGORIES = [
  {
    title: "Shortlet setup",
    description:
      "Design, furnishing and styling that photographs well and stands up to guests. Handed over guest-ready, with the inventory recorded.",
    tag: "For shortlet owners and investors",
    image: "/image2.png",
  },
  {
    title: "Homes",
    description:
      "A single room or the whole house. Space planning, finishes, furniture and lighting built around how you live.",
    tag: "For homeowners",
    image: "/image3.png",
  },
  {
    title: "Offices and commercial",
    description:
      "Workspaces, retail and hospitality fit-outs that work for your team and your brand.",
    tag: "For businesses",
    image: "/carousel-photo01.png",
  },
  {
    title: "Developers",
    description:
      "Show units that sell, and full furnishing packages across a building, delivered to schedule.",
    tag: "For developers",
    image: "/listproperty-image.png",
  },
];

const RECENT_PROJECTS = [
  {
    title: "Victoria Island 2-Bed",
    subtitle: "Shortlet furnishing & styling · Victoria Island",
    image: "/image2.png",
  },
  {
    title: "Ikoyi Residence",
    subtitle: "Full apartment fit-out · Old Ikoyi",
    image: "/image3.png",
  },
  {
    title: "Lekki Office Fit-Out",
    subtitle: "Workspace & lounge · Lekki Phase 1",
    image: "/carousel-photo01.png",
  },
];

const PROCESS_STEPS = [
  {
    num: "01",
    title: "Free consultation",
    description:
      "Chat about the space, your budget and what it needs to do.",
  },
  {
    num: "02",
    title: "Site visit and brief",
    description: "We measure, photograph and agree the plan.",
  },
  {
    num: "03",
    title: "Design and quote",
    description:
      "You see the design and a fixed quote before anything is bought.",
  },
  {
    num: "04",
    title: "Build and hand over",
    description:
      "We furnish, style and hand over a space that is ready to use.",
  },
];

const DESIGN_ADVANTAGES = [
  {
    title: "Design that earns",
    description:
      "For shortlets, we know what guests look for and book. Your space is styled to perform from day one so bookings and daily rates hold.",
  },
  {
    title: "One team, start to finish",
    description:
      "Design, sourcing, delivery and installation by one crew. Fewer handoffs and no vendor chasing.",
  },
  {
    title: "Ready to list",
    description:
      "We manage shortlets too! Your designed apartment can go straight on Xpacy once it's done.",
  },
];

export default async function InteriorDesignPage({ searchParams }) {
  const params = await searchParams;
  const hasOrgId = isValidOrganizationId(params?.organizationId);
  const organizationId = hasOrgId ? params.organizationId.trim() : "";

  let organization = null;
  let properties = [];

  if (hasOrgId) {
    const [orgResult, propertyResult] = await Promise.all([
      getPublicOrganizationById(organizationId),
      getProperties({ organizationId, limit: 20 }),
    ]);
    if (!orgResult) notFound();
    organization = orgResult;
    properties = filterPropertiesByOrganization(
      propertyResult?.[0],
      organizationId
    );
  }

  const organizationQuery = hasOrgId
    ? `?organizationId=${encodeURIComponent(organizationId)}`
    : "";

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <AppHeader />

      {/* 1. Hero Section */}
      <section className="border-b border-line bg-[#F7F4ED] dark:bg-soft/35">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-2 lg:px-8">
          <div className="space-y-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8A6732] dark:text-[#C8A46B]">
              XPACY INTERIOR DESIGN
            </p>
            <h1 className="font-sans text-3xl font-extrabold tracking-tight text-ink sm:text-4xl lg:text-[44px] lg:leading-[1.12]">
              Spaces designed to live in, work in and earn from.
            </h1>
            <p className="max-w-lg text-sm leading-relaxed text-mute sm:text-base">
              Shortlets, homes, offices and new developments. We design, furnish
              and hand over, ready to use from day one.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="#consultation"
                className="inline-flex items-center justify-center rounded-full bg-[#0F223A] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#193354] dark:bg-white dark:text-[#0F223A]"
              >
                Book a free consultation
              </Link>
              <Link
                href="#our-work"
                className="inline-flex items-center justify-center rounded-full border border-line bg-card px-5 py-2.5 text-xs font-semibold text-ink transition hover:bg-soft"
              >
                See our work
              </Link>
            </div>
          </div>

          <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl border border-line bg-[#EFECE4] shadow-sm dark:bg-soft">
            <img
              src="/image1.png"
              alt="Xpacy furnished interior showcase"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Optional Organization Context */}
      {organization && (
        <section className="mx-auto mt-10 max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-line bg-soft/60 p-6 sm:p-8">
            <h2 className="text-xl font-bold text-ink sm:text-2xl">
              {organization.name} interior design
            </h2>
            <p className="mt-1.5 text-sm text-mute">
              Bespoke furnishing and interior design packages for{" "}
              {organization.name}
              {[organization.city, organization.state].filter(Boolean).length
                ? ` in ${[organization.city, organization.state].filter(Boolean).join(", ")}`
                : ""}
              .
            </p>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs font-semibold text-ink">
              <span>
                {properties.length}{" "}
                {properties.length === 1 ? "property" : "properties"} supported
              </span>
              <Link
                className="text-[#8A6732] underline dark:text-[#E5C68E]"
                href={`/listings${organizationQuery}`}
              >
                Browse listings
              </Link>
              <Link
                className="text-[#8A6732] underline dark:text-[#E5C68E]"
                href={`/contact${organizationQuery}`}
              >
                Contact {organization.name}
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* 2. What we design */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="space-y-1.5">
          <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            What we design
          </h2>
          <p className="text-sm text-mute">
            One team from first sketch to final cushion. Every project is quoted
            after a site visit.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {DESIGN_CATEGORIES.map((item) => (
            <article key={item.title} className="flex flex-col space-y-3">
              <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl border border-line bg-[#EFECE4] dark:bg-soft">
                <img
                  src={item.image}
                  alt={item.title}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-ink">{item.title}</h3>
                <p className="text-xs leading-relaxed text-mute">
                  {item.description}
                </p>
                <p className="pt-1 text-[11px] font-semibold text-[#8A6732] dark:text-[#E5C68E]">
                  {item.tag}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 3. Our work (Before & After + Gallery) */}
      <section
        id="our-work"
        className="border-y border-line bg-[#F7F4ED] py-16 dark:bg-soft/35 sm:py-20"
      >
        <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Our work
            </h2>
            <p className="text-xs font-medium text-mute">
              Before and after from recent Xpacy projects
            </p>
          </div>

          {/* Before & After Comparison */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-line bg-card">
              <img
                src="/insight-image2.png"
                alt="Empty apartment before interior furnishing"
                className="h-full w-full object-cover"
              />
              <span className="absolute left-3.5 top-3.5 rounded-full bg-card/90 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-ink shadow-xs backdrop-blur-xs">
                Before
              </span>
            </div>
            <div className="space-y-2">
              <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-line bg-card">
                <img
                  src="/image1.png"
                  alt="Completed shortlet styling after Xpacy interior setup"
                  className="h-full w-full object-cover"
                />
                <span className="absolute left-3.5 top-3.5 rounded-full bg-[#0F223A] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-xs">
                  After · Lekki Phase 1 Shortlet
                </span>
              </div>
              <p className="text-xs font-medium text-mute">
                After · <span className="font-bold text-ink">2-Bedroom Shortlet Transformation</span>
              </p>
            </div>
          </div>

          {/* 3-Card Project Gallery */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {RECENT_PROJECTS.map((project) => (
              <div key={project.title} className="space-y-2.5">
                <div className="aspect-[4/3] overflow-hidden rounded-2xl border border-line bg-card">
                  <img
                    src={project.image}
                    alt={project.title}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div>
                  <p className="text-sm font-bold text-ink">{project.title}</p>
                  <p className="text-xs text-mute">{project.subtitle}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. How it works (01 - 04) + Dark Navy Strip */}
      <section className="mx-auto max-w-7xl space-y-14 px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="space-y-8">
          <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            How it works
          </h2>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PROCESS_STEPS.map((step) => (
              <div
                key={step.num}
                className="space-y-2 rounded-2xl border border-line bg-card p-5 shadow-xs"
              >
                <p className="font-mono text-xs font-bold text-[#8A6732] dark:text-[#C8A46B]">
                  {step.num}
                </p>
                <h3 className="text-sm font-bold text-ink">{step.title}</h3>
                <p className="text-xs leading-relaxed text-mute">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Dark Navy Strip */}
        <div className="grid grid-cols-1 gap-8 rounded-2xl bg-[#0B1C31] p-8 text-white shadow-lg lg:grid-cols-4 lg:p-10">
          <div className="flex items-center">
            <h2 className="text-xl font-extrabold leading-snug text-white sm:text-2xl">
              Designed by people who also run properties.
            </h2>
          </div>
          {DESIGN_ADVANTAGES.map((adv) => (
            <div key={adv.title} className="space-y-2">
              <h3 className="text-sm font-bold text-[#E5C68E]">{adv.title}</h3>
              <p className="text-xs leading-relaxed text-slate-300">
                {adv.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Book a Free Consultation */}
      <section
        id="consultation"
        className="border-t border-line bg-[#F7F4ED] py-16 dark:bg-soft/35 sm:py-20"
      >
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8">
          <div className="space-y-4">
            <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Book a free consultation
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-mute">
              Tell us about your space. A designer will call you within 1 business
              day to arrange a site visit. Every project is quoted after the
              visit.
            </p>
            <div className="pt-2">
              <a
                href="https://wa.me/2349068557780"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-xs font-bold text-ink underline-offset-4 hover:underline"
              >
                <MessageCircle className="h-4 w-4 text-[#8A6732] dark:text-[#C8A46B]" aria-hidden="true" />
                <span>Prefer WhatsApp? Chat with us</span>
              </a>
            </div>
          </div>

          <InteriorConsultationForm
            organizationId={organizationId}
            organizationName={organization?.name || ""}
          />
        </div>
      </section>

      <Footer />
    </div>
  );
}

import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock, ExternalLink, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import AppHeader from "../_components/AppHeader";
import Footer from "../_components/Footer";
import ContactForm from "../_components/ContactForm";
import { getUserProfile, getPublicOrganizationById } from "../_lib/data-services";
import { isValidOrganizationId } from "../_lib/public-navigation";

export const metadata = {
  title: "Contact Us | Xpacy",
  description:
    "Have a question or need help? Send us a message or reach Xpacy directly on WhatsApp, phone, or email.",
};

export default async function Page({ searchParams }) {
  const params = await searchParams;
  const hasOrgId = isValidOrganizationId(params?.organizationId);
  const organizationId = hasOrgId ? params.organizationId.trim() : "";
  const organization = hasOrgId
    ? await getPublicOrganizationById(organizationId)
    : null;
  if (hasOrgId && !organization) notFound();

  const cookieStore = await cookies();
  const token = cookieStore.get("token");
  const user = token?.value
    ? await getUserProfile(token).catch(() => null)
    : null;

  const orgQuery = hasOrgId
    ? `?organizationId=${encodeURIComponent(organizationId)}`
    : "";
  const contactPhone = organization?.phone || "09068557780";
  const contactEmail = organization?.email || "info@xpacy.com";
  const contactAddress =
    [
      organization?.address,
      organization?.city,
      organization?.state,
      organization?.country,
    ]
      .filter(Boolean)
      .join(", ") || "No. 1 Joe Akonobi Street, Ojodu Berger, Lagos";

  const encodedAddress = encodeURIComponent(contactAddress);
  const mapEmbedUrl = `https://maps.google.com/maps?q=${encodedAddress}&t=&z=14&ie=UTF8&iwloc=&output=embed`;
  const mapExternalUrl = `https://maps.google.com/?q=${encodedAddress}`;

  const specificLinks = [
    {
      title: "Book a stay",
      description: "Search verified shortlets and book online.",
      href: `/listings?type=shortlet${hasOrgId ? `&organizationId=${encodeURIComponent(organizationId)}` : ""}`,
    },
    {
      title: "List your property",
      description: "List it yourself, or let Xpacy manage it.",
      href: `/business${orgQuery}`,
    },
    {
      title: "Book a service",
      description: "Plumbing, cleaning, electrical and more.",
      href: `/management${orgQuery}`,
    },
    {
      title: "Design a space",
      description: "Book a free interior design consultation.",
      href: `/interior-design${orgQuery}`,
    },
  ];

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <AppHeader />

      {/* Warm Cream Contact Hero + Form & Direct Contact Split */}
      <section className="border-b border-line bg-[#F7F4ED] dark:bg-soft/35">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="max-w-xl space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8A6732] dark:text-[#C8A46B]">
              Contact Us
            </p>
            <h1 className="font-sans text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
              {organization?.name
                ? `Contact ${organization.name}`
                : "We would love to hear from you."}
            </h1>
            <p className="text-sm leading-relaxed text-mute sm:text-base">
              {organization
                ? "Send a message directly to this organization and its team will get back to you within 1 business day."
                : "Have a question or need help? Send us a message and we will get back to you within 1 business day."}
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[1.15fr_0.85fr]">
            {/* Left White/Card Form Container */}
            <div className="rounded-2xl border border-line bg-card p-6 shadow-sm sm:p-8">
              <ContactForm
                user={user}
                organization={organization}
                organizationId={organizationId}
              />
            </div>

            {/* Right Dark Contact Card + Map of the Office */}
            <div className="flex flex-col gap-5">
              <div className="space-y-4 rounded-2xl bg-[#0B1C31] p-6 text-white shadow-lg sm:p-7">
                <div className="space-y-4 text-xs">
                  <div className="flex items-start gap-3">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C8A46B]" aria-hidden="true" />
                    <div>
                      <p className="font-semibold text-white">Visit us</p>
                      <p className="text-slate-300">{contactAddress}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#C8A46B]" aria-hidden="true" />
                    <div>
                      <p className="font-semibold text-white">Call or WhatsApp</p>
                      <a
                        href={`tel:${contactPhone}`}
                        className="text-slate-300 hover:text-white hover:underline"
                      >
                        {contactPhone}
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#C8A46B]" aria-hidden="true" />
                    <div>
                      <p className="font-semibold text-white">Email</p>
                      <a
                        href={`mailto:${contactEmail}`}
                        className="text-slate-300 hover:text-white hover:underline"
                      >
                        {contactEmail}
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#C8A46B]" aria-hidden="true" />
                    <div>
                      <p className="font-semibold text-white">Office hours</p>
                      <p className="text-slate-300">Mon to Fri, 9am to 6pm</p>
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <a
                    href="https://wa.me/2349068557780"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-[#C8A46B] px-5 py-2.5 text-xs font-bold text-[#0B1C31] transition hover:bg-[#d6b680]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Chat on WhatsApp</span>
                  </a>
                </div>
              </div>

              {/* Embedded Map of the Office */}
              <div className="overflow-hidden rounded-2xl border border-line bg-[#EFECE4] shadow-xs dark:bg-card">
                <div className="relative aspect-[16/10] w-full">
                  <iframe
                    title="Map of the office"
                    src={mapEmbedUrl}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="h-full w-full border-0"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-line bg-card px-4 py-2.5 text-xs">
                  <span className="truncate font-medium text-mute">
                    Map of the office
                  </span>
                  <a
                    href={mapExternalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#8A6732] hover:underline dark:text-[#E5C68E]"
                  >
                    <span>Open map</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Looking for something specific? */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <h2 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
          Looking for something specific?
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {specificLinks.map((item) => (
            <Link
              key={item.title}
              href={item.href}
              className="group rounded-2xl border border-line bg-card p-5 shadow-xs transition hover:border-[#C8A46B]/80"
            >
              <p className="text-sm font-bold text-ink transition-colors group-hover:text-[#8A6732] dark:group-hover:text-[#E5C68E]">
                {item.title}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-mute">
                {item.description}
              </p>
            </Link>
          ))}
        </div>
      </section>

      <Footer />
    </div>
  );
}

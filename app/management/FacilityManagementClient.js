"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bug,
  Droplets,
  PaintRoller,
  Shield,
  Sparkles,
  Star,
  Trash2,
  Trees,
  Wrench,
  Zap,
} from "lucide-react";

const SERVICES = [
  {
    id: "plumbing",
    title: "Plumbing",
    icon: Droplets,
    description:
      "Repairs and installations, from leaking taps and blocked pipes to full bathroom overhauls.",
  },
  {
    id: "cleaning",
    title: "Cleaning",
    icon: Sparkles,
    description:
      "Routine and deep cleaning for homes and commercial spaces.",
  },
  {
    id: "electrical",
    title: "Electrical repairs",
    icon: Zap,
    description:
      "From faulty sockets to full rewiring. Done safely by certified technicians.",
  },
  {
    id: "security",
    title: "Security guards",
    icon: Shield,
    description:
      "Trained personnel to watch over and protect your property.",
  },
  {
    id: "pest-control",
    title: "Pest control",
    icon: Bug,
    description:
      "Treatment for mosquitoes, rodents, termites and seasonal pests.",
  },
  {
    id: "painting",
    title: "Painting and wall care",
    icon: PaintRoller,
    description:
      "Interior and exterior painting, wall repairs, screeding and damp fixes.",
  },
  {
    id: "landscaping",
    title: "Landscaping and lawn care",
    icon: Trees,
    description:
      "Lawn mowing, trimming, garden upkeep and compound care.",
  },
  {
    id: "waste",
    title: "Waste management",
    icon: Trash2,
    description:
      "Scheduled, eco-friendly waste collection for homes and compounds.",
  },
  {
    id: "appliance",
    title: "Appliance repairs",
    icon: Wrench,
    description:
      "Fridges, washing machines and AC servicing, repair and installation.",
  },
];

const HOW_IT_WORKS = [
  {
    step: "1",
    title: "Choose a service",
    description: "Pick what your property needs, from plumbing to pest control.",
  },
  {
    step: "2",
    title: "Schedule a time",
    description: "Choose a date and time that works for you.",
  },
  {
    step: "3",
    title: "Confirm and track",
    description: "Confirm your booking and follow the job until it is done.",
  },
];

const TESTIMONIALS = [
  {
    quote:
      "Xpacy sorted out an AC leak and repainted my shortlet between guests in under 24 hours. Reliable team.",
    author: "Dada Oladele",
    role: "Property owner",
  },
  {
    quote:
      "I manage my family building in Lekki from abroad. Their scheduled inspections and reports keep everything running smoothly.",
    author: "Sadiq Adams",
    role: "Property owner",
  },
  {
    quote:
      "Clear pricing before anyone shows up, and the technicians leave the place spotless every single time.",
    author: "Chioma Okafor",
    role: "Property owner",
  },
];

export default function FacilityManagementClient({
  organization = null,
  organizationId = "",
  properties = [],
}) {
  const router = useRouter();
  const [selectedPropertyId, setSelectedPropertyId] = useState("");
  const [selectedService, setSelectedService] = useState("");
  const [location, setLocation] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");

  const orgQuery = organizationId
    ? `organizationId=${encodeURIComponent(organizationId)}`
    : "";
  const contactHref = orgQuery ? `/contact?${orgQuery}` : "/contact";
  const listingsHref = orgQuery ? `/listings?${orgQuery}` : "/listings";

  const handleQuickBookSubmit = (event) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (selectedPropertyId) params.set("propertyId", selectedPropertyId);
    if (organizationId) params.set("organizationId", organizationId);
    if (selectedService) {
      params.set("category", selectedService);
      params.set("service", selectedService);
      params.set("title", `${selectedService} service request`);
    }
    params.set("priority", "LOW");
    if (location.trim()) params.set("location", location.trim());
    if (date) {
      params.set("date", date);
      const safeTime = time || "09:00";
      if (time) params.set("time", time);
      const dt = new Date(`${date}T${safeTime}:00`);
      if (!Number.isNaN(dt.getTime())) {
        params.set("scheduledAt", dt.toISOString());
      }
    } else if (time) {
      params.set("time", time);
    }
    const qs = params.toString();
    router.push(qs ? `/book-service?${qs}` : "/book-service");
  };

  const handleServiceSelect = (serviceTitle) => {
    setSelectedService(serviceTitle);
    if (typeof window !== "undefined") {
      const target = document.getElementById("quick-book");
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  };

  return (
    <div className="space-y-0">
      {/* 1. Hero + Quick-Book Bar */}
      <section className="border-b border-line bg-[#F7F4ED] dark:bg-soft/35">
        <div className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2">
            <div className="space-y-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8A6732] dark:text-[#C8A46B]">
                XPACY FACILITY MANAGEMENT
              </p>
              <h1 className="font-sans text-3xl font-extrabold tracking-tight text-ink sm:text-4xl lg:text-[44px] lg:leading-[1.12]">
                Comprehensive facility management for your property.
              </h1>
              <p className="max-w-lg text-sm leading-relaxed text-mute sm:text-base">
                Book trusted maintenance pros for your home or office. Pick a
                service, choose a time, and track it until it is done.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#quick-book"
                  className="inline-flex items-center justify-center rounded-full bg-[#0F223A] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#193354] dark:bg-white dark:text-[#0F223A]"
                >
                  Book a service
                </a>
                <a
                  href="#our-services"
                  className="inline-flex items-center justify-center rounded-full border border-line bg-card px-5 py-2.5 text-xs font-semibold text-ink transition hover:bg-soft"
                >
                  See all services
                </a>
              </div>
            </div>

            <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl border border-line bg-[#EFECE4] shadow-sm dark:bg-soft">
              <img
                src="/management_banner.jpg"
                alt="Xpacy facility maintenance team"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          {/* Horizontal Quick-Book Bar */}
          <form
            id="quick-book"
            onSubmit={handleQuickBookSubmit}
            className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-3 shadow-md md:flex-row md:items-center md:gap-0 md:p-2"
          >
            <div className="min-w-0 flex-1 px-3 py-1.5">
              <label
                htmlFor="fm-service"
                className="block text-[10px] font-bold uppercase tracking-wider text-ink"
              >
                Service
              </label>
              <select
                id="fm-service"
                value={selectedService}
                onChange={(e) => setSelectedService(e.target.value)}
                className="mt-0.5 w-full bg-card text-sm text-ink focus:outline-none"
              >
                <option value="">Choose a service</option>
                {SERVICES.map((svc) => (
                  <option key={svc.id} value={svc.title}>
                    {svc.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0 flex-[1.2] border-t border-line px-3 py-1.5 md:border-l md:border-t-0">
              {Array.isArray(properties) && properties.length > 0 ? (
                <>
                  <label
                    htmlFor="fm-property"
                    className="block text-[10px] font-bold uppercase tracking-wider text-ink"
                  >
                    Property
                  </label>
                  <select
                    id="fm-property"
                    value={selectedPropertyId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedPropertyId(nextId);
                      const matched = properties.find(
                        (p) => String(p?.id || p?._id || "") === nextId
                      );
                      if (matched) {
                        setLocation(
                          [matched.address, matched.city, matched.state]
                            .filter(Boolean)
                            .join(", ") ||
                            matched.name ||
                            matched.property_name ||
                            ""
                        );
                      }
                    }}
                    className="mt-0.5 w-full bg-card text-sm text-ink focus:outline-none"
                  >
                    <option value="">Select a property</option>
                    {properties.map((prop) => {
                      const pid = String(prop?.id || prop?._id || "");
                      if (!pid) return null;
                      const label =
                        prop.name ||
                        prop.property_name ||
                        prop.title ||
                        prop.address ||
                        "Property";
                      return (
                        <option key={pid} value={pid}>
                          {label}
                        </option>
                      );
                    })}
                  </select>
                </>
              ) : (
                <>
                  <label
                    htmlFor="fm-location"
                    className="block text-[10px] font-bold uppercase tracking-wider text-ink"
                  >
                    Property Location
                  </label>
                  <input
                    id="fm-location"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Osapa London, Lekki Phase 1"
                    className="mt-0.5 w-full bg-transparent text-sm text-ink placeholder:text-mute focus:outline-none"
                  />
                </>
              )}
            </div>

            <div className="min-w-0 flex-1 border-t border-line px-3 py-1.5 md:border-l md:border-t-0">
              <label
                htmlFor="fm-date"
                className="block text-[10px] font-bold uppercase tracking-wider text-ink"
              >
                Date
              </label>
              <input
                id="fm-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-0.5 w-full bg-transparent text-sm text-ink focus:outline-none"
              />
            </div>

            <div className="min-w-0 flex-1 border-t border-line px-3 py-1.5 md:border-l md:border-t-0">
              <label
                htmlFor="fm-time"
                className="block text-[10px] font-bold uppercase tracking-wider text-ink"
              >
                Time
              </label>
              <input
                id="fm-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="mt-0.5 w-full bg-transparent text-sm text-ink focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="inline-flex shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#0F223A] px-5 py-3 text-xs font-bold text-white transition hover:bg-[#193354] dark:bg-white dark:text-[#0F223A] md:ml-2 sm:text-sm"
            >
              Book a service
            </button>
          </form>
        </div>
      </section>

      {/* Optional Organization Properties Panel */}
      {organization && (
        <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-line bg-soft/60 p-6 sm:p-8">
            <h2 className="text-xl font-bold text-ink sm:text-2xl">
              {organization.name} property management
            </h2>
            <p className="mt-1.5 text-sm text-mute">
              Management information and properties for {organization.name}
              {[organization.city, organization.state].filter(Boolean).length
                ? ` in ${[organization.city, organization.state].filter(Boolean).join(", ")}`
                : ""}
              .
            </p>
            <div className="mt-3 flex flex-wrap gap-4 text-xs font-semibold text-ink">
              <span>
                {properties.length}{" "}
                {properties.length === 1 ? "property" : "properties"} managed
              </span>
              <Link
                className="text-[#8A6732] underline dark:text-[#E5C68E]"
                href={listingsHref}
              >
                Browse listings
              </Link>
              <Link
                className="text-[#8A6732] underline dark:text-[#E5C68E]"
                href={contactHref}
              >
                Contact {organization.name}
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* 2. HOW IT WORKS */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8A6732] dark:text-[#C8A46B]">
            HOW IT WORKS
          </p>
          <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Book in 3 simple steps
          </h2>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          {HOW_IT_WORKS.map((item) => (
            <div
              key={item.step}
              className="rounded-2xl border border-line bg-card p-6 shadow-xs"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#0F223A] text-xs font-bold text-white dark:bg-[#C8A46B] dark:text-[#0B1C31]">
                {item.step}
              </span>
              <h3 className="mt-4 text-base font-bold text-ink">{item.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-mute">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. OUR SERVICES (9 Cards Grid) */}
      <section
        id="our-services"
        className="border-y border-line bg-[#F7F4ED] py-16 dark:bg-soft/35 sm:py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-lg space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8A6732] dark:text-[#C8A46B]">
              OUR SERVICES
            </p>
            <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Care for your property, tailored to what it needs
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {SERVICES.map((service) => {
              const Icon = service.icon;
              return (
                <div
                  key={service.id}
                  className="flex flex-col justify-between rounded-2xl border border-line bg-card p-5 shadow-xs transition hover:border-[#C8A46B]/80"
                >
                  <div>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-soft text-[#8A6732] dark:text-[#C8A46B]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 text-sm font-bold text-ink">
                      {service.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-mute">
                      {service.description}
                    </p>
                  </div>

                  <div className="mt-5">
                    <button
                      type="button"
                      onClick={() => handleServiceSelect(service.title)}
                      className="inline-flex cursor-pointer items-center rounded-full border border-line bg-soft px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:bg-[#0F223A] hover:text-white dark:hover:bg-white dark:hover:text-[#0F223A]"
                    >
                      Book now
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. WHAT OUR CLIENTS SAY + Dark Navy Bottom CTA */}
      <section className="mx-auto max-w-7xl space-y-14 px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div>
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8A6732] dark:text-[#C8A46B]">
              WHAT OUR CLIENTS SAY
            </p>
            <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Trusted by property owners
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
            {TESTIMONIALS.map((item) => (
              <div
                key={item.author}
                className="flex flex-col justify-between rounded-2xl border border-line bg-card p-6 shadow-xs"
              >
                <div>
                  <div className="flex items-center gap-1 text-[#C8A46B]" aria-label="5 out of 5 stars">
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Star key={idx} className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    ))}
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-ink">
                    &ldquo;{item.quote}&rdquo;
                  </p>
                </div>
                <div className="mt-5 border-t border-line pt-4">
                  <p className="text-xs font-bold text-ink">{item.author}</p>
                  <p className="text-[11px] text-mute">{item.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Dark Navy Bottom CTA Banner */}
        <div className="rounded-2xl bg-[#0B1C31] px-6 py-8 text-white shadow-lg sm:px-10 sm:py-10">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-lg space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C8A46B]">
                NEED REGULAR CARE?
              </p>
              <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Your property is in safe hands with us.
              </h2>
              <p className="text-sm text-slate-300">
                Book a technician today, or talk to us about ongoing care for your property.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="#quick-book"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#C8A46B] px-5 py-2.5 text-xs font-bold text-[#0B1C31] transition hover:bg-[#d6b680]"
              >
                <span>Book a service</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <Link
                href={contactHref}
                className="inline-flex items-center justify-center rounded-full border border-white/30 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-white/10"
              >
                Talk to us
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

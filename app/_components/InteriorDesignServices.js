import Image from "next/image";
import Link from "next/link";

const interiorServices = [
  {
    title: "Shortlet & Airbnb Setups",
    message:
      "Turn empty units into high-converting shortlets with durable hotel-grade furniture, lighting, art, and linen packages ready for guests.",
    imgSrc: "/carousel-photo01.png",
  },
  {
    title: "Residential Home Interiors",
    message:
      "Warm, functional living spaces tailored to your lifestyle—covering living rooms, bedrooms, kitchens, and bespoke storage solutions.",
    imgSrc: "/image1.png",
  },
  {
    title: "Corporate & Office Spaces",
    message:
      "Modern, productive work environments designed with acoustic comfort, ergonomic workstations, executive suites, and branded reception areas.",
    imgSrc: "/image2.png",
  },
  {
    title: "New Development Show Units",
    message:
      "Model apartments and bulk furnishing packages for property developers and landlords looking to lease or sell faster at premium rates.",
    imgSrc: "/image3.png",
  },
  {
    title: "Custom Furnishing & Styling",
    message:
      "Bespoke sofas, dining tables, window treatments, and curated decor pieces sourced and finished by vetted local and international artisans.",
    imgSrc: "/service-img01.jpeg",
  },
  {
    title: "Renovation & Space Remodeling",
    message:
      "End-to-end interior upgrades including POP ceilings, lighting design, tiling, cabinetry, and wall finishes supervised from start to finish.",
    imgSrc: "/service-img02.jpeg",
  },
];

const InteriorDesignServices = ({ organizationId }) => {
  const contactHref = organizationId
    ? `/contact?organizationId=${encodeURIComponent(organizationId)}`
    : "/contact";

  return (
    <section className="flex flex-col gap-16 pt-12 lg:py-[120px] lg:pt-0">
      <div className="flex flex-col gap-4">
        <p className="text-center text-lg font-bold text-primary lg:text-2xl">
          Our Interior Design Services
        </p>
        <p className="text-center text-base text-mute lg:text-lg">
          Thoughtful Design &amp; Turnkey Furnishing for Every Kind of Property.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-x-6 gap-y-8 lg:grid-cols-3 lg:gap-y-12">
        {interiorServices.map(({ title, message, imgSrc }) => (
          <div
            className="flex flex-col gap-4 rounded-xl border border-line bg-card p-4 shadow-xs"
            key={title}
          >
            <div className="relative h-[251px] w-full">
              <Image
                src={imgSrc}
                className="rounded-lg object-cover"
                fill
                alt={`${title} photo`}
              />
            </div>
            <p className="text-center text-lg font-semibold text-ink">{title}</p>
            <span className="flex-1 text-center font-mono text-sm leading-relaxed text-mute">
              {message}
            </span>
            <Link
              href={contactHref}
              className="rounded-lg bg-primary p-3.5 text-center font-mono text-sm font-bold text-white transition hover:bg-primary/90"
            >
              Book a Consultation
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
};

export default InteriorDesignServices;

import Image from "next/image";
import Link from "next/link";

const InteriorDesignBanner = ({ organization, organizationId }) => {
  const contactHref = organizationId
    ? `/contact?organizationId=${encodeURIComponent(organizationId)}`
    : "/contact";

  return (
    <div className="relative h-[615px] w-full">
      <Image
        src="/carousel-photo01.png"
        fill
        alt="Interior design showcase"
        className="object-cover"
      />
      <div className="absolute inset-0 bg-black/70" />
      <div className="absolute left-6 right-6 top-[165px] z-10 flex flex-col gap-8 lg:left-[7%] lg:right-0 lg:top-[197px] lg:w-[718px]">
        <p className="text-2xl font-bold text-white lg:text-4xl">
          Interior design &amp; furnishing by {organization?.name || "Xpacy"}
        </p>
        <p className="font-mono text-base text-white lg:font-sans lg:text-lg">
          {organization?.city || organization?.state
            ? `Shortlet setups, homes, offices and new developments designed and furnished in ${[
                organization.city,
                organization.state,
              ]
                .filter(Boolean)
                .join(", ")}.`
            : "Shortlet setups, homes, offices and new developments, designed and furnished."}
        </p>
        <div>
          <Link
            href={contactHref}
            className="inline-block rounded-lg bg-primary px-5 py-3.5 font-mono text-sm font-semibold text-white transition hover:bg-primary/90"
          >
            {organization?.name
              ? `Contact ${organization.name}`
              : "Book a Consultation"}
          </Link>
        </div>
      </div>
    </div>
  );
};

export default InteriorDesignBanner;

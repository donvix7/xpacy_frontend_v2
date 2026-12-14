

export default function SectionLayout({children, heading, subheading, bgColor, featured = false}){

    return (
      <section
        className={`px-5 py-12 space-y-8 sm:px-6 md:py-[120px] md:px-[7%] flex flex-col md:space-y-16 ${featured ? "relative": ""}  ${
          bgColor ? "bg-linear-180 from-soft/70 to-canvas overflow-hidden" : ""
        }`}
      >
        <div className="flex flex-col text-center space-y-3 md:space-y-4">
          <p className="font-bold text-ink text-xl md:text-2xl">{heading}</p>
          <p className="font-normal md:text-md text-mute text-base font-mono md:font-sans">{subheading}</p>
        </div>
        {children}
      </section>
    );
}

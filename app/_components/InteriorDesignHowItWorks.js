const howItWorks = [
  {
    title: "Share Your Space & Brief",
    subTitle:
      "Tell us about your apartment, shortlet, office, or new development and your budget.",
  },
  {
    title: "Concept & 3D Design",
    subTitle:
      "Review tailored mood boards, space plans, and transparent furnishing itemized quotes.",
  },
  {
    title: "Procurement & Turnkey Setup",
    subTitle:
      "Our team handles sourcing, custom fabrication, delivery, and final styling ready for move-in.",
  },
];

const InteriorDesignHowItWorks = () => {
  return (
    <section className="flex flex-col gap-16 py-12 lg:py-[120px]">
      <div className="flex flex-col gap-4">
        <p className="text-center text-lg font-bold text-primary lg:text-2xl">
          How It Works
        </p>
        <p className="text-center text-base text-mute lg:text-lg">
          Transform your space from brief to turnkey handover in 3 simple steps.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {howItWorks.map(({ title, subTitle }, index) => (
          <div
            className="flex flex-col gap-6 rounded-lg bg-primary-900 p-10 lg:p-12"
            key={title}
          >
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-center">
              <p className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-100">
                <span className="text-center font-mono text-2xl font-bold text-slate-900">
                  0{index + 1}
                </span>
              </p>
            </div>
            <div className="flex flex-col gap-3">
              <p className="text-lg font-semibold text-white">{title}</p>
              <p className="font-mono text-sm text-white/90">{subTitle}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default InteriorDesignHowItWorks;

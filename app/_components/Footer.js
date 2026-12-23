import Link from "next/link";

export default function Footer() {
  return (
    <footer className="border-t border-line bg-card/95 text-ink backdrop-blur-md transition-colors">
      <div className="mx-auto w-full max-w-7xl px-5 pt-12 pb-8 sm:px-6 md:px-[7%]">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-[1.35fr_1fr_1fr_1fr]">
          {/* Brand & Contact */}
          <div>
            <Link href="/" className="inline-flex items-center">
              <img
                src="/logo.png"
                alt="Xpacy Logo"
                className="logo-light-theme h-6 w-auto object-contain"
              />
              <img
                src="/logo-1.png"
                alt="Xpacy Logo"
                className="logo-dark-theme h-6 w-auto object-contain"
              />
            </Link>
            <div className="mt-3 space-y-1.5 text-[13px] leading-relaxed text-mute">
              <p>Experience Ease...</p>
              <p>No. 1 Joe Akonobi Street, Ojodu Berger</p>
              <p>
                <a
                  href="tel:09068557780"
                  className="transition-colors hover:text-ink"
                >
                  09068557780
                </a>
              </p>
            </div>
          </div>

          {/* Explore */}
          <div>
            <p className="text-[13px] font-semibold text-ink">Explore</p>
            <nav
              aria-label="Explore links"
              className="mt-3 flex flex-col gap-2 text-[13px] text-mute"
            >
              <Link
                href="/?type=shortlet"
                className="w-fit transition-colors hover:text-ink"
              >
                Stays
              </Link>
              <Link
                href="/?type=rent"
                className="w-fit transition-colors hover:text-ink"
              >
                Long stays
              </Link>
              <Link
                href="/?type=buy"
                className="w-fit transition-colors hover:text-ink"
              >
                Buy
              </Link>
            </nav>
          </div>

          {/* Services */}
          <div>
            <p className="text-[13px] font-semibold text-ink">Services</p>
            <nav
              aria-label="Services links"
              className="mt-3 flex flex-col gap-2 text-[13px] text-mute"
            >
              <Link
                href="/interior-design"
                className="w-fit transition-colors hover:text-ink"
              >
                Interior design
              </Link>
              <Link
                href="/management"
                className="w-fit transition-colors hover:text-ink"
              >
                Facility Management
              </Link>
              <Link
                href="/business"
                className="w-fit transition-colors hover:text-ink"
              >
                Xpacy For Business
              </Link>
            </nav>
          </div>

          {/* Help */}
          <div>
            <p className="text-[13px] font-semibold text-ink">Help</p>
            <nav
              aria-label="Help links"
              className="mt-3 flex flex-col gap-2 text-[13px] text-mute"
            >
              <Link
                href="/contact"
                className="w-fit transition-colors hover:text-ink"
              >
                Company support
              </Link>
              <Link
                href="/terms"
                className="w-fit transition-colors hover:text-ink"
              >
                Terms and conditions
              </Link>
              <Link
                href="/privacy"
                className="w-fit transition-colors hover:text-ink"
              >
                Privacy policy
              </Link>
            </nav>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-10 flex flex-col gap-3 border-t border-line pt-6 text-xs text-mute sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {new Date().getFullYear()} Xpacy Limited</p>
          <div className="flex items-center gap-2">
            <Link href="#" className="transition-colors hover:text-ink">
              Instagram
            </Link>
            <span aria-hidden="true">&middot;</span>
            <Link href="#" className="transition-colors hover:text-ink">
              LinkedIn
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

import Link from "next/link";
import { FaFacebook, FaInstagram, FaTiktok, FaXTwitter } from "react-icons/fa6";
import {
  Armchair,
  BookOpen,
  BriefcaseBusiness,
  Building2,
  FileText,
  Home,
  KeyRound,
  LifeBuoy,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";

export default function Footer() {
  return (
    <footer className="flex flex-col gap-10 border-t border-line/20 bg-side px-5 py-12 text-white sm:px-6 md:px-[7%] md:pt-16 md:pb-8">
         <div className="flex flex-col items-center gap-2.5">
            <img
              src="/xpacy-footer-logo.png"
              alt="xpacy logo"
              className="w-full max-w-[220px]"
            />
            <p className="text-sm leading-relaxed text-white/85  w-[220px]">
              Experience Ease,
              <br />
              Find Your Dream Property
            </p>
          </div>
          <div>

      <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-10 md:grid-cols-3 md:items-start">
        {/* Left: Company */}
        <div className="order-2 flex flex-col gap-4 md:order-1">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-side-mute">
            Company
          </p>
          <nav
            aria-label="Company links"
            className="flex flex-col !bg-transparent font-mono text-sm font-medium "
          >
            <Link href="/listings?type=shortlet" className="inline-flex min-h-9 items-center gap-2.5 text-white/90 transition-colors hover:text-white">
              <Home className="h-4 w-4 shrink-0 text-side-mute" aria-hidden="true" />
              Stays
            </Link>
            <Link href="/listings?type=buy" className="inline-flex min-h-9 items-center gap-2.5 text-white/90 transition-colors hover:text-white">
              <ShoppingBag className="h-4 w-4 shrink-0 text-side-mute" aria-hidden="true" />
              Buy
            </Link>
            <Link href="/listings?type=rent" className="inline-flex min-h-9 items-center gap-2.5 text-white/90 transition-colors hover:text-white">
              <KeyRound className="h-4 w-4 shrink-0 text-side-mute" aria-hidden="true" />
              Long stays
            </Link>
            <Link href="/interior-design" className="inline-flex min-h-9 items-center gap-2.5 text-white/90 transition-colors hover:text-white">
              <Armchair className="h-4 w-4 shrink-0 text-side-mute" aria-hidden="true" />
              Interior Design
            </Link>
            <Link href="/management" className="inline-flex min-h-9 items-center gap-2.5 text-white/90 transition-colors hover:text-white">
              <Building2 className="h-4 w-4 shrink-0 text-side-mute" aria-hidden="true" />
              Facility Management
            </Link>
            <Link href="/business" className="inline-flex min-h-9 items-center gap-2.5 text-white/90 transition-colors hover:text-white">
              <BriefcaseBusiness className="h-4 w-4 shrink-0 text-side-mute" aria-hidden="true" />
              Xpacy For Business
            </Link>
            <Link href="/blogs" className="inline-flex min-h-9 items-center gap-2.5 text-white/90 transition-colors hover:text-white">
              <BookOpen className="h-4 w-4 shrink-0 text-side-mute" aria-hidden="true" />
              Journal
            </Link>
            <Link href="/contact" className="inline-flex min-h-9 items-center gap-2.5 text-white/90 transition-colors hover:text-white">
              <MessageSquare className="h-4 w-4 shrink-0 text-side-mute" aria-hidden="true" />
              Contact
            </Link>
          </nav>
        </div>

        {/* Middle: Brand, Contact & Social Icons */}
        <div className="order-1 flex flex-col items-start gap-5 text-left md:order-2">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-side-mute">
            Contact
          </p>

          <div className="flex flex-col gap-4 font-mono text-[13.5px] text-white/80">
            <p className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-side-mute" aria-hidden="true" />
              <span>
                <span className="font-semibold text-white">Address:</span> No. 1 Joe Akonobi Street, Ojodu Berger.
              </span>
            </p>
            <p className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 shrink-0 text-side-mute" aria-hidden="true" />
              <span>
                <span className="font-semibold text-white">Email:</span>{" "}
                <a href="mailto:info@xpacy.com" className="transition-colors hover:text-white hover:underline">
                  info@xpacy.com
                </a>
              </span>
            </p>
            <p className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 shrink-0 text-side-mute" aria-hidden="true" />
              <span>
                <span className="font-semibold text-white">Phone:</span>{" "}
                <a href="tel:09068557780" className="transition-colors hover:text-white hover:underline">
                  09068557780
                </a>
              </span>
            </p>
          </div>

          <div className="flex items-center justify-center gap-5">
            <Link
              href="#"
              aria-label="Facebook"
              className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/10 text-lg text-white transition-colors hover:bg-white/20"
            >
              <FaFacebook />
            </Link>
            <Link
              href="#"
              aria-label="X"
              className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/10 text-lg text-white transition-colors hover:bg-white/20"
            >
              <FaXTwitter />
            </Link>
            <Link
              href="#"
              aria-label="Instagram"
              className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/10 text-lg text-white transition-colors hover:bg-white/20"
            >
              <FaInstagram />
            </Link>
            <Link
              href="#"
              aria-label="TikTok"
              className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/10 text-lg text-white transition-colors hover:bg-white/20"
            >
              <FaTiktok />
            </Link>
          </div>
        </div>

        {/* Right: Help */}
        <div className="order-3 flex flex-col gap-4 md:items-start md:text-left">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-side-mute">
            Help
          </p>
          <nav
            aria-label="Help links"
            className="flex flex-col !bg-transparent space-y-1.5 font-mono text-sm font-medium sm:space-y-2 md:items-start"
          >
            <Link href="/contact" className="inline-flex min-h-9 items-center gap-2.5 text-white/90 transition-colors hover:text-white">
              <LifeBuoy className="h-4 w-4 shrink-0 text-side-mute" aria-hidden="true" />
              Company Support
            </Link>
            <Link href="/terms" className="inline-flex min-h-9 items-center gap-2.5 text-white/90 transition-colors hover:text-white">
              <FileText className="h-4 w-4 shrink-0 text-side-mute" aria-hidden="true" />
              Terms &amp; Conditions
            </Link>
            <Link href="/privacy" className="inline-flex min-h-9 items-center gap-2.5 text-white/90 transition-colors hover:text-white">
              <ShieldCheck className="h-4 w-4 shrink-0 text-side-mute" aria-hidden="true" />
              Privacy Policy
            </Link>
          </nav>
        </div>
      </div>
      </div>

      <div className="mx-auto w-full max-w-7xl border-t border-white/15 pt-6">
        <p className="text-center font-mono text-xs font-light text-white/80">
          &copy; Copyright <span>{new Date().getFullYear()}</span>, All Rights Reserved by Xpacy
        </p>
      </div>
    </footer>
  );
}

"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import HeroChartAnimation from "./HeroChartAnimation";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Building2, Pause, Play } from "lucide-react";

// Fallback slides used when backend banners are missing/empty
const DEFAULT_SLIDES = [
  "/carousel-photo01.png",
  "/management_banner.jpg",
];

const SLIDE_INTERVAL = 5000;
const CDN_BASE = "https://app.xpacy.com/src/upload/homepage_slider/";

/**
 * Respects prefers-reduced-motion so users who've opted out
 * of animation get a static hero.
 */
function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const handler = (e) => setReduced(e.matches);
    mq.addEventListener?.("change", handler);
    return () => mq.removeEventListener?.("change", handler);
  }, []);
  return reduced;
}

export default function PMHeroSection({ banners = [], isAuthenticated = false }) {
  // Memoize slide list so it's stable between renders
  const slides = useMemo(() => {
    const backendImages = (banners || [])
      .filter((b) => b?.image_url)
      .map((b) => ({
        src: `${CDN_BASE}${b.image_url}`,
        isLocal: false,
      }));

    return backendImages.length > 0
      ? backendImages
      : DEFAULT_SLIDES.map((src) => ({ src, isLocal: true }));
  }, [banners]);

  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const prefersReducedMotion = usePrefersReducedMotion();
  const sectionRef = useRef(null);
  const isVisibleRef = useRef(true);

  // Reset slide index if the slide set changes
  useEffect(() => {
    setCurrentSlide(0);
  }, [slides.length]);

  // Auto-advance; pauses on hover, focus, off-screen, and reduced-motion
  useEffect(() => {
    if (!slides.length || slides.length < 2) return;
    if (isPaused || prefersReducedMotion) return;

    const interval = setInterval(() => {
      if (!isVisibleRef.current) return;
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, SLIDE_INTERVAL);

    return () => clearInterval(interval);
  }, [slides.length, isPaused, prefersReducedMotion]);

  // Pause when the section scrolls out of view (saves CPU/battery)
  useEffect(() => {
    if (!sectionRef.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisibleRef.current = entry.isIntersecting;
      },
      { threshold: 0.15 }
    );
    observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  const goTo = useCallback(
    (idx) => setCurrentSlide(((idx % slides.length) + slides.length) % slides.length),
    [slides.length]
  );

  const handleKeyDown = useCallback(
    (e) => {
      if (e.key === "ArrowRight") goTo(currentSlide + 1);
      else if (e.key === "ArrowLeft") goTo(currentSlide - 1);
    },
    [currentSlide, goTo]
  );

  return (
    <section
      ref={sectionRef}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      onKeyDown={handleKeyDown}
      aria-roledescription="carousel"
      aria-label="Xpacy property management hero"
      className="relative flex items-center overflow-hidden px-5 pb-14 pt-10 text-white sm:px-6 sm:pb-20 sm:pt-12 md:px-[7%] md:pb-28 md:pt-16 lg:min-h-[740px]"
    >
      {/* 1. Background Images — cross-fade, no scale jitter */}
      <div className="absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
        {slides.map(({ src, isLocal }, index) => {
          const isActive = index === currentSlide;
          return (
            <div
              key={`${src}-${index}`}
              className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
                isActive
                  ? "opacity-100"
                  : "opacity-0 pointer-events-none"
              }`}
            >
              <Image
                src={src}
                alt=""
                fill
                unoptimized={!isLocal}
                priority={index === 0}
                loading={index === 0 ? "eager" : "lazy"}
                sizes="100vw"
                className="object-cover"
              />
            </div>
          );
        })}
      </div>

      {/* 2. Cinematic Navy & Gradient Dark Overlays */}
      <div
        className="absolute inset-0 z-[1] bg-gradient-to-r from-[#0d1a24]/85 via-[#14242f]/75 to-[#14242f]/55"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 z-[1] bg-gradient-to-t from-[#0d1a24]/60 via-transparent to-[#0d1a24]/30"
        aria-hidden="true"
      />

      {/* 3. Subtle ambient light accents */}
      <div
        className="absolute top-1/4 -left-48 h-96 w-96 rounded-full bg-primary-700/25 blur-[130px] pointer-events-none z-[2]"
        aria-hidden="true"
      />
      <div
        className="absolute bottom-10 right-0 h-96 w-96 rounded-full bg-secondary/20 blur-[140px] pointer-events-none z-[2]"
        aria-hidden="true"
      />

      {/* 4. Foreground Hero Content Grid */}
      <div className="relative z-10 mx-auto grid w-full max-w-7xl grid-cols-1 items-start gap-8 sm:gap-12 lg:grid-cols-12 lg:gap-10">
        {/* Left Column */}
        <div className="flex flex-col items-start space-y-6 sm:space-y-7 lg:col-span-7">
          <h1 className="text-[27px] font-bold leading-[1.15] tracking-tight text-white font-sans sm:text-4xl md:text-[42px] lg:text-5xl">
            Property search refined for ease.
            <span className="mt-1 block bg-gradient-to-r from-secondary-500 via-secondary to-[#e8d5b5] bg-clip-text text-transparent">
              with Xpacy.
            </span>
          </h1>

          <p className="max-w-xl font-mono text-[15px] leading-relaxed text-white/85 sm:text-base md:text-lg">
            From lease signing to maintenance requests. Tenant portals, owner
            portals, automated workflows — one
            unified platform.
          </p>

          <Link
            href="/listings"
            className="group inline-flex items-center gap-3 rounded-full border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white shadow-lg backdrop-blur-md transition-all hover:border-secondary hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-secondary"
          >
            <span className="grid h-8 w-8 place-items-center rounded-full bg-secondary/20 text-secondary">
              <Building2 className="h-4 w-4" aria-hidden="true" />
            </span>
            Explore property listings
            <ArrowUpRight
              className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>

          {/* Slide Controls */}
          {slides.length > 1 && (
            <div className="flex items-center gap-2 pt-1">
              {/* Dots */}
              <div className="-ml-2 flex items-center">
                {slides.map((_, dotIdx) => {
                  const active = currentSlide === dotIdx;
                  return (
                    <button
                      key={dotIdx}
                      type="button"
                      onClick={() => goTo(dotIdx)}
                      aria-label={`Jump to slide ${dotIdx + 1} of ${slides.length}`}
                      aria-current={active ? "true" : undefined}
                      className="grid h-10 w-10 cursor-pointer place-items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 focus-visible:ring-offset-transparent rounded-full"
                    >
                      <span
                        className={`h-2 rounded-full transition-all duration-300 ${
                          active
                            ? "w-8 bg-secondary"
                            : "w-2 bg-white/40 hover:bg-white/70"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              {/* Pause / Play (only meaningful when autoplay is active) */}
              {!prefersReducedMotion && (
                <button
                  type="button"
                  onClick={() => setIsPaused((p) => !p)}
                  aria-label={isPaused ? "Resume slideshow" : "Pause slideshow"}
                  aria-pressed={isPaused}
                  className="grid h-9 w-9 place-items-center rounded-full border border-white/25 bg-white/10 text-white/80 backdrop-blur-md transition hover:bg-white/20 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
                >
                  {isPaused ? (
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Animated Portfolio Chart */}
        <div className="lg:col-span-5 w-full">
          <HeroChartAnimation />
        </div>
      </div>

      {/* Announce slide changes to assistive tech */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        Slide {currentSlide + 1} of {slides.length}
      </div>
    </section>
  );
}
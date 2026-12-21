"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const FRANCHISE_BANNERS = [
  {
    src: "/banners/franchise-banner-1.jpg",
    alt: "Be a part of India's fastest-growing cinema chain — Franchise Partner Opportunity",
  },
  {
    src: "/banners/franchise-banner-2.jpg",
    alt: "Franchise Partner Opportunity — 150+ Screens, 50+ Cinemas, 15+ Years of Experience",
  },
  {
    src: "/banners/franchise-banner-3.jpg",
    alt: "Grow Together with India's Fastest-Growing Cinema Chain — Partner With Us",
  },
];

export default function FranchiseBannerCarousel() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % FRANCHISE_BANNERS.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [paused]);

  const goPrev = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveIdx((prev) => (prev - 1 + FRANCHISE_BANNERS.length) % FRANCHISE_BANNERS.length);
  };

  const goNext = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveIdx((prev) => (prev + 1) % FRANCHISE_BANNERS.length);
  };

  return (
    <section
      className="relative w-full bg-black border-t border-white/5 overflow-hidden group"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-label="Franchise Partner Opportunity Banners"
    >
      <Link href="/franchise-with-us" className="block relative w-full">
        {/* Aspect-locked container using the first image to prevent layout shift and text cropping */}
        <img
          src={FRANCHISE_BANNERS[0].src}
          alt=""
          aria-hidden="true"
          className="w-full h-auto block opacity-0 pointer-events-none select-none"
        />

        {FRANCHISE_BANNERS.map((banner, idx) => (
          <img
            key={banner.src}
            src={banner.src}
            alt={banner.alt}
            loading={idx === 0 ? "eager" : "lazy"}
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ease-in-out ${
              idx === activeIdx ? "opacity-100" : "opacity-0"
            }`}
          />
        ))}
      </Link>

      {/* Prev / Next Arrows */}
      <button
        type="button"
        onClick={goPrev}
        aria-label="Previous franchise banner"
        className="absolute left-3 md:left-6 top-1/2 -translate-y-1/2 z-20 w-9 h-9 md:w-11 md:h-11 rounded-full bg-black/50 backdrop-blur-sm border border-white/15 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-200 hover:bg-primary-gold hover:text-black hover:border-primary-gold cursor-pointer"
      >
        ←
      </button>
      <button
        type="button"
        onClick={goNext}
        aria-label="Next franchise banner"
        className="absolute right-3 md:right-6 top-1/2 -translate-y-1/2 z-20 w-9 h-9 md:w-11 md:h-11 rounded-full bg-black/50 backdrop-blur-sm border border-white/15 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-200 hover:bg-primary-gold hover:text-black hover:border-primary-gold cursor-pointer"
      >
        →
      </button>

      {/* Indicator Dots */}
      <div className="absolute bottom-2.5 md:bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
        {FRANCHISE_BANNERS.map((banner, idx) => (
          <button
            key={banner.src}
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setActiveIdx(idx);
            }}
            aria-label={`Go to banner ${idx + 1}`}
            className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
              idx === activeIdx
                ? "w-7 bg-primary-gold"
                : "w-2 bg-white/40 hover:bg-white/70"
            }`}
          />
        ))}
      </div>
    </section>
  );
}

'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import type { ImageDisplayMode, ImageFocalPosition } from '@holstein/constants';
import type { BannerDTO } from '@holstein/shared-types';

export interface DynamicHeroSlide {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  imageUrl: string;
  mobileImageUrl?: string;
  imageFit?: ImageDisplayMode;
  imagePosition?: ImageFocalPosition;
  ctaText?: string;
  ctaLink?: string;
  isActive?: boolean;
}

const POSITION_CLS: Record<ImageFocalPosition, string> = {
  center: 'object-center',
  top: 'object-top',
  bottom: 'object-bottom',
  left: 'object-left',
  right: 'object-right',
};

export function HeroBannerSlider({
  cmsSlides,
  banners,
  fallback,
  autoPlayMs = 5000,
}: {
  cmsSlides?: DynamicHeroSlide[];
  banners: BannerDTO[];
  fallback: {
    imageUrl: string;
    badge?: string;
    title: string;
    subtitle?: string;
    primaryCta?: { label: string; href: string };
    secondaryCta?: { label: string; href: string };
  };
  autoPlayMs?: number;
}) {
  // Primary source: HERO_BANNER metadata slides managed inside Admin Page Sections
  const activeCmsSlides = (cmsSlides || [])
    .filter((s) => s.isActive !== false && s.imageUrl?.trim())
    .slice(0, 4);

  // Backward-compatible fallback: existing BannerModel HERO records
  const activeBannerRecords = banners
    .filter((b) => b.isActive !== false && b.placement === 'HERO' && b.imageUrl?.trim())
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .slice(0, 4)
    .map((b) => ({
      id: b._id,
      title: b.title,
      subtitle: b.subtitle,
      description: b.description,
      imageUrl: b.imageUrl,
      mobileImageUrl: b.mobileImageUrl,
      imageFit: b.imageFit || ('CONTAIN' as ImageDisplayMode),
      imagePosition: (b.imagePosition || 'center') as ImageFocalPosition,
      ctaText: b.ctaText,
      ctaLink: b.ctaLink,
      isActive: true,
    }));

  const slides: DynamicHeroSlide[] =
    activeCmsSlides.length > 0
      ? activeCmsSlides
      : activeBannerRecords.length > 0
        ? activeBannerRecords
        : [
            {
              id: 'hero-single-fallback',
              title: fallback.title,
              subtitle: fallback.badge,
              description: fallback.subtitle,
              imageUrl: fallback.imageUrl,
              imageFit: 'CONTAIN',
              imagePosition: 'center',
              ctaText: fallback.primaryCta?.label,
              ctaLink: fallback.primaryCta?.href,
              isActive: true,
            },
          ];

  const [index, setIndex] = useState(0);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [manualPaused, setManualPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const isMultiSlide = slides.length > 1;
  const paused = hoverPaused || manualPaused;

  useEffect(() => {
    if (!isMultiSlide || paused) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, autoPlayMs);
    return () => clearInterval(timer);
  }, [isMultiSlide, slides.length, paused, autoPlayMs]);

  const safeIndex = index % slides.length;
  const current = slides[safeIndex];

  const handlePrev = () => setIndex((i) => (i - 1 + slides.length) % slides.length);
  const handleNext = () => setIndex((i) => (i + 1) % slides.length);

  return (
    <section
      className="relative w-full overflow-hidden border-b border-[#E8D7B8] bg-[#FAF6ED]"
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (!isMultiSlide || touchStartX.current === null) return;
        const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
        const delta = touchStartX.current - endX;
        if (Math.abs(delta) > 45) {
          if (delta > 0) handleNext();
          else handlePrev();
        }
        touchStartX.current = null;
      }}
    >
      {/* Animated Horizontal Sliding Carousel Track (Uncropped & Responsive) */}
      <div className="relative w-full overflow-hidden bg-white">
        <div
          className="flex w-full transition-transform duration-700 ease-out will-change-transform"
          style={{ transform: `translateX(-${safeIndex * 100}%)` }}
        >
          {slides.map((slide) => {
            const fit = slide.imageFit || 'CONTAIN';
            const posCls = POSITION_CLS[slide.imagePosition || 'center'] || 'object-center';
            const desktopImgCls =
              fit === 'COVER'
                ? `h-[240px] sm:h-[380px] lg:h-[500px] w-full object-cover ${posCls}`
                : 'mx-auto h-auto max-h-[540px] w-full object-contain bg-white';

            const slideVisual = slide.mobileImageUrl ? (
              <>
                <img
                  src={slide.imageUrl}
                  alt={slide.title}
                  className={`hidden md:block ${desktopImgCls}`}
                />
                <img
                  src={slide.mobileImageUrl}
                  alt={slide.title}
                  className="block max-h-[420px] w-full object-contain md:hidden"
                />
              </>
            ) : (
              <img
                src={slide.imageUrl}
                alt={slide.title}
                className={`block ${desktopImgCls}`}
              />
            );

            return (
              <div key={slide.id} className="w-full shrink-0 bg-white">
                {slide.ctaLink ? (
                  <Link href={slide.ctaLink} className="block w-full focus:outline-none">
                    {slideVisual}
                  </Link>
                ) : (
                  slideVisual
                )}
              </div>
            );
          })}
        </div>

        {/* Floating Carousel Controls + Overlay Pagination Pill (visible whenever >1 banner) */}
        {isMultiSlide && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous Hero Banner"
              className="absolute left-2.5 top-1/2 z-20 -translate-y-1/2 rounded-full border border-[#E8D7B8] bg-white/95 p-2 text-gray-900 shadow-lg backdrop-blur transition hover:scale-105 hover:bg-white sm:left-5 sm:p-3"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={handleNext}
              aria-label="Next Hero Banner"
              className="absolute right-2.5 top-1/2 z-20 -translate-y-1/2 rounded-full border border-[#E8D7B8] bg-white/95 p-2 text-gray-900 shadow-lg backdrop-blur transition hover:scale-105 hover:bg-white sm:right-5 sm:p-3"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            {/* Bottom-center Carousel Progress Dots + Counter Badge over Stage Bottom */}
            <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-4">
              <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/25 bg-gray-900/75 px-3 py-1.5 text-white shadow-lg backdrop-blur-md">
                <span className="text-[11px] font-bold tracking-wider text-[#F4D58D]">
                  0{safeIndex + 1} / 0{slides.length}
                </span>
                <div className="flex items-center gap-1.5">
                  {slides.map((s, idx) => (
                    <button
                      key={`dot-${s.id}`}
                      type="button"
                      onClick={() => setIndex(idx)}
                      aria-label={`Go to banner ${idx + 1}: ${s.title}`}
                      className={`h-2 rounded-full transition-all duration-300 ${
                        idx === safeIndex
                          ? 'w-7 bg-[#E5BD6B]'
                          : 'w-2 bg-white/50 hover:bg-white/80'
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setManualPaused((p) => !p)}
                  aria-label={manualPaused ? 'Play hero slider' : 'Pause hero slider'}
                  className="ml-0.5 rounded-full bg-white/15 p-1 text-white transition hover:bg-white/25"
                >
                  {manualPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Readable Hero Caption, CTAs & Named Slide Tabs Below Banner Image */}
      <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:py-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="max-w-3xl space-y-1.5">
            {current.subtitle && (
              <span className="inline-flex items-center gap-2 rounded-full border border-[#E8D7B8] bg-white px-3.5 py-1 text-xs font-bold uppercase tracking-[0.14em] text-[#8F6526]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#B4843D]" />
                {current.subtitle}
              </span>
            )}
            <h1 className="text-2xl font-extrabold tracking-tight text-[#111827] sm:text-3xl lg:text-4xl">
              {current.title}
            </h1>
            {current.description && (
              <p className="text-sm leading-relaxed text-gray-600 sm:text-base">
                {current.description}
              </p>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            {current.ctaText && (
              <Link
                href={current.ctaLink || '/products'}
                className="rounded-xl bg-[#A37835] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#7A561E]"
              >
                {current.ctaText}
              </Link>
            )}
            {fallback.secondaryCta && (
              <Link
                href={fallback.secondaryCta.href}
                className="rounded-xl border border-[#E8D7B8] bg-white px-5 py-3 text-sm font-bold text-[#111827] transition hover:bg-[#FAF6ED]"
              >
                {fallback.secondaryCta.label}
              </Link>
            )}
          </div>
        </div>

        {/* Named Banner Quick-Switcher Tabs shown ONLY when multiple banners are active */}
        {isMultiSlide && (
          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[#E8D7B8]/70 pt-3.5 sm:grid-cols-4">
            {slides.map((s, idx) => (
              <button
                key={`tab-${s.id}`}
                type="button"
                onClick={() => setIndex(idx)}
                aria-label={`Hero banner ${idx + 1}: ${s.title}`}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                  idx === safeIndex
                    ? 'border-[#A37835] bg-[#A37835] text-white shadow-sm'
                    : 'border-[#E8D7B8] bg-white text-gray-700 hover:bg-[#FDF3DB]'
                }`}
              >
                <span
                  className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black ${
                    idx === safeIndex ? 'bg-white text-[#A37835]' : 'bg-[#FAF6ED] text-[#A37835]'
                  }`}
                >
                  {idx + 1}
                </span>
                <span className="truncate">{s.title}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

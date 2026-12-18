'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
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
  autoPlayMs = 6000,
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
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const isMultiSlide = slides.length > 1;

  useEffect(() => {
    if (!isMultiSlide || paused) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, autoPlayMs);
    return () => clearInterval(timer);
  }, [isMultiSlide, slides.length, paused, autoPlayMs]);

  const safeIndex = index % slides.length;
  const current = slides[safeIndex];
  const effectiveFit = current.imageFit || 'CONTAIN';
  const desktopImgCls =
    effectiveFit === 'COVER'
      ? `max-h-[540px] object-cover ${POSITION_CLS[current.imagePosition || 'center'] || 'object-center'}`
      : 'max-h-[580px] object-contain bg-white';

  const handlePrev = () => setIndex((i) => (i - 1 + slides.length) % slides.length);
  const handleNext = () => setIndex((i) => (i + 1) % slides.length);

  return (
    <section
      className="relative w-full overflow-hidden border-b border-[#E8D7B8] bg-[#FAF6ED]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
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
      {/* Unobstructed Full-Image Stage (defaults to contain so zero edges/faces/products crop) */}
      <div className="relative w-full bg-white">
        {current.mobileImageUrl ? (
          <>
            <img
              key={`${current.id}-desktop`}
              src={current.imageUrl}
              alt={current.title}
              className={`hidden w-full transition-opacity duration-500 md:block ${desktopImgCls}`}
            />
            <img
              key={`${current.id}-mobile`}
              src={current.mobileImageUrl}
              alt={current.title}
              className="block max-h-[420px] w-full object-contain transition-opacity duration-500 md:hidden"
            />
          </>
        ) : (
          <img
            key={current.id}
            src={current.imageUrl}
            alt={current.title}
            className={`block h-auto w-full transition-opacity duration-500 ${desktopImgCls}`}
          />
        )}

        {/* Carousel Prev/Next Controls shown ONLY when multiple banners are active */}
        {isMultiSlide && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous Hero Banner"
              className="absolute left-3 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/90 p-2 text-gray-900 shadow-lg backdrop-blur transition hover:bg-white sm:left-4 sm:p-2.5"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={handleNext}
              aria-label="Next Hero Banner"
              className="absolute right-3 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/90 p-2 text-gray-900 shadow-lg backdrop-blur transition hover:bg-white sm:right-4 sm:p-2.5"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      {/* Structured Readable Hero Text & CTA Strip Below Artwork (never clips/overlaps banner imagery) */}
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-7">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="max-w-3xl space-y-1.5">
            {current.subtitle && (
              <span className="inline-flex items-center rounded-full border border-[#E8D7B8] bg-white px-3.5 py-1 text-[11px] font-bold uppercase tracking-widest text-[#A37835]">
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

          <div className="flex flex-wrap items-center gap-3 shrink-0">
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

        {/* Slide Indicators shown ONLY when multiple banners are active */}
        {isMultiSlide && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 border-t border-[#E8D7B8]/70 pt-4">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setIndex(idx)}
                aria-label={`Hero banner ${idx + 1}: ${s.title}`}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  idx === safeIndex
                    ? 'bg-[#A37835] text-white shadow-sm'
                    : 'border border-[#E8D7B8] bg-white text-gray-700 hover:bg-[#FDF3DB]'
                }`}
              >
                <span>0{idx + 1}</span>
                <span className="hidden max-w-[160px] truncate sm:inline">{s.title}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

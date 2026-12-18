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
  autoPlayMs = 3000,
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
  const badgeText = current.subtitle !== undefined ? current.subtitle : fallback.badge;
  const primaryLabel = current.ctaText !== undefined ? current.ctaText : fallback.primaryCta?.label;
  const primaryHref = current.ctaLink || fallback.primaryCta?.href || '/products';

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
        if (Math.abs(delta) > 40) {
          if (delta > 0) handleNext();
          else handlePrev();
        }
        touchStartX.current = null;
      }}
    >
      {/* Fast-sliding Hero Carousel Stage matching hihello-iota.vercel.app full-banner composition */}
      <div className="relative w-full overflow-hidden bg-white">
        <div
          className="flex w-full transition-transform duration-300 ease-out will-change-transform"
          style={{ transform: `translateX(-${safeIndex * 100}%)` }}
        >
          {slides.map((slide) => {
            const fit = slide.imageFit || 'CONTAIN';
            const posCls = POSITION_CLS[slide.imagePosition || 'center'] || 'object-center';
            const desktopImgCls =
              fit === 'COVER'
                ? `h-[230px] sm:h-[400px] lg:h-[520px] w-full object-cover ${posCls}`
                : 'mx-auto h-auto max-h-[540px] w-full object-contain bg-white';

            return (
              <div key={slide.id} className="w-full shrink-0 bg-white">
                {slide.mobileImageUrl ? (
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
                )}
              </div>
            );
          })}
        </div>

        {/* Desktop & Tablet Overlay matching hihello-iota.vercel.app (badge pill + 2 centered CTAs + dots) */}
        <div className="pointer-events-none hidden bg-gradient-to-t from-black/65 via-black/25 to-transparent pb-4 pt-12 sm:absolute sm:inset-x-0 sm:bottom-0 sm:z-10 sm:block">
          <div className="pointer-events-auto mx-auto flex max-w-4xl flex-col items-center gap-3 px-4 text-center">
            {badgeText && (
              <span className="inline-flex items-center rounded-full border border-white/25 bg-black/55 px-4 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[#F7E3B5] shadow-sm backdrop-blur-sm">
                {badgeText}
              </span>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3">
              {primaryLabel && (
                <Link
                  href={primaryHref}
                  className="rounded-xl bg-[#A37835] px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-[#8A6326]"
                >
                  {primaryLabel}
                </Link>
              )}
              {fallback.secondaryCta?.label && (
                <Link
                  href={fallback.secondaryCta.href || '/products'}
                  className="rounded-xl border border-white/40 bg-black/45 px-5 py-2.5 text-sm font-bold text-white shadow-md backdrop-blur-sm transition hover:bg-black/65"
                >
                  {fallback.secondaryCta.label}
                </Link>
              )}
            </div>

            {isMultiSlide && (
              <div className="flex items-center justify-center gap-1.5 pt-1">
                {slides.map((s, idx) => (
                  <button
                    key={`dot-${s.id}`}
                    type="button"
                    onClick={() => setIndex(idx)}
                    aria-label={`Hero banner ${idx + 1}: ${s.title}`}
                    className={`h-2 rounded-full transition-all duration-200 ${
                      idx === safeIndex
                        ? 'w-7 bg-[#E5BD6B] shadow-sm'
                        : 'w-2 bg-white/60 hover:bg-white'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Floating Carousel Left/Right Arrows */}
        {isMultiSlide && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous Hero Banner"
              className="absolute left-2.5 top-1/2 z-20 -translate-y-1/2 rounded-full border border-white/30 bg-black/45 p-2 text-white shadow-lg backdrop-blur-sm transition hover:scale-105 hover:bg-black/70 sm:left-4 sm:p-2.5"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={handleNext}
              aria-label="Next Hero Banner"
              className="absolute right-2.5 top-1/2 z-20 -translate-y-1/2 rounded-full border border-white/30 bg-black/45 p-2 text-white shadow-lg backdrop-blur-sm transition hover:scale-105 hover:bg-black/70 sm:right-4 sm:p-2.5"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      {/* Mobile Clean Compact Action Bar (keeps mobile banner 100% unobstructed) */}
      <div className="flex flex-col items-center gap-2.5 bg-[#FAF6ED] px-4 py-3.5 text-center sm:hidden">
        {badgeText && (
          <span className="inline-flex items-center rounded-full border border-[#E8D7B8] bg-white px-3 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#8F6526]">
            {badgeText}
          </span>
        )}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {primaryLabel && (
            <Link
              href={primaryHref}
              className="rounded-xl bg-[#A37835] px-4 py-2 text-xs font-bold text-white shadow-sm"
            >
              {primaryLabel}
            </Link>
          )}
          {fallback.secondaryCta?.label && (
            <Link
              href={fallback.secondaryCta.href || '/products'}
              className="rounded-xl border border-[#E8D7B8] bg-white px-4 py-2 text-xs font-bold text-[#111827]"
            >
              {fallback.secondaryCta.label}
            </Link>
          )}
        </div>
        {isMultiSlide && (
          <div className="flex items-center justify-center gap-1.5 pt-0.5">
            {slides.map((s, idx) => (
              <button
                key={`mob-dot-${s.id}`}
                type="button"
                onClick={() => setIndex(idx)}
                aria-label={`Mobile banner ${idx + 1}`}
                className={`h-2 rounded-full transition-all duration-200 ${
                  idx === safeIndex ? 'w-6 bg-[#A37835]' : 'w-2 bg-[#D6C29B]'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

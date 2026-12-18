'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ImageFocalPosition } from '@holstein/constants';
import type { BannerDTO } from '@holstein/shared-types';

const DEFAULT_HERO_SLIDES: Array<{
  _id: string;
  title: string;
  subtitle?: string;
  description?: string;
  imageUrl: string;
  imageFit?: 'COVER' | 'CONTAIN';
  imagePosition?: ImageFocalPosition;
  ctaText?: string;
  ctaLink?: string;
}> = [
  {
    _id: 'default-hero-1',
    title: 'Feed The Future — Precision Dairy Nutrition',
    subtitle: 'MMC GROUP SISTER CONCERN • EST. 2001',
    description:
      'Scientifically balanced cattle & buffalo feeds engineered for peak milk yield, herd fertility, and metabolic health.',
    imageUrl: 'https://hihello-iota.vercel.app/hb1.png',
    imageFit: 'COVER',
    imagePosition: 'center',
    ctaText: 'Explore Holstein India',
    ctaLink: '/about',
  },
  {
    _id: 'default-hero-2',
    title: 'Xtra Milk 8000 — Built for High-Yield Dairy Herds',
    subtitle: 'HIGH LACTATION PERFORMANCE FORMULA',
    description:
      'Enriched with bypass protein, live yeast probiotics, and chelated trace minerals. Order online with GST invoicing.',
    imageUrl:
      'https://images.unsplash.com/photo-1500595046743-cd271d694d30?auto=format&fit=crop&w=1920&q=80',
    imageFit: 'COVER',
    imagePosition: 'center',
    ctaText: 'Shop Xtra Milk Range',
    ctaLink: '/products',
  },
  {
    _id: 'default-hero-3',
    title: 'Stage-Specific Cattle Ration & Calf Growth Care',
    subtitle: 'NUTRITIOUS FEED • HEALTHY CATTLE',
    description:
      'Dedicated nutritional programs covering calves, transition dry cows, high-yielding HF cows, and Murrah buffaloes.',
    imageUrl: 'https://hihello-iota.vercel.app/ab3.png',
    imageFit: 'COVER',
    imagePosition: 'center',
    ctaText: 'View Feed Programs',
    ctaLink: '/nutritious-feed',
  },
  {
    _id: 'default-hero-4',
    title: 'Partner With Holstein Across North India',
    subtitle: 'DEALERSHIP & INSTITUTIONAL SUPPLY',
    description:
      'Join 200+ progressive dairy farms and authorized dealers receiving reliable mill-fresh cattle feed logistics.',
    imageUrl: 'https://hihello-iota.vercel.app/ab1.png',
    imageFit: 'COVER',
    imagePosition: 'center',
    ctaText: 'Apply for Dealership',
    ctaLink: '/dealer-enquiry',
  },
];

const POSITION_CLS: Record<ImageFocalPosition, string> = {
  center: 'object-center',
  top: 'object-top',
  bottom: 'object-bottom',
  left: 'object-left',
  right: 'object-right',
};

export function HeroBannerSlider({
  banners,
  fallback,
}: {
  banners: BannerDTO[];
  fallback: {
    imageUrl: string;
    badge?: string;
    title: string;
    subtitle?: string;
    primaryCta?: { label: string; href: string };
    secondaryCta?: { label: string; href: string };
  };
}) {
  const dbHeroBanners = banners
    .filter((b) => b.isActive !== false && b.placement === 'HERO')
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .slice(0, 4);

  const slides =
    dbHeroBanners.length > 0
      ? dbHeroBanners.map((b) => ({
          _id: b._id,
          title: b.title,
          subtitle: b.subtitle,
          description: b.description,
          imageUrl: b.imageUrl || fallback.imageUrl,
          imageFit: b.imageFit || 'COVER',
          imagePosition: (b.imagePosition || 'center') as ImageFocalPosition,
          ctaText: b.ctaText || fallback.primaryCta?.label || 'Explore More',
          ctaLink: b.ctaLink || fallback.primaryCta?.href || '/products',
        }))
      : DEFAULT_HERO_SLIDES;

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (slides.length <= 1 || paused) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [slides.length, paused]);

  const safeIndex = index % slides.length;
  const current = slides[safeIndex];
  const imgCls =
    current.imageFit === 'CONTAIN'
      ? 'object-contain bg-[#FAF6ED]'
      : `object-cover ${POSITION_CLS[current.imagePosition || 'center'] || 'object-center'}`;

  return (
    <section
      className="relative w-full overflow-hidden border-b border-[#E8D7B8] bg-[#FAF6ED]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Responsive Banner Stage (prevents clipping & preserves aspect ratio) */}
      <div className="relative h-[220px] w-full overflow-hidden bg-white sm:h-[340px] md:h-[430px] lg:h-[500px]">
        <img
          key={current._id}
          src={current.imageUrl}
          alt={current.title}
          className={`h-full w-full transition-opacity duration-500 ${imgCls}`}
        />

        {/* Desktop & Tablet Soft Scrim for Overlay Caption */}
        <div className="pointer-events-none hidden bg-gradient-to-t from-black/80 via-black/30 to-transparent md:absolute md:inset-0 md:block" />

        {/* Desktop/Tablet Overlay Content & CTA (kept compact at bottom so artwork stays clear) */}
        <div className="hidden md:absolute md:inset-x-0 md:bottom-0 md:block">
          <div className="mx-auto flex max-w-7xl items-end justify-between gap-6 px-6 pb-8 pt-12">
            <div className="max-w-2xl space-y-2 text-white drop-shadow">
              {current.subtitle && (
                <span className="inline-flex items-center rounded-full bg-[#E2B86B] px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-widest text-[#2D210E]">
                  {current.subtitle}
                </span>
              )}
              <h1 className="text-2xl font-extrabold tracking-tight lg:text-4xl">
                {current.title}
              </h1>
              {current.description && (
                <p className="line-clamp-2 text-sm text-white/90">{current.description}</p>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-3 pb-1">
              {current.ctaText && (
                <Link
                  href={current.ctaLink || '/products'}
                  className="rounded-xl bg-[#A37835] px-5 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-[#7A561E]"
                >
                  {current.ctaText}
                </Link>
              )}
              {fallback.secondaryCta && (
                <Link
                  href={fallback.secondaryCta.href}
                  className="rounded-xl bg-white/95 px-5 py-3 text-sm font-bold text-[#111827] shadow-lg transition hover:bg-white"
                >
                  {fallback.secondaryCta.label}
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Navigation Arrows */}
        {slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => setIndex((i) => (i - 1 + slides.length) % slides.length)}
              aria-label="Previous Hero Banner"
              className="absolute left-3 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/85 p-2 text-gray-900 shadow-lg backdrop-blur transition hover:bg-white sm:left-4 sm:p-2.5"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setIndex((i) => (i + 1) % slides.length)}
              aria-label="Next Hero Banner"
              className="absolute right-3 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/85 p-2 text-gray-900 shadow-lg backdrop-blur transition hover:bg-white sm:right-4 sm:p-2.5"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      {/* Mobile Clean Content Block (never overlaps small mobile images) */}
      <div className="mx-auto max-w-7xl px-4 py-5 md:hidden">
        {current.subtitle && (
          <span className="inline-flex items-center rounded-full border border-[#E8D7B8] bg-white px-3 py-0.5 text-[10px] font-bold uppercase tracking-widest text-[#A37835]">
            {current.subtitle}
          </span>
        )}
        <h1 className="mt-2 text-xl font-extrabold tracking-tight text-[#111827]">
          {current.title}
        </h1>
        {current.description && (
          <p className="mt-1.5 text-xs leading-relaxed text-gray-600">{current.description}</p>
        )}
        <div className="mt-4 flex flex-wrap gap-2.5">
          {current.ctaText && (
            <Link
              href={current.ctaLink || '/products'}
              className="rounded-xl bg-[#A37835] px-4 py-2.5 text-xs font-bold text-white"
            >
              {current.ctaText}
            </Link>
          )}
          {fallback.secondaryCta && (
            <Link
              href={fallback.secondaryCta.href}
              className="rounded-xl border border-[#E8D7B8] bg-white px-4 py-2.5 text-xs font-bold text-[#111827]"
            >
              {fallback.secondaryCta.label}
            </Link>
          )}
        </div>
      </div>

      {/* Slide Indicator Bar */}
      {slides.length > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-2 border-t border-[#E8D7B8]/80 bg-[#FAF6ED] px-4 py-2.5">
          {slides.map((s, idx) => (
            <button
              key={s._id}
              type="button"
              onClick={() => setIndex(idx)}
              aria-label={`Banner ${idx + 1}: ${s.title}`}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                idx === safeIndex
                  ? 'bg-[#A37835] text-white shadow-sm'
                  : 'bg-white text-gray-600 hover:bg-[#FDF3DB]'
              }`}
            >
              <span>0{idx + 1}</span>
              <span className="hidden max-w-[140px] truncate sm:inline">{s.title}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

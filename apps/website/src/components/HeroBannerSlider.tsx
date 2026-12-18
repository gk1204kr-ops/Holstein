'use client';

import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { BannerDTO } from '@holstein/shared-types';
import { PageHeroBanner } from './PageHeroBanner';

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
  const heroBanners = banners.filter((b) => b.isActive !== false && b.placement === 'HERO');
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (heroBanners.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % heroBanners.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [heroBanners.length]);

  if (heroBanners.length <= 1) {
    const active = heroBanners[0];
    return (
      <PageHeroBanner
        imageUrl={fallback.imageUrl || active?.imageUrl || 'https://hihello-iota.vercel.app/hb1.png'}
        badge={fallback.badge}
        title={fallback.title || active?.title}
        subtitle={fallback.subtitle || active?.subtitle}
        primaryCta={fallback.primaryCta}
        secondaryCta={fallback.secondaryCta}
      />
    );
  }

  const current = heroBanners[index % heroBanners.length];

  return (
    <div className="relative">
      <PageHeroBanner
        imageUrl={current.imageUrl || fallback.imageUrl}
        badge={fallback.badge}
        title={current.title || fallback.title}
        subtitle={current.subtitle || fallback.subtitle}
        primaryCta={
          current.ctaText && current.ctaLink
            ? { label: current.ctaText, href: current.ctaLink }
            : fallback.primaryCta
        }
        secondaryCta={fallback.secondaryCta}
      />

      <button
        type="button"
        onClick={() => setIndex((i) => (i - 1 + heroBanners.length) % heroBanners.length)}
        aria-label="Previous Banner"
        className="absolute left-3 top-1/2 z-20 -translate-y-1/2 rounded-full bg-black/40 p-2 text-white backdrop-blur transition hover:bg-black/65"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>

      <button
        type="button"
        onClick={() => setIndex((i) => (i + 1) % heroBanners.length)}
        aria-label="Next Banner"
        className="absolute right-3 top-1/2 z-20 -translate-y-1/2 rounded-full bg-black/40 p-2 text-white backdrop-blur transition hover:bg-black/65"
      >
        <ChevronRight className="h-5 w-5" />
      </button>

      <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/40 px-3 py-1.5 backdrop-blur">
        {heroBanners.map((b, idx) => (
          <button
            key={b._id}
            type="button"
            aria-label={`Hero slide ${idx + 1}`}
            onClick={() => setIndex(idx)}
            className={`h-2 rounded-full transition-all ${
              idx === index ? 'w-6 bg-[#E2B86B]' : 'w-2 bg-white/60 hover:bg-white'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';

export interface NutritiousFeedCardItem {
  title: string;
  subtitle?: string;
  desc?: string;
  imageUrl: string;
  href?: string;
  isEnabled?: boolean;
}

export function NutritiousFeedCarousel({
  heading = 'Nutritious Feed - Healthy Cattle',
  subtitle = 'BALANCED RATION PROGRAMS',
  ctaLabel,
  ctaHref,
  items,
}: {
  heading?: string;
  subtitle?: string;
  ctaLabel?: string;
  ctaHref?: string;
  items: NutritiousFeedCardItem[];
}) {
  const trackWrapperRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);

  const visibleItems = items.filter((item) => item.isEnabled !== false && item.imageUrl);
  if (visibleItems.length === 0) return null;

  // Duplicate items seamlessly so marquee loops continuously without empty gaps
  const loopedItems = [...visibleItems, ...visibleItems];

  const nudgeScroll = (direction: -1 | 1) => {
    setPaused(true);
    if (trackWrapperRef.current) {
      const step = Math.max(220, Math.round(trackWrapperRef.current.clientWidth * 0.55));
      trackWrapperRef.current.scrollBy({ left: direction * step, behavior: 'smooth' });
    }
  };

  return (
    <section className="w-full overflow-hidden border-y border-[#E8D7B8] bg-[#FAF6ED] py-12 sm:py-14">
      <div className="mx-auto mb-8 max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="w-full text-center sm:text-left">
            {subtitle && (
              <div className="inline-flex items-center gap-2">
                <span className="hidden h-0.5 w-6 bg-[#C99C4D] sm:inline-block" />
                <span className="text-sm font-bold uppercase tracking-[0.14em] text-[#A37835] sm:text-base">
                  {subtitle}
                </span>
              </div>
            )}
            <div className="mt-1.5 flex items-center justify-center gap-4 sm:justify-start">
              <span className="hidden h-px w-10 bg-[#C99C4D] md:inline-block" />
              <h2 className="text-2xl font-extrabold tracking-tight text-[#111827] sm:text-3xl lg:text-4xl">
                {heading}
              </h2>
              <span className="hidden h-px w-10 bg-[#C99C4D] md:inline-block" />
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => nudgeScroll(-1)}
              aria-label="Previous circular feed item"
              className="rounded-full border border-[#E8D7B8] bg-white p-2 text-[#111827] shadow-sm transition hover:border-[#A37835] hover:bg-[#FDF3DB]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? 'Resume marquee movement' : 'Pause marquee movement'}
              className="rounded-full border border-[#E8D7B8] bg-white p-2 text-[#7A561E] shadow-sm transition hover:border-[#A37835] hover:bg-[#FDF3DB]"
            >
              {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => nudgeScroll(1)}
              aria-label="Next circular feed item"
              className="rounded-full border border-[#E8D7B8] bg-white p-2 text-[#111827] shadow-sm transition hover:border-[#A37835] hover:bg-[#FDF3DB]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <Link
              href={ctaHref || '/nutritious-feed'}
              className="ml-1 hidden items-center gap-1.5 rounded-xl bg-[#1E5B32] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#174826] sm:inline-flex"
            >
              {ctaLabel || 'Explore Feed Programs'} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Moving Circular Marquee Track */}
      <div
        ref={trackWrapperRef}
        className="w-full overflow-x-auto scrollbar-none"
        style={{ scrollbarWidth: 'none' }}
      >
        <div
          className={`flex w-max items-center gap-6 px-4 sm:gap-8 lg:gap-10 ${
            paused ? '' : 'animate-marquee'
          }`}
        >
          {loopedItems.map((card, idx) => (
            <Link
              key={`${card.title}-${idx}`}
              href={card.href || '/nutritious-feed'}
              title={card.title}
              className="group flex shrink-0 flex-col items-center gap-3 text-center focus:outline-none"
            >
              <div className="relative h-36 w-36 overflow-hidden rounded-full border-4 border-white bg-white shadow-lg ring-2 ring-[#E8D7B8] transition-all duration-300 group-hover:scale-105 group-hover:ring-[#A37835] sm:h-44 sm:w-44 lg:h-52 lg:w-52">
                <img
                  src={card.imageUrl}
                  alt={card.title || 'Holstein Nutritious Feed'}
                  className="h-full w-full rounded-full object-cover transition duration-500 group-hover:scale-105"
                />
                <span className="pointer-events-none absolute inset-x-3 bottom-3 rounded-full bg-black/65 px-2.5 py-1 text-[10px] font-bold text-white opacity-0 backdrop-blur transition-opacity duration-200 group-hover:opacity-100 sm:text-[11px]">
                  Explore →
                </span>
              </div>
              <span className="max-w-[160px] truncate rounded-full border border-[#E8D7B8] bg-white/90 px-3 py-1 text-xs font-bold text-[#111827] shadow-xs transition group-hover:border-[#A37835] group-hover:text-[#1E5B32] sm:max-w-[200px] sm:text-sm">
                {card.title}
              </span>
            </Link>
          ))}
        </div>
      </div>

      <div className="mt-6 text-center sm:hidden">
        <Link
          href={ctaHref || '/nutritious-feed'}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5B32] px-5 py-2.5 text-xs font-bold text-white"
        >
          {ctaLabel || 'Explore Feed Programs'} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}

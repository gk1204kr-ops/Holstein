'use client';

import React, { useRef } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';

export interface NutritiousFeedCardItem {
  title: string;
  subtitle?: string;
  desc?: string;
  imageUrl: string;
  href?: string;
  isEnabled?: boolean;
}

export function NutritiousFeedCarousel({
  heading,
  subtitle,
  ctaLabel,
  ctaHref,
  items,
}: {
  heading: string;
  subtitle?: string;
  ctaLabel?: string;
  ctaHref?: string;
  items: NutritiousFeedCardItem[];
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const visibleItems = items.filter((item) => item.isEnabled !== false && item.imageUrl);

  if (visibleItems.length === 0) return null;

  const scrollByCard = (direction: -1 | 1) => {
    if (!scrollRef.current) return;
    const distance = Math.max(280, Math.round(scrollRef.current.clientWidth * 0.72));
    scrollRef.current.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  return (
    <section className="border-y border-[#E8D7B8] bg-[#FAF6ED] py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            {subtitle && (
              <span className="text-xs font-bold uppercase tracking-widest text-[#A37835]">
                {subtitle}
              </span>
            )}
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#111827] sm:text-3xl lg:text-4xl">
              {heading}
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => scrollByCard(-1)}
              aria-label="Previous feed cards"
              className="rounded-full border border-[#E8D7B8] bg-white p-2.5 text-[#111827] shadow-sm transition hover:border-[#A37835] hover:bg-[#FDF3DB]"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCard(1)}
              aria-label="Next feed cards"
              className="rounded-full border border-[#E8D7B8] bg-white p-2.5 text-[#111827] shadow-sm transition hover:border-[#A37835] hover:bg-[#FDF3DB]"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <Link
              href={ctaHref || '/nutritious-feed'}
              className="hidden items-center gap-1.5 rounded-xl bg-[#1E5B32] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#174826] sm:inline-flex"
            >
              {ctaLabel || 'Explore Feed Programs'}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div
          ref={scrollRef}
          className="flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4 scrollbar-none"
          style={{ scrollbarWidth: 'none' }}
        >
          {visibleItems.map((card, idx) => (
            <Link
              key={`${card.title}-${idx}`}
              href={card.href || '/nutritious-feed'}
              className="group flex w-[82vw] shrink-0 snap-start flex-col overflow-hidden rounded-3xl border border-[#E8D7B8] bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#A37835] hover:shadow-xl sm:w-[46vw] md:w-[31vw] lg:w-[295px]"
            >
              <div className="relative h-56 w-full overflow-hidden bg-[#F5EFE2] sm:h-64">
                <img
                  src={card.imageUrl}
                  alt={card.title || 'Holstein Cattle Nutrition'}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                {card.subtitle && (
                  <span className="absolute left-3.5 top-3.5 rounded-full bg-white/95 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#8D682B] shadow">
                    {card.subtitle}
                  </span>
                )}
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <h3 className="text-base font-bold text-[#111827] transition group-hover:text-[#1E5B32] sm:text-lg">
                    {card.title}
                  </h3>
                  {card.desc && (
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-gray-600 sm:text-sm">
                      {card.desc}
                    </p>
                  )}
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#A37835] group-hover:text-[#1E5B32]">
                  Learn More <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>

        <div className="mt-4 text-center sm:hidden">
          <Link
            href={ctaHref || '/nutritious-feed'}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5B32] px-5 py-2.5 text-xs font-bold text-white"
          >
            {ctaLabel || 'Explore Feed Programs'} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

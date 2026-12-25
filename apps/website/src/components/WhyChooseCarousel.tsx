'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { RichHtmlContent } from './RichHtmlContent';

export interface WhyChooseCardItem {
  title?: string;
  desc?: string;
  description?: string;
  imageUrl?: string;
  href?: string;
  isEnabled?: boolean;
}

export function WhyChooseCarousel({ cards }: { cards: WhyChooseCardItem[] }) {
  const visibleCards = cards.filter((c) => c.isEnabled !== false);
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const [hovered, setHovered] = useState(false);

  const syncScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanPrev(el.scrollLeft > 8);
    setCanNext(el.scrollLeft < maxScroll - 8);

    const children = Array.from(el.children) as HTMLElement[];
    if (children.length > 0) {
      let closestIdx = 0;
      let minDist = Infinity;
      children.forEach((child, idx) => {
        const dist = Math.abs(child.offsetLeft - el.scrollLeft);
        if (dist < minDist) {
          minDist = dist;
          closestIdx = idx;
        }
      });
      setActiveIndex(closestIdx);
    }
  }, []);

  useEffect(() => {
    syncScrollState();
    window.addEventListener('resize', syncScrollState);
    return () => window.removeEventListener('resize', syncScrollState);
  }, [syncScrollState, visibleCards.length]);

  const scrollToCard = useCallback(
    (index: number) => {
      const el = trackRef.current;
      if (!el) return;
      const children = Array.from(el.children) as HTMLElement[];
      if (children.length === 0) return;
      const clamped = ((index % children.length) + children.length) % children.length;
      const target = children[clamped];
      if (target) {
        el.scrollTo({ left: target.offsetLeft, behavior: 'smooth' });
      }
    },
    [],
  );

  const slideBy = useCallback(
    (direction: -1 | 1) => {
      const el = trackRef.current;
      if (!el) return;
      const children = Array.from(el.children) as HTMLElement[];
      if (children.length <= 1) return;
      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      if (direction === 1 && el.scrollLeft >= maxScroll - 8) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
        return;
      }
      if (direction === -1 && el.scrollLeft <= 8) {
        el.scrollTo({ left: maxScroll, behavior: 'smooth' });
        return;
      }
      const step = (children[0]?.offsetWidth || 340) + 24;
      el.scrollBy({ left: direction * step, behavior: 'smooth' });
    },
    [],
  );

  useEffect(() => {
    if (visibleCards.length <= 3 || hovered) return;
    const timer = setInterval(() => {
      slideBy(1);
    }, 4500);
    return () => clearInterval(timer);
  }, [visibleCards.length, hovered, slideBy]);

  if (visibleCards.length === 0) return null;

  const isMultiRowOverflow = visibleCards.length > 3;

  return (
    <div
      className="relative"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Left Carousel Button */}
      {(canPrev || isMultiRowOverflow) && (
        <button
          type="button"
          onClick={() => slideBy(-1)}
          aria-label="Previous pillar card"
          className={`absolute -left-2 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#E8D7B8] bg-white/95 text-[#1E5B32] shadow-md backdrop-blur transition hover:scale-105 hover:bg-[#FAF6ED] sm:-left-4 ${
            canPrev || isMultiRowOverflow ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      )}

      {/* Single-Line Horizontal Slider Track */}
      <div
        ref={trackRef}
        onScroll={syncScrollState}
        className="flex flex-nowrap gap-6 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {visibleCards.map((pillar, idx) => (
          <Link
            key={`${pillar.title}-${idx}`}
            href={pillar.href || '/nutritious-feed'}
            className="group flex w-[86%] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-[#E8D7B8] bg-[#FAF6ED] transition duration-300 hover:-translate-y-1 hover:shadow-lg sm:w-[70%] md:w-[calc((100%-1.5rem)/2)] lg:w-[calc((100%-3rem)/3)]"
          >
            {pillar.imageUrl && (
              <div className="overflow-hidden">
                <img
                  src={pillar.imageUrl}
                  alt={pillar.title || 'Holstein Pillar'}
                  className="h-48 w-full object-cover transition duration-500 group-hover:scale-105"
                />
              </div>
            )}
            <div className="flex flex-1 flex-col p-6">
              <h3 className="text-xl font-bold text-[#111827] group-hover:text-[#1E5B32]">
                {pillar.title}
              </h3>
              <RichHtmlContent
                content={pillar.desc || pillar.description}
                className="mt-2 text-sm leading-relaxed text-gray-600"
              />
            </div>
          </Link>
        ))}
      </div>

      {/* Right Carousel Button */}
      {(canNext || isMultiRowOverflow) && (
        <button
          type="button"
          onClick={() => slideBy(1)}
          aria-label="Next pillar card"
          className={`absolute -right-2 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#E8D7B8] bg-white/95 text-[#1E5B32] shadow-md backdrop-blur transition hover:scale-105 hover:bg-[#FAF6ED] sm:-right-4 ${
            canNext || isMultiRowOverflow ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      )}

      {/* Dot indicators (visible whenever cards overflow current viewport) */}
      {(canPrev || canNext || isMultiRowOverflow) && (
        <div className="mt-5 flex items-center justify-center gap-2">
          {visibleCards.map((c, idx) => (
            <button
              key={`dot-${c.title}-${idx}`}
              type="button"
              onClick={() => scrollToCard(idx)}
              aria-label={`View ${c.title}`}
              className={`h-2 rounded-full transition-all ${
                activeIndex === idx ? 'w-7 bg-[#1E5B32]' : 'w-2 bg-[#D7C49E] hover:bg-[#A37835]'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

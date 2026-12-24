'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Award, ChevronRight, Dna, FileSpreadsheet, HeartHandshake, TrendingUp } from 'lucide-react';
import type { ImageDisplayMode, ImageFocalPosition } from '@holstein/constants';
import { RichHtmlContent } from './RichHtmlContent';

export interface DifferenceTabItem {
  key?: string;
  title: string;
  description?: string;
  desc?: string;
  isEnabled?: boolean;
}

const DEFAULT_TABS: DifferenceTabItem[] = [
  {
    key: 'characteristics',
    title: 'Breed Characteristics',
    description:
      'Distinctive black-and-white markings, robust skeletal frame, and superior milk synthesis capacity.',
  },
  {
    key: 'pedigree',
    title: 'Pedigree Records',
    description:
      'Documented lineage tracing generations of high-producing dams and proven genetic transmitting bulls.',
  },
  {
    key: 'genetics',
    title: 'Proven Genetics',
    description:
      'Genomic indexes tailored for high solids-not-fat (SNF), butterfat retention, and heat tolerance.',
  },
  {
    key: 'breeding',
    title: 'Breeding Strategy',
    description:
      'Precision artificial insemination and sexed semen protocols minimizing calving intervals.',
  },
  {
    key: 'performance',
    title: 'Animal Performance',
    description:
      'Proven ability to achieve 8,000 to 12,000+ litres per 305-day lactation cycle with optimal feeding.',
  },
];

const TAB_ICONS = [Award, FileSpreadsheet, Dna, HeartHandshake, TrendingUp];

const POSITION_CLS: Record<ImageFocalPosition, string> = {
  center: 'object-center',
  top: 'object-top',
  bottom: 'object-bottom',
  left: 'object-left',
  right: 'object-right',
};

export function HolsteinDifferenceTabs({
  title = 'The Holstein Difference',
  subtitle = 'Superior genetics. Better productivity. A healthier tomorrow.',
  imageUrl = 'https://hihello-iota.vercel.app/d.png',
  imageFit = 'CONTAIN',
  imagePosition = 'center',
  items,
}: {
  title?: string;
  subtitle?: string;
  imageUrl?: string;
  imageFit?: ImageDisplayMode;
  imagePosition?: ImageFocalPosition;
  items?: DifferenceTabItem[];
}) {
  const rawTabs = items && items.length > 0 ? items : DEFAULT_TABS;
  const tabs = rawTabs.filter((t) => t.isEnabled !== false);
  const [activeIdx, setActiveIdx] = useState(0);

  if (tabs.length === 0) return null;

  const safeActiveIdx = activeIdx >= tabs.length ? 0 : activeIdx;
  const current = tabs[safeActiveIdx] || tabs[0];

  const imgFitCls =
    imageFit === 'COVER'
      ? `object-cover ${POSITION_CLS[imagePosition] || 'object-center'}`
      : 'object-contain';

  return (
    <section className="border-y border-[#C99C4D] bg-[#E2B86B] py-10 sm:py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-5 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#2D210E] sm:text-3xl lg:text-4xl">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1.5 text-sm font-medium text-[#3B290F] sm:text-base">{subtitle}</p>
            )}
          </div>
          <Link
            href="/breed"
            className="inline-flex w-fit items-center rounded-xl bg-[#2D210E] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#4A3618]"
          >
            Explore Holstein Breed →
          </Link>
        </div>

        {/* Top-aligned 6/6 split so cards start directly below the header without blank vertical gap */}
        <div className="grid items-start gap-6 lg:grid-cols-12 lg:gap-8">
          {/* Left Vertical Accordion Cards Column */}
          <div className="order-2 space-y-2.5 lg:order-1 lg:col-span-6">
            {tabs.map((tab, idx) => {
              const Icon = TAB_ICONS[idx % TAB_ICONS.length];
              const isActive = idx === safeActiveIdx;
              const copy = tab.description || tab.desc || '';
              return (
                <button
                  key={`${tab.title}-${idx}`}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  aria-expanded={isActive}
                  className={`flex w-full flex-col rounded-2xl border px-4 py-3 text-left transition-all ${
                    isActive
                      ? 'border-[#7A561E] bg-[#FAF6ED] shadow-md'
                      : 'border-[#C99C4D]/80 bg-white/65 hover:bg-white/90'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-3">
                    <span className="flex items-center gap-3">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                          isActive ? 'bg-[#A37835] text-white' : 'bg-[#FAF6ED] text-[#8C6324]'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="text-sm font-bold text-[#2D210E] sm:text-[15px]">
                        {tab.title}
                      </span>
                    </span>
                    <ChevronRight
                      className={`h-4 w-4 shrink-0 text-[#7A561E] transition-transform ${
                        isActive ? 'rotate-90' : ''
                      }`}
                    />
                  </div>

                  {isActive && copy && (
                    <div className="mt-2 border-t border-[#E8D7B8] pt-2 pl-11">
                      <RichHtmlContent
                        content={copy}
                        className="text-xs leading-relaxed text-[#3B290F] sm:text-sm"
                      />
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right Natural-Aspect Banner Card (eliminates white letterbox gaps) */}
          <div className="order-1 overflow-hidden rounded-3xl border border-[#C99C4D] bg-[#FAF6ED] shadow-lg lg:order-2 lg:col-span-6">
            <div className="w-full overflow-hidden bg-white">
              <img
                src={imageUrl}
                alt={current?.title || title}
                className={`block h-auto w-full ${imgFitCls}`}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E8D7B8] bg-[#FAF6ED] px-5 py-3">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#8D682B]">
                  HOLSTEIN STANDARD • {safeActiveIdx + 1} OF {tabs.length}
                </span>
                <div className="truncate text-sm font-bold text-[#2D210E]">{current?.title}</div>
              </div>
              <Link
                href="/nutritious-feed"
                className="shrink-0 rounded-lg bg-[#2D210E] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#4A3618]"
              >
                Ration Guide →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

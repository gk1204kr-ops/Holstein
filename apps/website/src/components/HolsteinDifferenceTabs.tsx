'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  Dna,
  FileSpreadsheet,
  HeartHandshake,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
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
  const CurrentIcon = TAB_ICONS[safeActiveIdx % TAB_ICONS.length];

  const imgFitCls =
    imageFit === 'COVER'
      ? `object-cover ${POSITION_CLS[imagePosition] || 'object-center'}`
      : 'object-contain';

  const hasFillerTile = tabs.length % 3 === 2;

  return (
    <section className="relative overflow-hidden border-y border-[#C99C4D] bg-[#E2B86B] py-10 text-[#2D210E] sm:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-10">
          {/* Left Compact Grid Cards + Active Detail Card */}
          <div className="order-2 space-y-4 lg:order-1 lg:col-span-7">
            <div>
              <h2 className="text-2xl font-extrabold leading-tight tracking-tight text-[#2D210E] sm:text-3xl lg:text-4xl">
                {title}
              </h2>
              {subtitle && (
                <p className="mt-1.5 text-sm font-medium leading-snug text-[#3B290F] sm:text-base">
                  {subtitle}
                </p>
              )}
            </div>

            {/* Compact Balanced Tile Grid (every card looks full & crisp without stretching/gaps) */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
              {tabs.map((tab, idx) => {
                const Icon = TAB_ICONS[idx % TAB_ICONS.length];
                const isActive = idx === safeActiveIdx;
                return (
                  <button
                    key={`${tab.title}-${idx}`}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    aria-pressed={isActive}
                    className={`flex flex-col justify-between rounded-xl border p-3 text-left transition-all sm:p-3.5 ${
                      isActive
                        ? 'border-[#7A561E] bg-[#FAF6ED] text-[#2D210E] shadow-md ring-1 ring-[#7A561E]/30'
                        : 'border-white/70 bg-white/80 text-[#3B290F] hover:bg-white hover:shadow-xs'
                    }`}
                  >
                    <Icon
                      className={`mb-2 h-4 w-4 sm:h-5 sm:w-5 ${
                        isActive ? 'text-[#7A561E]' : 'text-[#8C6324]'
                      }`}
                    />
                    <span className="block text-xs font-bold leading-snug md:text-sm">
                      {tab.title}
                    </span>
                  </button>
                );
              })}

              {hasFillerTile && (
                <Link
                  href="/breed"
                  className="flex flex-col justify-between rounded-xl border border-[#2D210E] bg-[#2D210E] p-3 text-left text-white transition hover:bg-[#4A3618] sm:p-3.5"
                >
                  <Sparkles className="mb-2 h-4 w-4 text-[#E2B86B] sm:h-5 sm:w-5" />
                  <span className="inline-flex items-center gap-1 text-xs font-bold leading-snug md:text-sm">
                    Explore Breed <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              )}
            </div>

            {/* Active Card Description Box (stays fixed height, prevents accordion vertical jumping) */}
            <div className="rounded-2xl border border-[#C99C4D] bg-[#FAF6ED] p-4 shadow-sm sm:p-5">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#A37835] text-white">
                  <CurrentIcon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-[#8D682B]">
                    HOLSTEIN STANDARD • {safeActiveIdx + 1} OF {tabs.length}
                  </div>
                  <h3 className="text-base font-bold text-[#2D210E]">{current?.title}</h3>
                  {(current?.description || current?.desc) && (
                    <RichHtmlContent
                      content={current.description || current.desc || ''}
                      className="mt-1.5 text-xs leading-relaxed text-[#3B290F] sm:text-sm"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right Graphic Banner Panel */}
          <div className="order-1 overflow-hidden rounded-3xl border border-[#C99C4D] bg-[#FAF6ED] shadow-lg lg:order-2 lg:col-span-5">
            <div className="flex aspect-[3/2] w-full items-center justify-center overflow-hidden bg-white lg:aspect-square">
              <img
                src={imageUrl}
                alt={current?.title || title}
                className={`h-full w-full ${imgFitCls}`}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E8D7B8] bg-[#FAF6ED] px-4 py-3">
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-[#2D210E]">
                  Precision Genetics &amp; Nutrition
                </div>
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

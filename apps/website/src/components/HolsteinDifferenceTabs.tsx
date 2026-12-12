'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Award, Dna, FileSpreadsheet, HeartHandshake, TrendingUp } from 'lucide-react';

export interface DifferenceTabItem {
  key?: string;
  title: string;
  description: string;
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

export function HolsteinDifferenceTabs({
  title = 'The Holstein Difference',
  subtitle = 'Superior genetics. Better productivity. A healthier tomorrow.',
  imageUrl = 'https://hihello-iota.vercel.app/d.png',
  items,
}: {
  title?: string;
  subtitle?: string;
  imageUrl?: string;
  items?: DifferenceTabItem[];
}) {
  const tabs = items && items.length > 0 ? items : DEFAULT_TABS;
  const [activeIdx, setActiveIdx] = useState(0);
  const current = tabs[activeIdx] || tabs[0];

  return (
    <section className="border-y border-[#C99C4D] bg-[#E2B86B] py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight text-[#2D210E] lg:text-4xl">
              {title}
            </h2>
            <p className="mt-2 text-base font-medium text-[#3B290F]">{subtitle}</p>
          </div>
          <Link
            href="/breed"
            className="inline-flex w-fit items-center rounded-xl bg-[#2D210E] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#4A3618]"
          >
            Explore Holstein Breed →
          </Link>
        </div>

        <div className="mb-8 overflow-hidden rounded-3xl border border-[#C99C4D]/70 bg-[#FAF6ED] shadow-lg lg:hidden">
          <img
            src={imageUrl}
            alt={title}
            className="block h-auto w-full object-contain"
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-5">
            {tabs.map((tab, idx) => {
              const Icon = TAB_ICONS[idx % TAB_ICONS.length];
              const isActive = idx === activeIdx;
              return (
                <button
                  key={tab.title}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={`flex w-full items-center gap-3.5 rounded-2xl border px-4 py-3.5 text-left transition ${
                    isActive
                      ? 'border-[#7A561E] bg-[#FAF6ED] shadow-md'
                      : 'border-[#C99C4D]/60 bg-white/40 hover:bg-white/70'
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 shrink-0 ${
                      isActive ? 'text-[#7A561E]' : 'text-[#8C6324]'
                    }`}
                  />
                  <span className="text-sm font-bold text-[#2D210E]">{tab.title}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col justify-between overflow-hidden rounded-3xl border border-[#C99C4D] bg-[#FAF6ED] p-6 shadow-lg lg:col-span-7 sm:p-8">
            <div className="grid items-center gap-6 lg:grid-cols-2">
              <div className="space-y-3">
                <span className="inline-block rounded-full bg-[#E2B86B]/40 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#7A561E]">
                  Holstein Standard
                </span>
                <h3 className="text-2xl font-extrabold text-[#2D210E]">{current.title}</h3>
                <p className="text-sm leading-relaxed text-[#3B290F]">{current.description}</p>
              </div>
              <div className="hidden overflow-hidden rounded-2xl border border-[#E8D7B8] bg-white lg:block">
                <img
                  src={imageUrl}
                  alt={current.title}
                  className="block h-auto w-full object-contain"
                />
              </div>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#E8D7B8] pt-5">
              <div className="flex flex-wrap gap-2 text-xs font-semibold text-[#7A561E]">
                <span className="rounded-lg bg-white px-3 py-1.5 shadow-sm">Registered Herd Focus</span>
                <span className="rounded-lg bg-white px-3 py-1.5 shadow-sm">Science-Backed Ration</span>
                <span className="rounded-lg bg-white px-3 py-1.5 shadow-sm">Superior Milk Solids</span>
              </div>
              <Link
                href="/breed"
                className="text-xs font-bold text-[#7A561E] hover:underline"
              >
                Learn Breed Standards →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

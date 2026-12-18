import React from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { createServerApiClient } from '@/lib/api';
import { PageHeroBanner } from '@/components/PageHeroBanner';
import { RichHtmlContent } from '@/components/RichHtmlContent';
import { ProductCard } from '@/components/ProductCard';
import type { CmsSectionDTO, ProductDTO } from '@holstein/shared-types';

export const dynamic = 'force-dynamic';

interface FeedProgramItem {
  title: string;
  subtitle?: string;
  desc?: string;
  imageUrl?: string;
  href?: string;
  isEnabled?: boolean;
}

const DEFAULT_FEED_PROGRAMS: FeedProgramItem[] = [
  {
    title: 'High-Yield Lactation Ration',
    subtitle: 'Peak Milk Synthesis',
    desc: 'Balanced bypass protein, energy density, and chelated minerals supporting high-producing HF and crossbred cows.',
    imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-1.png',
    href: '/products',
  },
  {
    title: 'Chelated Mineral & Rumen Buffer',
    subtitle: 'Metabolic Stability',
    desc: 'Bioavailable trace minerals and live yeast cultures to sustain rumen pH, hoof strength, and fertility.',
    imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-2.png',
    href: '/products',
  },
  {
    title: 'Calf Starter & Heifer Growth',
    subtitle: 'Early Rumen Development',
    desc: 'Highly digestible pelleted starter for rapid weaning weights and healthy future replacement heifers.',
    imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-4.png',
    href: '/products',
  },
  {
    title: 'Transition & Dry Cow Care',
    subtitle: 'Calving Readiness',
    desc: 'Controlled DCAD and immune-boosting antioxidants to prevent milk fever, ketosis, and retained placenta.',
    imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-6.png',
    href: '/products',
  },
];

function toAnchorId(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export default async function NutritiousFeedPage() {
  let feedSection: CmsSectionDTO | undefined;
  let featuredProducts: ProductDTO[] = [];

  try {
    const api = createServerApiClient();
    const res = await api.cms.getPublicSiteData();
    feedSection = res.data.sections['NUTRITIOUS_FEED'];
    featuredProducts = res.data.featuredProducts || [];
  } catch {
    // Graceful fallback when backend is offline
  }

  const meta = (feedSection?.metadata || {}) as Record<string, unknown>;
  const heroImage =
    (typeof meta.heroBannerUrl === 'string' && meta.heroBannerUrl) ||
    feedSection?.imageUrl ||
    'https://hihello-iota.vercel.app/hb1.png';

  const rawItems = (feedSection?.items as unknown as FeedProgramItem[]) || DEFAULT_FEED_PROGRAMS;
  const visiblePrograms = rawItems.filter((item) => item.isEnabled !== false);
  const galleryImages = feedSection?.images || [];

  return (
    <div className="bg-white pb-16">
      <PageHeroBanner
        imageUrl={heroImage}
        badge={feedSection?.subtitle || 'BALANCED RATION PROGRAMS'}
        title={feedSection?.title || 'Nutritious Feed – Healthy Cattle'}
        subtitle="Stage-specific cattle nutrition programs designed for healthier herds, stronger immunity, and higher milk solids."
        primaryCta={{ label: 'Shop Cattle Feeds', href: '/products' }}
        secondaryCta={{ label: 'Consult Dairy Specialist', href: '/contact' }}
      />

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        {feedSection?.body && (
          <div className="mb-10 rounded-3xl border border-[#E8D7B8] bg-[#FAF6ED] p-6 sm:p-10">
            <RichHtmlContent
              content={feedSection.body}
              className="text-sm leading-relaxed text-gray-700 sm:text-base"
            />
          </div>
        )}

        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2.5">
              <span className="hidden h-0.5 w-6 bg-[#C99C4D] sm:inline-block" />
              <span className="text-sm font-bold uppercase tracking-[0.14em] text-[#A37835] sm:text-base">
                PRECISION NUTRITION STAGES
              </span>
            </div>
            <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#111827] sm:text-3xl">
              Specialized Cattle Feed Programs
            </h2>
          </div>
          <Link
            href="/products"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5B32] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#174826]"
          >
            Browse All Feeds <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {visiblePrograms.map((item, idx) => {
            const anchorId = toAnchorId(item.title || `program-${idx}`);
            return (
              <div
                id={anchorId}
                key={`${item.title}-${idx}`}
                className="flex flex-col overflow-hidden rounded-3xl border border-[#E8D7B8] bg-white shadow-sm transition hover:shadow-lg sm:flex-row"
              >
                {item.imageUrl && (
                  <div className="h-56 w-full shrink-0 overflow-hidden bg-[#FAF6ED] sm:h-auto sm:w-56">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    {item.subtitle && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF6ED] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#A37835]">
                        <CheckCircle2 className="h-3 w-3" /> {item.subtitle}
                      </span>
                    )}
                    <h3 className="mt-2 text-lg font-bold text-[#111827]">{item.title}</h3>
                    {item.desc && (
                      <p className="mt-2 text-sm leading-relaxed text-gray-600">{item.desc}</p>
                    )}
                  </div>

                  <div className="mt-5">
                    <Link
                      href="/products"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E5B32] hover:underline"
                    >
                      View Matching Products <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {galleryImages.length > 0 && (
          <div className="mt-14">
            <h2 className="mb-5 text-2xl font-extrabold text-[#111827]">Feed &amp; Herd Nutrition Gallery</h2>
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {galleryImages.map((img, i) => (
                <div key={`${img}-${i}`} className="overflow-hidden rounded-2xl border border-[#E8D7B8]">
                  <img src={img} alt={`Feed showcase ${i + 1}`} className="h-52 w-full object-cover" />
                </div>
              ))}
            </div>
          </div>
        )}

        {featuredProducts.length > 0 && (
          <div className="mt-14">
            <h2 className="mb-6 text-2xl font-extrabold text-[#111827]">Recommended Holstein Feeds</h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {featuredProducts.slice(0, 4).map((p) => (
                <ProductCard key={p._id} product={p} />
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

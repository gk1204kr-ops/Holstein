import React from 'react';
import Link from 'next/link';
import { createServerApiClient } from '@/lib/api';
import { PageHeroBanner } from '@/components/PageHeroBanner';
import { VideoTestimonialsCarousel } from '@/components/VideoTestimonialsCarousel';
import type { TestimonialDTO } from '@holstein/shared-types';

export const dynamic = 'force-dynamic';

export default async function AboutPage() {
  let aboutTitle = 'About Holstein India';
  let aboutBody =
    'Holstein India is a trusted livestock feed and dairy solutions provider under the Mahajan Molasses Company (MMC Group). Focused on genetic excellence, scientifically balanced ruminant nutrition, advanced technology, and farmer welfare across Punjab, Haryana, and all of North India.';
  let heroBannerUrl = 'https://hihello-iota.vercel.app/ab3.png';
  let missionImageUrl = 'https://hihello-iota.vercel.app/m.png';
  let visionImageUrl = 'https://hihello-iota.vercel.app/v.png';
  let futureImageUrl = 'https://hihello-iota.vercel.app/a.png';
  let testimonials: TestimonialDTO[] = [];

  try {
    const api = createServerApiClient();
    const res = await api.cms.getPublicSiteData();
    const sec = res.data.sections['ABOUT_HOLSTEIN'];
    if (sec?.body) aboutBody = sec.body;
    const meta = (sec?.metadata || {}) as Record<string, string>;
    if (meta.heroBannerUrl) heroBannerUrl = meta.heroBannerUrl;
    if (meta.missionImageUrl) missionImageUrl = meta.missionImageUrl;
    if (meta.visionImageUrl) visionImageUrl = meta.visionImageUrl;
    if (meta.futureImageUrl) futureImageUrl = meta.futureImageUrl;
    testimonials = res.data.testimonials || [];
  } catch {
    // Graceful fallback
  }

  return (
    <div className="bg-white pb-16">
      {/* Full-bleed Hero Banner from hihello-iota.vercel.app/ab3.png */}
      <PageHeroBanner
        imageUrl={heroBannerUrl}
        badge="MMC GROUP SISTER CONCERN • EST. 2001"
        title={aboutTitle}
        subtitle={aboutBody}
        primaryCta={{ label: 'Explore Our Services →', href: '/breed' }}
        secondaryCta={{ label: 'Shop Dairy Feeds', href: '/products' }}
      />

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="mb-10 text-center">
          <div className="inline-flex items-center justify-center gap-2.5">
            <span className="h-0.5 w-6 bg-[#C99C4D]" />
            <span className="text-sm font-bold uppercase tracking-[0.14em] text-[#A37835] sm:text-base">
              Driving India&apos;s Dairy Transformation
            </span>
            <span className="h-0.5 w-6 bg-[#C99C4D]" />
          </div>
          <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#111827] sm:text-3xl lg:text-4xl">Our Mission &amp; Vision</h2>
        </div>

        <div className="space-y-6">
          <div className="rounded-3xl border border-[#E8D7B8] bg-[#FAF6ED] p-5 shadow-sm sm:p-7">
            <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-12 lg:gap-8">
              <div className="flex justify-center md:col-span-5 lg:col-span-4">
                <div className="w-full max-w-[290px] overflow-hidden rounded-2xl border border-[#E8D7B8] bg-white shadow-md">
                  <img
                    src={missionImageUrl}
                    alt="Our Mission"
                    className="block h-auto w-full object-contain"
                  />
                </div>
              </div>
              <div className="flex flex-col justify-between space-y-4 md:col-span-7 lg:col-span-8">
                <div>
                  <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#A37835]">
                    COMMITTED TO FARMER WELFARE
                  </span>
                  <h3 className="mt-1 text-2xl font-extrabold tracking-tight text-[#111827] sm:text-3xl lg:text-4xl">
                    Our Mission
                  </h3>
                  <div className="mt-2 h-1 w-16 rounded-full bg-[#C99C4D]" />
                </div>
                <h4 className="text-lg font-bold text-[#1E5B32] sm:text-xl">
                  Empowering Every Dairy Farmer with Science-Backed Nutrition
                </h4>
                <p className="text-sm leading-relaxed text-gray-700 sm:text-base">
                  Deliver pure, mycotoxin-safe, lifecycle-specific cattle and buffalo feeds formulated with ethically sourced grains, bypass proteins, and chelated minerals backed by veterinary advisory and transparent field intelligence.
                </p>
                <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3">
                  <div className="rounded-xl border border-[#E8D7B8] bg-white px-4 py-3 shadow-xs transition hover:border-[#A37835]">
                    <div className="text-xs font-extrabold text-[#A37835]">100% Pure Rations</div>
                    <div className="mt-0.5 text-xs text-gray-600">Lab-tested &amp; mycotoxin-safe</div>
                  </div>
                  <div className="rounded-xl border border-[#E8D7B8] bg-white px-4 py-3 shadow-xs transition hover:border-[#A37835]">
                    <div className="text-xs font-extrabold text-[#A37835]">Vet Guidance</div>
                    <div className="mt-0.5 text-xs text-gray-600">Stage-wise herd nutrition</div>
                  </div>
                  <div className="rounded-xl border border-[#E8D7B8] bg-white px-4 py-3 shadow-xs transition hover:border-[#A37835]">
                    <div className="text-xs font-extrabold text-[#A37835]">Higher Milk Solids</div>
                    <div className="mt-0.5 text-xs text-gray-600">Sustained fat &amp; SNF yield</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-[#E8D7B8] bg-[#FAF6ED] p-5 shadow-sm sm:p-7">
            <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-12 lg:gap-8">
              <div className="flex justify-center md:order-2 md:col-span-5 lg:col-span-4">
                <div className="w-full max-w-[290px] overflow-hidden rounded-2xl border border-[#E8D7B8] bg-white shadow-md">
                  <img
                    src={visionImageUrl}
                    alt="Our Vision"
                    className="block h-auto w-full object-contain"
                  />
                </div>
              </div>
              <div className="flex flex-col justify-between space-y-4 md:order-1 md:col-span-7 lg:col-span-8">
                <div>
                  <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#A37835]">
                    SHAPING MODERN DAIRY INDIA
                  </span>
                  <h3 className="mt-1 text-2xl font-extrabold tracking-tight text-[#111827] sm:text-3xl lg:text-4xl">
                    Our Vision
                  </h3>
                  <div className="mt-2 h-1 w-16 rounded-full bg-[#C99C4D]" />
                </div>
                <h4 className="text-lg font-bold text-[#1E5B32] sm:text-xl">
                  Building Sustainable, High-Yield Dairy Enterprises
                </h4>
                <p className="text-sm leading-relaxed text-gray-700 sm:text-base">
                  Combine world-class Holstein genetics, precision ration balancing, and unified digital dairy operations to elevate farm profitability, herd longevity, and rural prosperity across Punjab, Haryana, and all of India.
                </p>
                <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3">
                  <div className="rounded-xl border border-[#E8D7B8] bg-white px-4 py-3 shadow-xs transition hover:border-[#A37835]">
                    <div className="text-xs font-extrabold text-[#A37835]">Proven Genetics</div>
                    <div className="mt-0.5 text-xs text-gray-600">Pedigree-backed dairy herds</div>
                  </div>
                  <div className="rounded-xl border border-[#E8D7B8] bg-white px-4 py-3 shadow-xs transition hover:border-[#A37835]">
                    <div className="text-xs font-extrabold text-[#A37835]">Connected Ops</div>
                    <div className="mt-0.5 text-xs text-gray-600">Farm, milk &amp; vet intelligence</div>
                  </div>
                  <div className="rounded-xl border border-[#E8D7B8] bg-white px-4 py-3 shadow-xs transition hover:border-[#A37835]">
                    <div className="text-xs font-extrabold text-[#A37835]">Farmer Prosperity</div>
                    <div className="mt-0.5 text-xs text-gray-600">Sustainable daily margins</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Building the Future of Dairy in India */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="grid items-center gap-8 rounded-3xl border border-[#E8D7B8] bg-[#FAF6ED] p-8 lg:grid-cols-2">
          <div className="mx-auto w-full max-w-[460px] overflow-hidden rounded-2xl border border-[#E8D7B8] bg-white">
            <img
              src={futureImageUrl}
              alt="Building the Future of Dairy in India"
              className="block h-auto w-full object-contain"
            />
          </div>
          <div className="space-y-4">
            <h2 className="text-2xl font-extrabold text-[#111827]">
              Building the Future of Dairy in India
            </h2>
            <p className="text-sm leading-relaxed text-gray-700">
              Through integrated feed manufacturing, field veterinary consultation, and connected dairy management tools, Holstein supports over 200 partner farms and 50,000+ registered animals across Punjab, Haryana, and North India.
            </p>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-white p-3 shadow-sm">
                <div className="text-lg font-black text-[#A37835]">200+</div>
                <div className="text-[11px] font-semibold text-gray-600">Partner Farms</div>
              </div>
              <div className="rounded-xl bg-white p-3 shadow-sm">
                <div className="text-lg font-black text-[#A37835]">50,000+</div>
                <div className="text-[11px] font-semibold text-gray-600">Animals Fed</div>
              </div>
              <div className="rounded-xl bg-white p-3 shadow-sm">
                <div className="text-lg font-black text-[#A37835]">10+</div>
                <div className="text-[11px] font-semibold text-gray-600">Years Excellence</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {testimonials.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <h2 className="mb-6 text-center text-2xl font-extrabold text-[#111827]">
            Trusted Voices of Dairy Success
          </h2>
          <VideoTestimonialsCarousel testimonials={testimonials} />
        </section>
      )}

      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        <h2 className="mb-6 text-center text-2xl font-extrabold text-[#111827]">Our Values</h2>
        <div className="grid gap-6 md:grid-cols-3">
          {[
            { title: 'Innovation', desc: 'Research-driven bypass protein, probiotics, and chelated mineral rations.' },
            { title: 'Sustainability', desc: 'Ethically sourced raw materials and higher feed-to-milk conversion efficiency.' },
            { title: 'Partnership', desc: 'Long-term collaboration with partner farms, veterinarians, and authorized dealers.' },
          ].map((v) => (
            <div key={v.title} className="rounded-2xl border border-[#E8D7B8] bg-white p-6 shadow-sm">
              <h3 className="text-lg font-bold text-[#A37835]">{v.title}</h3>
              <p className="mt-2 text-sm text-gray-600">{v.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 text-center">
          <Link
            href="/dealer-enquiry"
            className="inline-block rounded-xl bg-[#A37835] px-6 py-3 text-sm font-bold text-white hover:bg-[#7A561E]"
          >
            Join Our Journey →
          </Link>
        </div>
      </section>
    </div>
  );
}

import React from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  PackageCheck,
  PhoneCall,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { createServerApiClient } from '@/lib/api';
import { PageHeroBanner } from '@/components/PageHeroBanner';
import { ProductCard } from '@/components/ProductCard';
import { VideoTestimonialsCarousel } from '@/components/VideoTestimonialsCarousel';
import { HolsteinDifferenceTabs, DifferenceTabItem } from '@/components/HolsteinDifferenceTabs';
import type {
  BannerDTO,
  CategoryDTO,
  CmsSectionDTO,
  ProductDTO,
  TestimonialDTO,
} from '@holstein/shared-types';

export const dynamic = 'force-dynamic';

const DEFAULT_MARQUEE_IMAGES = [
  'https://hihello-iota.vercel.app/images/feed/feed-1.png',
  'https://hihello-iota.vercel.app/images/feed/feed-2.png',
  'https://hihello-iota.vercel.app/images/feed/feed-3.jpg',
  'https://hihello-iota.vercel.app/images/feed/feed-4.png',
  'https://hihello-iota.vercel.app/images/feed/feed-5.jpg',
  'https://hihello-iota.vercel.app/images/feed/feed-6.png',
  'https://hihello-iota.vercel.app/images/feed/feed-7.png',
  'https://hihello-iota.vercel.app/images/feed/feed-8.png',
  'https://hihello-iota.vercel.app/images/feed/feed-9.jpg',
  'https://hihello-iota.vercel.app/images/feed/feed-10.png',
  'https://hihello-iota.vercel.app/images/feed/feed-11.png',
  'https://hihello-iota.vercel.app/images/feed/feed-12.png',
];

const FALLBACK_TESTIMONIALS: TestimonialDTO[] = [
  {
    _id: 'yt-1',
    authorName: 'Best Cattle Feed Company in Punjab India | Know About Holstein Feeds',
    authorRole: 'Holstein Nutrition Overview',
    rating: 5,
    videoUrl: 'https://youtu.be/ay6Cvy_Xj1k?si=cty3ALnjqhnMJ4MZ',
    isFeatured: true,
    isActive: true,
  },
  {
    _id: 'yt-2',
    authorName: 'Holstein Feeds का असली अनुभव, सुनिए Dr. Amrit Chaudhary से!',
    authorRole: 'Dr. Amrit Chaudhary • Dairy Veterinary Expert',
    rating: 5,
    videoUrl: 'https://youtu.be/A3cpf_lbleQ?si=xuwU1UjHQWCzcONb',
    isFeatured: true,
    isActive: true,
  },
  {
    _id: 'yt-3',
    authorName: 'Success Story of Dairy Farmer Mr. Simranjeet Singh | Ambala | Holstein Feed',
    authorRole: 'Mr. Simranjeet Singh • Ambala Dairy Farmer',
    rating: 5,
    videoUrl: 'https://youtu.be/do1-tNMZU3A?si=iJ08lkCZ-778KFiR',
    isFeatured: true,
    isActive: true,
  },
  {
    _id: 'yt-4',
    authorName: 'जब किसान बोले, तभी भरोसा बनता है! Holstein Feeds',
    authorRole: 'Farmer Testimonial • North India',
    rating: 5,
    videoUrl: 'https://youtu.be/iBFXDF1F-4A?si=wBKaV7udKgb6B5aj',
    isFeatured: true,
    isActive: true,
  },
  {
    _id: 'yt-5',
    authorName: 'हरियाणा के किसान बता रहे हैं असली सच्चाई! - Holstein Feeds',
    authorRole: 'Haryana Dairy Farmers',
    rating: 5,
    videoUrl: 'https://youtu.be/Lkdp34kR5_U?si=yMtukG_SSrN19ltV',
    isFeatured: true,
    isActive: true,
  },
  {
    _id: 'yt-6',
    authorName: 'दूध बढ़ाने का असली समाधान है – Holstein Feeds',
    authorRole: 'Holstein Customer Story',
    rating: 5,
    videoUrl: 'https://youtu.be/TNKHpp6EY8U?si=d-a6Mzra7irXnzTa',
    isFeatured: true,
    isActive: true,
  },
];

export default async function HomePage() {
  let publicData: {
    sections: Record<string, CmsSectionDTO>;
    banners: BannerDTO[];
    testimonials: TestimonialDTO[];
    featuredProducts: ProductDTO[];
    categories: CategoryDTO[];
    liveStats: { farmsCount: number; animalsCount: number; dealersCount: number; productsCount: number };
  } | null = null;
  let apiError = false;

  try {
    const api = createServerApiClient();
    const res = await api.cms.getPublicSiteData();
    publicData = res.data;
  } catch {
    apiError = true;
  }

  const sections = publicData?.sections || {};
  const hero = sections['HERO_BANNER'];
  const about = sections['ABOUT_HOLSTEIN'];
  const animalHealth = sections['ANIMAL_HEALTH'];
  const breeding = sections['BREEDING_EXCELLENCE'];
  const dairyIntel = sections['DAIRY_INTELLIGENCE'];
  const difference = sections['HOLSTEIN_DIFFERENCE'];
  const benefits = sections['PRODUCT_BENEFITS'];
  const statsSection = sections['COMPANY_STATISTICS'];
  const dealership = sections['DEALERSHIP_ENQUIRY'];

  const testimonials =
    publicData?.testimonials && publicData.testimonials.length > 0
      ? publicData.testimonials
      : FALLBACK_TESTIMONIALS;

  const statItems =
    (statsSection?.items as Array<{ value: string; label: string; description?: string }>) || [
      { value: '200+', label: 'PARTNER FARMS', description: 'Commercial dairy operations supported across Punjab & Haryana' },
      { value: '50,000+', label: 'REGISTERED ANIMALS', description: 'High-yielding cattle fed on Holstein nutrition programs' },
      { value: '10+', label: 'YEARS OF EXCELLENCE', description: 'Backed by MMC Group’s decades of agro-industrial leadership' },
    ];

  const trustItems =
    (benefits?.items as Array<{ title: string; description: string }>) || [
      { title: 'Direct Farm Delivery', description: 'Direct logistics across North India' },
      { title: '100% Quality Assured', description: 'Lab tested & ISI standard certified' },
      { title: 'Fresh Mill Packaging', description: 'Triple-laminated moisture-proof bags' },
      { title: 'Toll-Free Farmer Support', description: '1800-296-5555 (9 AM - 6 PM)' },
    ];

  return (
    <div className="bg-white pb-16">
      {apiError && (
        <div className="border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-center text-xs font-medium text-amber-900">
          Backend API is offline or unreachable right now — displaying default storefront content until connected.
        </div>
      )}

      {/* 1. Full-bleed Hero Banner aligned with hihello-iota.vercel.app */}
      <PageHeroBanner
        imageUrl={
          hero?.imageUrl ||
          publicData?.banners?.[0]?.imageUrl ||
          'https://hihello-iota.vercel.app/hb1.png'
        }
        badge={(hero?.metadata?.badge as string) || 'MMC GROUP SISTER CONCERN • EST. 2001'}
        title={hero?.title || 'Feed The Future — Precision Dairy Nutrition'}
        subtitle={
          hero?.subtitle ||
          'Holstein India is a trusted livestock feed and dairy solutions provider under the Mahajan Molasses Company (MMC Group).'
        }
        primaryCta={{
          label: hero?.ctaLabel || 'Explore Holstein India',
          href: hero?.ctaHref || '/about',
        }}
        secondaryCta={{
          label: (hero?.metadata?.secondaryCtaLabel as string) || 'Shop Products →',
          href: (hero?.metadata?.secondaryCtaHref as string) || '/products',
        }}
      />

      {/* 2. 4 Quick-Action Solution Cards */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {(
            (hero?.metadata?.quickCards as Array<{
              title: string;
              desc: string;
              href: string;
              imageUrl: string;
            }>) || [
              {
                title: 'Breeding',
                desc: 'Superior genetics & pedigree',
                href: '/breed',
                imageUrl: 'https://hihello-iota.vercel.app/breeding-calf.png',
              },
              {
                title: 'Nutrition',
                desc: 'High-yield balanced feeds',
                href: '/products',
                imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-2.png',
              },
              {
                title: 'Veterinary',
                desc: 'Proactive animal healthcare',
                href: '/contact?topic=veterinary_care',
                imageUrl: 'https://hihello-iota.vercel.app/images/solutions/veterinary-care.jpg',
              },
              {
                title: 'Dairy Solutions',
                desc: 'Integrated farm automation',
                href: '/breed',
                imageUrl: 'https://hihello-iota.vercel.app/images/pillars/dairy-intelligence.jpg',
              },
            ]
          ).map((item) => (
            <Link
              key={item.title}
              href={item.href}
              className="group flex items-center gap-4 rounded-2xl border border-[#E8D7B8] bg-[#FAF6ED] p-4 transition hover:border-[#A37835] hover:shadow-md"
            >
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#E8D7B8] bg-white shadow-sm">
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="h-full w-full object-cover transition group-hover:scale-105"
                />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#111827]">{item.title}</h3>
                <p className="text-xs text-gray-600">{item.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. Who We Are Split Section */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="grid items-center gap-10 rounded-3xl border border-[#E8D7B8] bg-white p-8 shadow-sm lg:grid-cols-2 lg:p-12">
          <div className="overflow-hidden rounded-2xl border border-[#E8D7B8]">
            <img
              src={about?.imageUrl || 'https://hihello-iota.vercel.app/ab1.png'}
              alt="Holstein Nutrition Who We Are"
              className="h-80 w-full object-cover"
            />
          </div>

          <div className="space-y-4">
            <span className="text-xs font-bold uppercase tracking-widest text-[#A37835]">
              {about?.subtitle || 'WHO WE ARE'}
            </span>
            <h2 className="text-3xl font-extrabold tracking-tight text-[#111827] lg:text-4xl">
              {about?.title || 'Building the Future of Dairy in India'}
            </h2>
            <p className="text-sm leading-relaxed text-gray-600 sm:text-base">
              {about?.body ||
                'Holstein India is a trusted livestock feed and dairy solutions provider under the Mahajan Molasses Company (MMC Group). Focused on genetic excellence, scientifically balanced ruminant nutrition, advanced technology, and farmer welfare across Punjab, Haryana, and all of North India.'}
            </p>
            <Link
              href="/about"
              className="inline-flex items-center rounded-xl bg-[#FAF6ED] px-5 py-2.5 text-sm font-bold text-[#7A561E] transition hover:bg-[#E8D7B8]/60"
            >
              Explore About Us →
            </Link>
          </div>
        </div>
      </section>

      {/* 4. 3-Pillar Cards: Why Vets & Farmers Choose Holstein */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="mb-8 text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-[#A37835]">
            Holistic Dairy Care
          </span>
          <h2 className="mt-1 text-3xl font-extrabold tracking-tight text-[#111827] lg:text-4xl">
            Why Vets &amp; Farmers Choose Holstein
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          <div className="overflow-hidden rounded-2xl border border-[#E8D7B8] bg-[#FAF6ED]">
            <img
              src={animalHealth?.imageUrl || 'https://hihello-iota.vercel.app/images/pillars/animal-health.png'}
              alt="Animal Health"
              className="h-44 w-full object-cover"
            />
            <div className="p-6">
              <h3 className="text-xl font-bold text-[#111827]">
                {animalHealth?.title || 'Animal Health'}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-600">
                {animalHealth?.body ||
                  'Veterinary & herd health management formulations to avoid metabolic stress.'}
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#E8D7B8] bg-[#FAF6ED]">
            <img
              src={breeding?.imageUrl || 'https://hihello-iota.vercel.app/images/pillars/breeding-excellence.jpg'}
              alt="Breeding Excellence"
              className="h-44 w-full object-cover"
            />
            <div className="p-6">
              <h3 className="text-xl font-bold text-[#111827]">
                {breeding?.title || 'Breeding Excellence'}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-600">
                {breeding?.body ||
                  'Breeding & pedigree optimization to unlock genetic potential and peak lactation.'}
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#E8D7B8] bg-[#FAF6ED]">
            <img
              src={dairyIntel?.imageUrl || 'https://hihello-iota.vercel.app/images/pillars/dairy-intelligence.jpg'}
              alt="Dairy Intelligence"
              className="h-44 w-full object-cover"
            />
            <div className="p-6">
              <h3 className="text-xl font-bold text-[#111827]">
                {dairyIntel?.title || 'Dairy Intelligence'}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-600">
                {dairyIntel?.body ||
                  'Technology-driven dairy operations, ration balancing, and yield analytics.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Feed & Cattle Circular Marquee */}
      <section className="overflow-hidden border-y border-[#E8D7B8] bg-[#FAF6ED] py-10">
        <div className="mb-6 text-center">
          <h2 className="text-2xl font-extrabold text-[#111827]">
            Nutritious Feed - Healthy Cattle
          </h2>
        </div>
        <div className="animate-marquee gap-6 px-4">
          {(() => {
            const marqueeImgs =
              (hero?.metadata?.marqueeImages as string[] | undefined) || DEFAULT_MARQUEE_IMAGES;
            return [...marqueeImgs, ...marqueeImgs].map((src, idx) => (
              <div
                key={idx}
                className="h-28 w-28 shrink-0 overflow-hidden rounded-full border-4 border-white shadow-md sm:h-32 sm:w-32"
              >
                <img src={src} alt="Holstein Dairy Nutrition" className="h-full w-full object-cover" />
              </div>
            ));
          })()}
        </div>
      </section>

      {/* 6. YouTube Video Testimonials Carousel */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-8 text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-[#A37835]">
            Trusted Voices of Dairy Success
          </span>
          <h2 className="mt-1 text-3xl font-extrabold tracking-tight text-[#111827] lg:text-4xl">
            Farmer &amp; Veterinary Video Testimonials
          </h2>
        </div>
        <VideoTestimonialsCarousel testimonials={testimonials} />
      </section>

      {/* 7. The Holstein Difference (#E2B86B interactive 5-tab band) */}
      <HolsteinDifferenceTabs
        title={difference?.title}
        subtitle={difference?.subtitle}
        imageUrl={difference?.imageUrl || 'https://hihello-iota.vercel.app/d.png'}
        items={difference?.items as DifferenceTabItem[] | undefined}
      />

      {/* 8. Featured Products & Feeds */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#A37835]">
              FORMULATED FOR HIGH LACTATION
            </span>
            <h2 className="mt-1 text-3xl font-extrabold tracking-tight text-[#111827] lg:text-4xl">
              Featured Products &amp; Feeds
            </h2>
          </div>
          <Link
            href="/products"
            className="rounded-xl border border-[#E8D7B8] bg-[#FAF6ED] px-5 py-2.5 text-sm font-bold text-[#7A561E] transition hover:bg-[#E8D7B8]/60"
          >
            View Full Catalogue →
          </Link>
        </div>

        {publicData?.featuredProducts && publicData.featuredProducts.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {publicData.featuredProducts.slice(0, 4).map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#E8D7B8] bg-[#FAF6ED] p-10 text-center text-sm text-gray-600">
            Products will appear here once the database is seeded and the backend API is running.
          </div>
        )}
      </section>

      {/* 9. 4 Trust / Value-Prop Badges */}
      <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {trustItems.map((item, idx) => {
            const icons = [Truck, ShieldCheck, PackageCheck, PhoneCall];
            const Icon = icons[idx % icons.length];
            return (
              <div
                key={item.title}
                className="flex items-start gap-3.5 rounded-2xl border border-[#E8D7B8] bg-[#FAF6ED] p-5"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#A37835] shadow-sm">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#111827]">{item.title}</h3>
                  <p className="mt-0.5 text-xs text-gray-600">{item.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 10. Company Statistics Row */}
      <section className="border-y border-[#E8D7B8] bg-[#FAF6ED] py-14">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 md:grid-cols-3">
          {statItems.map((st) => (
            <div key={st.label} className="rounded-2xl border border-[#E8D7B8] bg-white p-7 text-center shadow-sm">
              <div className="text-4xl font-black tracking-tight text-[#A37835] md:text-5xl">
                {st.value}
              </div>
              <div className="mt-2 text-xs font-bold uppercase tracking-widest text-[#111827]">
                {st.label}
              </div>
              {st.description && (
                <p className="mt-2 text-xs text-gray-600">{st.description}</p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 11. Distributorship & Dealership Banner */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl border border-[#C99C4D] bg-[#E2B86B] p-8 shadow-md md:flex-row md:items-center lg:p-12">
          <div className="max-w-2xl space-y-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2D210E] px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-[#FAF6ED]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {dealership?.subtitle || 'DISTRIBUTORSHIP & DEALERSHIP'}
            </span>
            <h2 className="text-2xl font-extrabold text-[#2D210E] sm:text-3xl">
              {dealership?.title || 'Partner with Holstein India in Your Region'}
            </h2>
            <p className="text-sm font-medium text-[#3B290F]">
              {dealership?.body ||
                'Join our expanding retail and dealer distribution network across North India. Deliver premium cattle feeds and specialized supplements directly to dairy producers.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href={dealership?.ctaHref || '/dealer-enquiry'}
              className="rounded-xl bg-[#2D210E] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#4A3618]"
            >
              {dealership?.ctaLabel || 'Apply for Dealership →'}
            </Link>
            <a
              href="tel:18002965555"
              className="rounded-xl border border-[#2D210E]/30 bg-white/80 px-6 py-3.5 text-sm font-bold text-[#2D210E] transition hover:bg-white"
            >
              Call 1800-296-5555
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}

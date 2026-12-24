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
import { HeroBannerSlider, DynamicHeroSlide } from '@/components/HeroBannerSlider';
import { NutritiousFeedCarousel, NutritiousFeedCardItem } from '@/components/NutritiousFeedCarousel';
import { ProductCard } from '@/components/ProductCard';
import { RichHtmlContent } from '@/components/RichHtmlContent';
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

const DEFAULT_NUTRITIOUS_FEED_ITEMS: NutritiousFeedCardItem[] = [
  {
    title: 'High-Yield Lactation Ration',
    subtitle: 'Peak Milk Synthesis',
    desc: 'Balanced bypass protein, energy density & chelated minerals for high-producing cows.',
    imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-1.png',
    href: '/nutritious-feed#high-yield-lactation',
  },
  {
    title: 'Chelated Mineral & Rumen Buffer',
    subtitle: 'Metabolic Stability',
    desc: 'Bioavailable trace minerals & yeast cultures supporting rumen pH and fertility.',
    imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-2.png',
    href: '/nutritious-feed#chelated-mineral-rumen-buffer',
  },
  {
    title: 'Calf Starter & Heifer Growth',
    subtitle: 'Early Rumen Development',
    desc: 'Highly digestible pelleted starter for strong weaning weights and vigor.',
    imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-4.png',
    href: '/nutritious-feed#calf-starter-heifer-growth',
  },
  {
    title: 'Transition & Dry Cow Care',
    subtitle: 'Calving Readiness',
    desc: 'Controlled DCAD & antioxidants to prevent milk fever and metabolic stress.',
    imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-6.png',
    href: '/nutritious-feed#transition-dry-cow-care',
  },
  {
    title: 'Buffalo & Rich Fat Formula',
    subtitle: 'Higher Fat & SNF',
    desc: 'Energy-fiber balance engineered to boost butterfat and SNF milk percentages.',
    imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-7.png',
    href: '/nutritious-feed#buffalo-rich-fat-formula',
  },
  {
    title: 'Summer Heat Stress Defense',
    subtitle: 'Electrolyte Support',
    desc: 'Maintains feed intake and milk solids during peak summer heat waves.',
    imageUrl: 'https://hihello-iota.vercel.app/images/feed/feed-10.png',
    href: '/nutritious-feed#summer-heat-stress-defense',
  },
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
    _id: 'yt-6',
    authorName: 'दूध बढ़ाने का असली समाधान है – Holstein Feeds',
    authorRole: 'Holstein Customer Story',
    rating: 5,
    videoUrl: 'https://youtu.be/TNKHpp6EY8U?si=d-a6Mzra7irXnzTa',
    isFeatured: true,
    isActive: true,
  },
];

interface CmsCardItem {
  title?: string;
  subtitle?: string;
  desc?: string;
  description?: string;
  value?: string;
  label?: string;
  imageUrl?: string;
  href?: string;
  isEnabled?: boolean;
}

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
  const whyChoose = sections['WHY_CHOOSE_HOLSTEIN'];
  const about = sections['ABOUT_HOLSTEIN'];
  const animalHealth = sections['ANIMAL_HEALTH'];
  const breeding = sections['BREEDING_EXCELLENCE'];
  const dairyIntel = sections['DAIRY_INTELLIGENCE'];
  const nutritiousFeed = sections['NUTRITIOUS_FEED'];
  const productGallery = sections['PRODUCT_GALLERY'];
  const difference = sections['HOLSTEIN_DIFFERENCE'];
  const featuredSection = sections['FEATURED_PRODUCTS'];
  const benefits = sections['PRODUCT_BENEFITS'];
  const partnerFarms = sections['PARTNER_FARMS'];
  const registeredAnimals = sections['REGISTERED_ANIMALS'];
  const statsSection = sections['COMPANY_STATISTICS'];
  const testimonialsSection = sections['TESTIMONIALS'];
  const dealership = sections['DEALERSHIP_ENQUIRY'];

  const isVisible = (sec?: CmsSectionDTO) => !sec || sec.isPublished !== false;

  const pickField = (
    sec: CmsSectionDTO | undefined,
    field: 'title' | 'subtitle' | 'body' | 'ctaLabel' | 'ctaHref',
    offlineFallback: string,
  ): string => {
    if (!sec) return offlineFallback;
    const val = sec[field];
    return typeof val === 'string' ? val.trim() : '';
  };

  const aboutSubtitle = pickField(about, 'subtitle', 'WHO WE ARE');
  const whyChooseSubtitle = pickField(whyChoose, 'subtitle', 'HOLISTIC DAIRY CARE');
  const nutritiousFeedSubtitle = pickField(nutritiousFeed, 'subtitle', 'BALANCED RATION PROGRAMS');
  const testimonialsSubtitle = pickField(testimonialsSection, 'subtitle', 'Trusted Voices of Dairy Success');
  const featuredSubtitle = pickField(featuredSection, 'subtitle', 'FORMULATED FOR HIGH LACTATION');
  const gallerySubtitle = pickField(productGallery, 'subtitle', 'SHOWCASE');
  const differenceSubtitle = pickField(
    difference,
    'subtitle',
    'Superior genetics. Better productivity. A healthier tomorrow.',
  );
  const dealershipSubtitle = pickField(dealership, 'subtitle', 'DISTRIBUTORSHIP & DEALERSHIP');

  const testimonials =
    publicData?.testimonials && publicData.testimonials.length > 0
      ? publicData.testimonials
      : FALLBACK_TESTIMONIALS;

  const pillarCards: CmsCardItem[] =
    whyChoose?.items && whyChoose.items.length > 0
      ? (whyChoose.items as CmsCardItem[]).filter((i) => i.isEnabled !== false)
      : [
          {
            title: animalHealth?.title || 'Animal Health',
            desc:
              animalHealth?.body ||
              'Veterinary & herd health management formulations to avoid metabolic stress.',
            imageUrl:
              animalHealth?.imageUrl || 'https://hihello-iota.vercel.app/images/pillars/animal-health.png',
            href: animalHealth?.ctaHref || '/nutritious-feed',
          },
          {
            title: breeding?.title || 'Breeding Excellence',
            desc:
              breeding?.body ||
              'Breeding & pedigree optimization to unlock genetic potential and peak lactation.',
            imageUrl:
              breeding?.imageUrl ||
              'https://hihello-iota.vercel.app/images/pillars/breeding-excellence.jpg',
            href: breeding?.ctaHref || '/breed',
          },
          {
            title: dairyIntel?.title || 'Dairy Intelligence',
            desc:
              dairyIntel?.body ||
              'Technology-driven dairy operations, ration balancing, and yield analytics.',
            imageUrl:
              dairyIntel?.imageUrl || 'https://hihello-iota.vercel.app/images/pillars/dairy-intelligence.jpg',
            href: dairyIntel?.ctaHref || '/nutritious-feed',
          },
        ];

  const nutritiousFeedItems: NutritiousFeedCardItem[] = (() => {
    const rawItems = (nutritiousFeed?.items as CmsCardItem[] | undefined)?.filter(
      (i) => i.isEnabled !== false && (i.imageUrl || i.title),
    );
    if (rawItems && rawItems.length > 0) {
      return rawItems.map((it) => ({
        title: it.title || 'Holstein Feed Program',
        subtitle: it.subtitle,
        desc: it.desc || it.description,
        imageUrl: it.imageUrl || 'https://hihello-iota.vercel.app/images/feed/feed-1.png',
        href: it.href || '/nutritious-feed',
        isEnabled: it.isEnabled,
      }));
    }
    const marqueeImgs = hero?.metadata?.marqueeImages as string[] | undefined;
    if (marqueeImgs && marqueeImgs.length > 0) {
      return marqueeImgs.map((src, i) => ({
        title: DEFAULT_NUTRITIOUS_FEED_ITEMS[i % DEFAULT_NUTRITIOUS_FEED_ITEMS.length].title,
        subtitle: DEFAULT_NUTRITIOUS_FEED_ITEMS[i % DEFAULT_NUTRITIOUS_FEED_ITEMS.length].subtitle,
        desc: DEFAULT_NUTRITIOUS_FEED_ITEMS[i % DEFAULT_NUTRITIOUS_FEED_ITEMS.length].desc,
        imageUrl: src,
        href: '/nutritious-feed',
      }));
    }
    return DEFAULT_NUTRITIOUS_FEED_ITEMS;
  })();

  const statItems = (
    ((statsSection?.items as CmsCardItem[]) || [
      {
        value: '200+',
        label: 'PARTNER FARMS',
        description: 'Commercial dairy operations supported across Punjab & Haryana',
      },
      {
        value: '50,000+',
        label: 'REGISTERED ANIMALS',
        description: 'High-yielding cattle fed on Holstein nutrition programs',
      },
      {
        value: '10+',
        label: 'YEARS OF EXCELLENCE',
        description: 'Backed by MMC Group’s decades of agro-industrial leadership',
      },
    ])
  ).filter((s) => s.isEnabled !== false);

  const trustItems = (
    ((benefits?.items as CmsCardItem[]) || [
      { title: 'Direct Farm Delivery', description: 'Direct logistics across North India' },
      { title: '100% Quality Assured', description: 'Lab tested & ISI standard certified' },
      { title: 'Fresh Mill Packaging', description: 'Triple-laminated moisture-proof bags' },
      { title: 'Toll-Free Farmer Support', description: '1800-296-5555 (9 AM - 6 PM)' },
    ])
  ).filter((b) => b.isEnabled !== false);

  const quickCards = (
    ((hero?.metadata?.quickCards as CmsCardItem[]) || [
      {
        title: 'Breeding',
        desc: 'Superior genetics & pedigree',
        href: '/breed',
        imageUrl: 'https://hihello-iota.vercel.app/breeding-calf.png',
      },
      {
        title: 'Nutrition',
        desc: 'High-yield balanced feeds',
        href: '/nutritious-feed',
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
        href: '/products',
        imageUrl: 'https://hihello-iota.vercel.app/images/pillars/dairy-intelligence.jpg',
      },
    ])
  ).filter((q) => q.isEnabled !== false);

  const galleryImages =
    productGallery?.images && productGallery.images.length > 0
      ? productGallery.images
      : (productGallery?.items as CmsCardItem[] | undefined)
          ?.filter((i) => i.isEnabled !== false && i.imageUrl)
          .map((i) => i.imageUrl as string) || [];

  const partnerFarmItems = ((partnerFarms?.items as CmsCardItem[]) || []).filter(
    (i) => i.isEnabled !== false,
  );
  const registeredAnimalItems = ((registeredAnimals?.items as CmsCardItem[]) || []).filter(
    (i) => i.isEnabled !== false,
  );

  return (
    <div className="bg-white pb-16">
      {apiError && (
        <div className="border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-center text-xs font-medium text-amber-900">
          Backend API is offline or unreachable right now — displaying default storefront content until connected.
        </div>
      )}

      {/* 1. Dynamic Hero Banner Slider (managed via Page Sections -> HERO_BANNER) */}
      {isVisible(hero) && (
        <HeroBannerSlider
          cmsSlides={hero?.metadata?.heroBanners as DynamicHeroSlide[] | undefined}
          banners={publicData?.banners || []}
          fallback={{
            imageUrl: hero?.imageUrl || 'https://hihello-iota.vercel.app/hb1.png',
            badge:
              typeof hero?.metadata?.badge === 'string'
                ? hero.metadata.badge
                : 'MMC GROUP SISTER CONCERN • EST. 2001',
            title: hero?.title || 'Feed The Future — Precision Dairy Nutrition',
            subtitle:
              hero?.subtitle ||
              'Holstein India is a trusted livestock feed and dairy solutions provider under the Mahajan Molasses Company (MMC Group).',
            primaryCta: {
              label: pickField(hero, 'ctaLabel', 'Explore Holstein India'),
              href: hero?.ctaHref || '/about',
            },
            secondaryCta: {
              label:
                typeof hero?.metadata?.secondaryCtaLabel === 'string'
                  ? hero.metadata.secondaryCtaLabel
                  : 'Shop Products →',
              href: (hero?.metadata?.secondaryCtaHref as string) || '/products',
            },
          }}
        />
      )}

      {/* 2. 4 Quick-Action Solution Cards matching hihello-iota.vercel.app */}
      {quickCards.length > 0 && (
        <section className="w-full overflow-hidden border-b border-gray-100 bg-gradient-to-b from-[#FCFBF8] via-white to-[#F9F6EE] py-6 shadow-xs sm:py-8 md:py-10">
          <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 md:gap-6">
              {quickCards.map((item, idx) => (
                <Link
                  key={`${item.title}-${idx}`}
                  href={item.href || '/products'}
                  className="group flex flex-col items-center rounded-xl border border-gray-200/80 bg-white p-3.5 text-center shadow-xs transition-all duration-300 hover:border-[#1E5B32]/60 hover:shadow-md sm:rounded-2xl sm:p-5 md:p-6"
                >
                  {item.imageUrl && (
                    <div className="relative mb-2.5 flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-amber-200/60 bg-gradient-to-b from-[#FBF8F1] to-[#F5ECE0] p-1 shadow-xs transition-all duration-300 group-hover:scale-105 group-hover:border-amber-400 sm:mb-4 sm:h-24 sm:w-24 md:h-28 md:w-28">
                      <img
                        src={item.imageUrl}
                        alt={item.title || 'Holstein Solution'}
                        className="h-full w-full rounded-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                  )}
                  <h3 className="w-full truncate text-sm font-bold leading-tight text-gray-900 transition-colors group-hover:text-[#1E5B32] sm:text-base md:text-lg">
                    {item.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 w-full text-xs leading-snug text-gray-500 transition-colors group-hover:text-gray-700 md:text-sm">
                    {item.desc || item.description}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 3. Who We Are Split Section matching hihello-iota.vercel.app (Top-Aligned, Zero Dead Space) */}
      {isVisible(about) && (
        <section className="w-full overflow-hidden bg-white py-10 sm:py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-start gap-6 sm:gap-8 md:grid-cols-12 lg:gap-10">
              <div className="flex items-start justify-center md:col-span-5">
                <div className="w-full max-w-[420px] overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm sm:shadow-md">
                  <img
                    src={about?.imageUrl || 'https://hihello-iota.vercel.app/ab1.png'}
                    alt="Holstein Nutrition Who We Are"
                    className="block h-auto w-full object-contain"
                  />
                </div>
              </div>

              <div className="space-y-4 sm:space-y-5 md:col-span-7">
                {aboutSubtitle && (
                  <div className="inline-block rounded-md border border-[#E8D7B8] bg-[#FAF6ED] px-3 py-1 text-xs font-bold uppercase tracking-widest text-[#1E5B32]">
                    {aboutSubtitle}
                  </div>
                )}
                <h2 className="text-2xl font-extrabold leading-tight tracking-tight text-gray-900 sm:text-3xl lg:text-4xl">
                  {about?.title || 'Building the Future of Dairy in India'}
                </h2>
                <RichHtmlContent
                  content={
                    pickField(
                      about,
                      'body',
                      'Holstein India is a trusted livestock feed and dairy solutions provider under the Mahajan Molasses Company (MMC Group). Focused on genetic excellence, scientifically balanced ruminant nutrition, advanced technology, and farmer welfare across Punjab, Haryana, and all of North India.',
                    )
                  }
                  className="text-sm leading-relaxed text-gray-600 md:text-base"
                />

                <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3">
                  <div className="rounded-xl border border-[#E8D7B8] bg-[#FAF6ED]/70 p-3.5 transition hover:border-[#A37835] hover:bg-[#FAF6ED]">
                    <div className="text-sm font-extrabold text-[#1E5B32]">MMC Group</div>
                    <div className="mt-0.5 text-xs text-gray-600">Trusted legacy since 2001</div>
                  </div>
                  <div className="rounded-xl border border-[#E8D7B8] bg-[#FAF6ED]/70 p-3.5 transition hover:border-[#A37835] hover:bg-[#FAF6ED]">
                    <div className="text-sm font-extrabold text-[#1E5B32]">Lab Tested</div>
                    <div className="mt-0.5 text-xs text-gray-600">Balanced bypass nutrition</div>
                  </div>
                  <div className="rounded-xl border border-[#E8D7B8] bg-[#FAF6ED]/70 p-3.5 transition hover:border-[#A37835] hover:bg-[#FAF6ED]">
                    <div className="text-sm font-extrabold text-[#1E5B32]">200+ Farms</div>
                    <div className="mt-0.5 text-xs text-gray-600">Across North India</div>
                  </div>
                </div>

                {pickField(about, 'ctaLabel', 'Explore About Us →') && (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Link
                      href={about?.ctaHref || '/about'}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#1E5B32] px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#143D22]"
                    >
                      {pickField(about, 'ctaLabel', 'Explore About Us →')}
                    </Link>
                    <Link
                      href="/products"
                      className="inline-flex items-center gap-2 rounded-xl border border-[#E8D7B8] bg-[#FAF6ED] px-5 py-2.5 text-sm font-bold text-[#7A561E] transition hover:bg-[#E8D7B8]/60"
                    >
                      Browse Feeds
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 4. 3-Pillar Cards: Why Vets & Farmers Choose Holstein */}
      {isVisible(whyChoose) && (
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <div className="mb-8 text-center">
            {whyChooseSubtitle && (
              <div className="inline-flex items-center justify-center gap-2.5">
                <span className="h-0.5 w-6 bg-[#C99C4D]" />
                <span className="text-sm font-bold uppercase tracking-[0.14em] text-[#A37835] sm:text-base">
                  {whyChooseSubtitle}
                </span>
                <span className="h-0.5 w-6 bg-[#C99C4D]" />
              </div>
            )}
            <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#111827] sm:text-3xl lg:text-4xl">
              {whyChoose?.title || 'Why Vets & Farmers Choose Holstein'}
            </h2>
            {whyChoose?.body && (
              <RichHtmlContent
                content={whyChoose.body}
                className="mx-auto mt-2 max-w-2xl text-sm text-gray-600"
              />
            )}
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {pillarCards.map((pillar, idx) => (
              <Link
                key={`${pillar.title}-${idx}`}
                href={pillar.href || '/nutritious-feed'}
                className="group overflow-hidden rounded-2xl border border-[#E8D7B8] bg-[#FAF6ED] transition hover:-translate-y-1 hover:shadow-lg"
              >
                {pillar.imageUrl && (
                  <img
                    src={pillar.imageUrl}
                    alt={pillar.title || 'Holstein Pillar'}
                    className="h-48 w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                )}
                <div className="p-6">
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
        </section>
      )}

      {/* 5. Enlarged Clickable Responsive Nutritious Feed – Healthy Cattle Carousel */}
      {isVisible(nutritiousFeed) && (
        <NutritiousFeedCarousel
          heading={nutritiousFeed?.title || 'Nutritious Feed - Healthy Cattle'}
          subtitle={nutritiousFeedSubtitle}
          ctaLabel={pickField(nutritiousFeed, 'ctaLabel', 'Explore Feed Programs')}
          ctaHref={nutritiousFeed?.ctaHref || '/nutritious-feed'}
          items={nutritiousFeedItems}
        />
      )}

      {/* 6. Enlarged Responsive Video Testimonials with Hover Preview & Touch Controls */}
      {isVisible(testimonialsSection) && (
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="mb-8 text-center">
            {testimonialsSubtitle && (
              <div className="inline-flex items-center justify-center gap-2.5">
                <span className="h-0.5 w-6 bg-[#C99C4D]" />
                <span className="text-sm font-bold uppercase tracking-[0.14em] text-[#A37835] sm:text-base">
                  {testimonialsSubtitle}
                </span>
                <span className="h-0.5 w-6 bg-[#C99C4D]" />
              </div>
            )}
            <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#111827] sm:text-3xl lg:text-4xl">
              {testimonialsSection?.title || 'Farmer & Veterinary Video Testimonials'}
            </h2>
            {testimonialsSection?.body && (
              <RichHtmlContent
                content={testimonialsSection.body}
                className="mx-auto mt-2 max-w-2xl text-sm text-gray-600"
              />
            )}
          </div>
          <VideoTestimonialsCarousel testimonials={testimonials} />
        </section>
      )}

      {/* 7. The Holstein Difference */}
      {isVisible(difference) && (
        <HolsteinDifferenceTabs
          title={difference?.title}
          subtitle={differenceSubtitle}
          imageUrl={difference?.imageUrl || 'https://hihello-iota.vercel.app/d.png'}
          imageFit={
            difference?.metadata?.imageFit === 'COVER' || difference?.metadata?.imageFit === 'CONTAIN'
              ? difference.metadata.imageFit
              : 'CONTAIN'
          }
          imagePosition={
            typeof difference?.metadata?.imagePosition === 'string'
              ? (difference.metadata.imagePosition as 'center' | 'top' | 'bottom' | 'left' | 'right')
              : 'center'
          }
          items={difference?.items as DifferenceTabItem[] | undefined}
        />
      )}

      {/* 8. Featured Products & Feeds (with direct Add to Cart on ProductCard) */}
      {isVisible(featuredSection) && (
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              {featuredSubtitle && (
                <div className="inline-flex items-center gap-2.5">
                  <span className="hidden h-0.5 w-6 bg-[#C99C4D] sm:inline-block" />
                  <span className="text-sm font-bold uppercase tracking-[0.14em] text-[#A37835] sm:text-base">
                    {featuredSubtitle}
                  </span>
                </div>
              )}
              <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#111827] sm:text-3xl lg:text-4xl">
                {featuredSection?.title || 'Featured Products & Feeds'}
              </h2>
            </div>
            {pickField(featuredSection, 'ctaLabel', 'View Full Catalogue →') && (
              <Link
                href={featuredSection?.ctaHref || '/products'}
                className="rounded-xl border border-[#E8D7B8] bg-[#FAF6ED] px-5 py-2.5 text-sm font-bold text-[#7A561E] transition hover:bg-[#E8D7B8]/60"
              >
                {pickField(featuredSection, 'ctaLabel', 'View Full Catalogue →')}
              </Link>
            )}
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
      )}

      {/* Dynamic Product Gallery Showcase when CMS gallery images exist */}
      {isVisible(productGallery) && galleryImages.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
          <div className="mb-6 text-center">
            {gallerySubtitle && (
              <div className="inline-flex items-center justify-center gap-2.5">
                <span className="h-0.5 w-6 bg-[#C99C4D]" />
                <span className="text-sm font-bold uppercase tracking-[0.14em] text-[#A37835] sm:text-base">
                  {gallerySubtitle}
                </span>
                <span className="h-0.5 w-6 bg-[#C99C4D]" />
              </div>
            )}
            <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#111827] sm:text-3xl lg:text-4xl">
              {productGallery?.title || 'Holstein Product Gallery'}
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {galleryImages.map((src, i) => (
              <div key={`${src}-${i}`} className="overflow-hidden rounded-2xl border border-[#E8D7B8] bg-white p-2 shadow-sm">
                <img src={src} alt={`Gallery ${i + 1}`} className="h-48 w-full rounded-xl object-cover" />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 9. Product Benefits / Trust Badges */}
      {isVisible(benefits) && trustItems.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {trustItems.map((item, idx) => {
              const icons = [Truck, ShieldCheck, PackageCheck, PhoneCall];
              const Icon = icons[idx % icons.length];
              return (
                <div
                  key={`${item.title}-${idx}`}
                  className="flex items-start gap-3.5 rounded-2xl border border-[#E8D7B8] bg-[#FAF6ED] p-5"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#A37835] shadow-sm">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#111827]">{item.title}</h3>
                    <p className="mt-0.5 text-xs text-gray-600">{item.description || item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Dynamic Partner Farms & Registered Animals Spotlights if configured in CMS */}
      {(partnerFarmItems.length > 0 || registeredAnimalItems.length > 0) && (
        <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-2">
            {isVisible(partnerFarms) && partnerFarmItems.length > 0 && (
              <div className="rounded-3xl border border-[#E8D7B8] bg-[#FAF6ED] p-6">
                <h2 className="text-xl font-extrabold text-[#111827]">
                  {partnerFarms?.title || 'Partner Dairy Farms'}
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {partnerFarmItems.map((item, idx) => (
                    <div key={idx} className="rounded-2xl border border-[#E8D7B8] bg-white p-4">
                      {item.imageUrl && (
                        <img src={item.imageUrl} alt={item.title || 'Farm'} className="mb-2 h-28 w-full rounded-xl object-cover" />
                      )}
                      <div className="font-bold text-gray-900">{item.title}</div>
                      <p className="mt-1 text-xs text-gray-600">{item.desc || item.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {isVisible(registeredAnimals) && registeredAnimalItems.length > 0 && (
              <div className="rounded-3xl border border-[#E8D7B8] bg-[#FAF6ED] p-6">
                <h2 className="text-xl font-extrabold text-[#111827]">
                  {registeredAnimals?.title || 'Registered Pedigree Animals'}
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {registeredAnimalItems.map((item, idx) => (
                    <div key={idx} className="rounded-2xl border border-[#E8D7B8] bg-white p-4">
                      {item.imageUrl && (
                        <img src={item.imageUrl} alt={item.title || 'Animal'} className="mb-2 h-28 w-full rounded-xl object-cover" />
                      )}
                      <div className="font-bold text-gray-900">{item.title}</div>
                      <p className="mt-1 text-xs text-gray-600">{item.desc || item.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 10. Company Statistics Row */}
      {isVisible(statsSection) && statItems.length > 0 && (
        <section className="border-y border-[#E8D7B8] bg-[#FAF6ED] py-14">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 md:grid-cols-3">
            {statItems.map((st, idx) => (
              <div
                key={`${st.label}-${idx}`}
                className="rounded-2xl border border-[#E8D7B8] bg-white p-7 text-center shadow-sm"
              >
                <div className="text-4xl font-black tracking-tight text-[#A37835] md:text-5xl">
                  {st.value || st.subtitle}
                </div>
                <div className="mt-2 text-xs font-bold uppercase tracking-widest text-[#111827]">
                  {st.label || st.title}
                </div>
                {(st.description || st.desc) && (
                  <p className="mt-2 text-xs text-gray-600">{st.description || st.desc}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 11. Distributorship & Dealership Banner */}
      {isVisible(dealership) && (
        <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6">
          <div className="flex flex-col items-start justify-between gap-6 rounded-3xl border border-[#C99C4D] bg-[#E2B86B] p-8 shadow-md md:flex-row md:items-center lg:p-12">
            <div className="max-w-2xl space-y-2.5">
              {dealershipSubtitle && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2D210E] px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-[#FAF6ED]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {dealershipSubtitle}
                </span>
              )}
              <h2 className="text-2xl font-extrabold text-[#2D210E] sm:text-3xl">
                {dealership?.title || 'Partner with Holstein India in Your Region'}
              </h2>
              <RichHtmlContent
                content={
                  pickField(
                    dealership,
                    'body',
                    'Join our expanding retail and dealer distribution network across North India. Deliver premium cattle feeds and specialized supplements directly to dairy producers.',
                  )
                }
                className="text-sm font-medium text-[#3B290F]"
              />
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
      )}
    </div>
  );
}

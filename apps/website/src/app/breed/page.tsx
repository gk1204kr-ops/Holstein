'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Award, CheckCircle2, ChevronLeft, ChevronRight, Dna, ShieldCheck, Stethoscope, Tractor, Users } from 'lucide-react';
import { webApiClient } from '@/lib/api';
import { PageHeroBanner } from '@/components/PageHeroBanner';

const BREED_TABS = [
  {
    key: 'overview',
    label: 'Overview',
    title: 'World-Class Genetics for Superior Performance',
    body: 'Holstein Friesian cattle represent the global benchmark in milk synthesis and commercial dairy profitability. Our breed & genetics program combines verified pedigree records, genomic selection, and lifecycle nutrition.',
  },
  {
    key: 'characteristics',
    label: 'Characteristics',
    title: 'Breed Characteristics',
    body: 'Distinctive black-and-white markings, robust skeletal frame, strong udder attachment, and superior milk synthesis capacity suited for high-output commercial dairy operations.',
  },
  {
    key: 'pedigree',
    label: 'Pedigree',
    title: 'Pedigree Records',
    body: 'Documented lineage tracing generations of high-producing dams and proven genetic transmitting bulls with full digital traceability.',
  },
  {
    key: 'genetics',
    label: 'Genetics',
    title: 'Proven Genetics',
    body: 'Genomic indexes tailored for high solids-not-fat (SNF), butterfat retention, longevity, and heat tolerance across Indian dairy belts.',
  },
  {
    key: 'breeding',
    label: 'Breeding',
    title: 'Breeding Strategy',
    body: 'Precision artificial insemination and sexed semen protocols minimizing calving intervals and accelerating herd genetic gain.',
  },
  {
    key: 'performance',
    label: 'Performance',
    title: 'Animal Performance',
    body: 'Proven ability to achieve 8,000 to 12,000+ litres per 305-day lactation cycle when paired with Holstein balanced nutrition.',
  },
];

const DEFAULT_CAROUSEL = [
  'https://hihello-iota.vercel.app/sc1.png',
  'https://hihello-iota.vercel.app/sc2.png',
  'https://hihello-iota.vercel.app/sc3.png',
  'https://hihello-iota.vercel.app/sc4.png',
];

export default function BreedServicesPage() {
  const [activeTab, setActiveTab] = useState('overview');
  const [slideIdx, setSlideIdx] = useState(0);

  const { data: cmsData } = useQuery({
    queryKey: ['cms-public'],
    queryFn: async () => (await webApiClient.cms.getPublicSiteData()).data,
  });

  const breedMeta = (cmsData?.sections?.['BREEDING_EXCELLENCE']?.metadata || {}) as {
    heroBannerUrl?: string;
    provenGeneticsImageUrl?: string;
    carouselImages?: string[];
    solutionImages?: { farm?: string; vet?: string; breeding?: string; dealer?: string };
  };

  const heroBannerUrl = breedMeta.heroBannerUrl || 'https://hihello-iota.vercel.app/sl.png';
  const provenGeneticsImg =
    breedMeta.provenGeneticsImageUrl ||
    'https://hihello-iota.vercel.app/images/services/proven-genetics.jpg';
  const carouselImages =
    breedMeta.carouselImages && breedMeta.carouselImages.length > 0
      ? breedMeta.carouselImages
      : DEFAULT_CAROUSEL;

  const current = BREED_TABS.find((t) => t.key === activeTab) || BREED_TABS[0];

  return (
    <div className="bg-white pb-16">
      <PageHeroBanner
        imageUrl={heroBannerUrl}
        alt="Our Services"
        badge="Holstein Breed, Genetics & Dairy ERP Solutions"
        title="Our Services"
        subtitle="World-Class Genetics, Lifecycle Cattle Nutrition, Veterinary Care, and Integrated Dairy Management Solutions."
      >
        <div className="flex flex-wrap gap-2">
          {BREED_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                activeTab === t.key
                  ? 'bg-[#A37835] text-white shadow-md'
                  : 'border border-[#E8D7B8] bg-white text-gray-700 hover:bg-[#FAF6ED]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </PageHeroBanner>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid items-center gap-8 rounded-3xl border border-[#E8D7B8] bg-white p-8 shadow-sm lg:grid-cols-2">
          <div className="space-y-4">
            <span className="inline-block rounded-full bg-[#FAF6ED] px-3 py-1 text-xs font-bold text-[#A37835]">
              {current.label}
            </span>
            <h2 className="text-3xl font-extrabold text-[#111827]">{current.title}</h2>
            <p className="text-sm leading-relaxed text-gray-600 sm:text-base">{current.body}</p>
            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="rounded-xl bg-[#FAF6ED] p-3 text-center">
                <div className="text-lg font-black text-[#A37835]">12,000+ L</div>
                <div className="text-[11px] font-semibold text-gray-600">Lactation Potential</div>
              </div>
              <div className="rounded-xl bg-[#FAF6ED] p-3 text-center">
                <div className="text-lg font-black text-[#A37835]">65%+</div>
                <div className="text-[11px] font-semibold text-gray-600">Conception Rate</div>
              </div>
              <div className="rounded-xl bg-[#FAF6ED] p-3 text-center">
                <div className="text-lg font-black text-[#A37835]">100%</div>
                <div className="text-[11px] font-semibold text-gray-600">Verified Lineage</div>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#E8D7B8]">
            <img
              src={provenGeneticsImg}
              alt={current.title}
              className="h-72 w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* 4-Slide Banner Carousel from hihello-iota.vercel.app (sc1..sc4) */}
      <section className="mx-auto max-w-7xl px-4 pb-10 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl border border-[#E8D7B8] bg-[#FAF6ED] shadow-md">
          <img
            src={carouselImages[slideIdx % carouselImages.length]}
            alt={`Holstein Dairy Excellence Slide ${slideIdx + 1}`}
            className="h-64 w-full object-cover sm:h-80"
          />
          <button
            type="button"
            onClick={() => setSlideIdx((i) => (i - 1 + carouselImages.length) % carouselImages.length)}
            aria-label="Previous Slide"
            className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 text-gray-900 shadow"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setSlideIdx((i) => (i + 1) % carouselImages.length)}
            aria-label="Next Slide"
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 text-gray-900 shadow"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-8 grid gap-6 md:grid-cols-3">
          {[
            { title: 'High Milk Production', desc: 'Genetically calibrated dairy cattle achieving sustained peak lactation curves.', icon: Award },
            { title: 'Excellent Fertility', desc: 'Balanced trace mineral & reproductive protocols supporting timely conception.', icon: Dna },
            { title: 'Strong Adaptability', desc: 'Resilient herd management across Punjab, Haryana, and North Indian climates.', icon: ShieldCheck },
          ].map((h) => {
            const Icon = h.icon;
            return (
              <div key={h.title} className="rounded-2xl border border-[#E8D7B8] bg-[#FAF6ED] p-6">
                <Icon className="mb-3 h-6 w-6 text-[#A37835]" />
                <h3 className="text-lg font-bold text-[#111827]">{h.title}</h3>
                <p className="mt-1.5 text-sm text-gray-600">{h.desc}</p>
              </div>
            );
          })}
        </div>

        <h2 className="mb-6 text-2xl font-extrabold text-[#111827]">Our Solutions</h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              num: '01',
              title: 'Farm Management',
              desc: 'RFID animal registry, herd segmentation, and lactation monitoring.',
              icon: Tractor,
              img: breedMeta.solutionImages?.farm || 'https://images.unsplash.com/photo-1500595046743-cd271d694d30?auto=format&fit=crop&w=1200&q=80',
            },
            {
              num: '02',
              title: 'Veterinary Care',
              desc: 'Health records, mastitis prevention, vaccinations, and follow-ups.',
              icon: Stethoscope,
              img: breedMeta.solutionImages?.vet || 'https://hihello-iota.vercel.app/images/solutions/veterinary-care.jpg',
            },
            {
              num: '03',
              title: 'Breeding Management',
              desc: 'Pedigree tracking, AI scheduling, and calving outcome analytics.',
              icon: Dna,
              img: breedMeta.solutionImages?.breeding || 'https://hihello-iota.vercel.app/images/solutions/breeding-management.png',
            },
            {
              num: '04',
              title: 'Dealer Management',
              desc: 'Authorized distributor network, credit tracking, and direct fulfillment.',
              icon: Users,
              img: breedMeta.solutionImages?.dealer || 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1200&q=80',
            },
          ].map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.num} className="overflow-hidden rounded-2xl border border-[#E8D7B8] bg-white shadow-sm">
                <img src={s.img} alt={s.title} className="h-36 w-full object-cover" />
                <div className="p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-2xl font-black text-[#E2B86B]">{s.num}</span>
                    <Icon className="h-5 w-5 text-[#A37835]" />
                  </div>
                  <h3 className="mt-3 text-base font-bold text-[#111827]">{s.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-gray-600">{s.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-10 flex items-center justify-between rounded-2xl border border-[#E8D7B8] bg-[#FAF6ED] p-6">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-6 w-6 text-[#A37835]" />
            <span className="text-sm font-bold text-[#111827]">
              Ready to elevate your dairy farm productivity with Holstein Nutrition?
            </span>
          </div>
          <Link href="/products" className="rounded-xl bg-[#A37835] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#7A561E]">
            Browse Feeds →
          </Link>
        </div>
      </section>
    </div>
  );
}

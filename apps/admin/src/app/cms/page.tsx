'use client';

import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Edit2,
  ExternalLink,
  Eye,
  EyeOff,
  Layers,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import {
  CMS_IMAGE_GUIDES,
  CMS_SECTION_KEYS,
  ImageDisplayMode,
  ImageFocalPosition,
} from '@holstein/constants';
import type { CmsSectionDTO, TestimonialDTO } from '@holstein/shared-types';
import { adminApiClient } from '@/lib/api';
import { ImageUploadField } from '@/components/ImageUploadField';
import { RichTextEditor } from '@/components/RichTextEditor';

interface SectionItemDraft {
  title: string;
  subtitle?: string;
  desc?: string;
  value?: string;
  label?: string;
  imageUrl?: string;
  href?: string;
  isEnabled?: boolean;
}

interface HeroBannerSlideDraft {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  imageUrl: string;
  mobileImageUrl: string;
  imageFit: ImageDisplayMode;
  imagePosition: ImageFocalPosition;
  ctaText: string;
  ctaLink: string;
  isActive: boolean;
}

const SECTION_DESCRIPTIONS: Record<string, { summary: string; location: string }> = {
  HERO_BANNER: {
    summary: 'Manage up to 4 rotating Homepage Hero Banners (images, text, CTAs, order & visibility) and quick-action cards.',
    location: 'Homepage Top Hero Banner & 4 Quick Cards',
  },
  WHY_CHOOSE_HOLSTEIN: {
    summary: 'Manage the 3-pillar Holistic Dairy Care showcase cards.',
    location: 'Homepage — Why Vets & Farmers Choose Holstein',
  },
  ABOUT_HOLSTEIN: {
    summary: 'Edit company overview narrative, primary image, and the dedicated /about subpage header banner.',
    location: 'Homepage — Who We Are + /about Page',
  },
  ANIMAL_HEALTH: {
    summary: 'Animal Health pillar copy and imagery.',
    location: 'Homepage — Pillar Card Fallback',
  },
  BREEDING_EXCELLENCE: {
    summary: 'Breeding & Pedigree section copy and /breed banner.',
    location: 'Homepage Pillar + /breed Page',
  },
  DAIRY_INTELLIGENCE: {
    summary: 'Dairy Intelligence analytics pillar copy and imagery.',
    location: 'Homepage Pillar Card',
  },
  NUTRITIOUS_FEED: {
    summary: 'Manage large clickable carousel cards, thumbnails, and /nutritious-feed program details.',
    location: 'Homepage Carousel + /nutritious-feed Page',
  },
  PRODUCT_GALLERY: {
    summary: 'Showcase multiple product packaging photos across the homepage gallery grid.',
    location: 'Homepage — Holstein Product Gallery',
  },
  HOLSTEIN_DIFFERENCE: {
    summary: 'Manage the Holstein Difference graphic banner and expandable breed-standard cards.',
    location: 'Homepage — The Holstein Difference Band',
  },
  FEATURED_PRODUCTS: {
    summary: 'Customize heading, subtitle, and button linking to Featured Products.',
    location: 'Homepage — Featured Products Header',
  },
  PRODUCT_BENEFITS: {
    summary: 'Manage the 4 trust & value-proposition cards shown below Featured Products.',
    location: 'Homepage — Trust & Benefits Strip',
  },
  PARTNER_FARMS: {
    summary: 'Spotlight partner commercial dairy farms with photos and descriptions.',
    location: 'Homepage — Partner Farms Spotlight',
  },
  REGISTERED_ANIMALS: {
    summary: 'Highlight registered pedigree cattle statistics and showcase items.',
    location: 'Homepage — Registered Animals Spotlight',
  },
  COMPANY_STATISTICS: {
    summary: 'Manage headline impact numbers (Partner Farms, Animals, Years of Excellence).',
    location: 'Homepage — Company Statistics Row',
  },
  DEALERSHIP_ENQUIRY: {
    summary: 'Configure distributorship callout heading, rich text, and action links.',
    location: 'Homepage Bottom Band + /dealer-enquiry',
  },
  TESTIMONIALS: {
    summary: 'Customize the heading & intro text above Farmer & Veterinary Video Testimonials.',
    location: 'Homepage — Testimonials Header (manage videos in Testimonials tab)',
  },
  CONTACT_AND_FOOTER: {
    summary: 'Footer company address, support contacts, and links.',
    location: 'Website Footer + /contact Page',
  },
  NAVIGATION: {
    summary: 'Storefront navigation labels and announcement metadata.',
    location: 'Website Header Navigation',
  },
  SEO_SETTINGS: {
    summary: 'Configure default page title and meta descriptions.',
    location: 'Search Engine Metadata',
  },
  POLICIES: {
    summary: 'Manage privacy, shipping, and refund policies via rich text.',
    location: '/policies Page',
  },
};

function getGuideKeyForSection(sectionKey: string): string {
  switch (sectionKey) {
    case 'HERO_BANNER':
      return 'HERO_BANNER';
    case 'HOLSTEIN_DIFFERENCE':
      return 'HOLSTEIN_DIFFERENCE';
    case 'PRODUCT_GALLERY':
      return 'PRODUCT_GALLERY';
    case 'NUTRITIOUS_FEED':
      return 'NUTRITIOUS_FEED';
    case 'PARTNER_FARMS':
    case 'REGISTERED_ANIMALS':
      return 'PARTNER_FARM';
    default:
      return 'SECTION_WIDE_BANNER';
  }
}

const createEmptySlide = (idx: number): HeroBannerSlideDraft => ({
  id: `hero-slide-${Date.now()}-${idx}`,
  title: `Homepage Banner ${idx}`,
  subtitle: 'HOLSTEIN NUTRITION',
  description: '',
  imageUrl: '',
  mobileImageUrl: '',
  imageFit: 'CONTAIN',
  imagePosition: 'center',
  ctaText: 'Shop Products',
  ctaLink: '/products',
  isActive: true,
});

const EMPTY_TESTIMONIAL = {
  authorName: '',
  authorRole: 'Dairy Farmer',
  location: '',
  rating: 5,
  quote: '',
  videoUrl: '',
  avatarUrl: '',
  sortOrder: 1,
  isFeatured: true,
  isActive: true,
};

export default function AdminCmsPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'SECTIONS' | 'TESTIMONIALS'>('SECTIONS');
  const [selectedKey, setSelectedKey] = useState<(typeof CMS_SECTION_KEYS)[number]>('HERO_BANNER');
  const [sectionFilter, setSectionFilter] = useState('');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const [sectionForm, setSectionForm] = useState({
    title: '',
    subtitle: '',
    body: '',
    ctaLabel: '',
    ctaHref: '',
    imageUrl: '',
    imageFit: 'CONTAIN' as ImageDisplayMode,
    imagePosition: 'center' as ImageFocalPosition,
    images: [] as string[],
    items: [] as SectionItemDraft[],
    heroBanners: [] as HeroBannerSlideDraft[],
    heroBannerUrl: '',
    badge: '',
    secondaryCtaLabel: '',
    secondaryCtaHref: '',
    isPublished: true,
  });

  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [editingTestimonialId, setEditingTestimonialId] = useState<string | null>(null);
  const [testimonialForm, setTestimonialForm] = useState(EMPTY_TESTIMONIAL);
  const [deleteTestimonialTarget, setDeleteTestimonialTarget] = useState<TestimonialDTO | null>(null);

  const { data: sections = [] } = useQuery({
    queryKey: ['admin-cms-sections'],
    queryFn: async () => (await adminApiClient.cms.getSections()).data,
  });

  const { data: legacyBanners = [] } = useQuery({
    queryKey: ['admin-banners'],
    queryFn: async () => (await adminApiClient.cms.getBanners()).data,
  });

  const { data: testimonials = [] } = useQuery({
    queryKey: ['admin-testimonials'],
    queryFn: async () => (await adminApiClient.cms.getTestimonials()).data,
  });

  const populateSectionForm = (key: (typeof CMS_SECTION_KEYS)[number], list: CmsSectionDTO[]) => {
    const existing = list.find((s) => s.sectionKey === key);
    const meta = (existing?.metadata || {}) as Record<string, unknown>;
    const rawItems = Array.isArray(existing?.items) ? existing.items : [];
    const normalizedItems: SectionItemDraft[] = rawItems.map((it) => {
      const rec = it as Record<string, unknown>;
      return {
        title: String(rec.title || rec.label || rec.name || ''),
        subtitle: rec.subtitle ? String(rec.subtitle) : '',
        desc: rec.desc ? String(rec.desc) : rec.description ? String(rec.description) : '',
        value: rec.value ? String(rec.value) : '',
        label: rec.label ? String(rec.label) : '',
        imageUrl: rec.imageUrl ? String(rec.imageUrl) : '',
        href: rec.href ? String(rec.href) : '',
        isEnabled: rec.isEnabled !== false,
      };
    });

    const metaQuickCards = Array.isArray(meta.quickCards) ? meta.quickCards : [];
    const effectiveItems =
      key === 'HERO_BANNER' && normalizedItems.length === 0 && metaQuickCards.length > 0
        ? metaQuickCards.map((c) => {
            const rec = c as Record<string, unknown>;
            return {
              title: String(rec.title || ''),
              desc: rec.desc ? String(rec.desc) : '',
              href: rec.href ? String(rec.href) : '',
              imageUrl: rec.imageUrl ? String(rec.imageUrl) : '',
              isEnabled: rec.isEnabled !== false,
            };
          })
        : normalizedItems;

    // Load 4-banner hero slides directly inside HERO_BANNER Page Section
    let resolvedHeroSlides: HeroBannerSlideDraft[] = [];
    if (key === 'HERO_BANNER') {
      const savedSlides = Array.isArray(meta.heroBanners) ? meta.heroBanners : [];
      if (savedSlides.length > 0) {
        resolvedHeroSlides = savedSlides.slice(0, 4).map((raw, idx) => {
          const s = raw as Record<string, unknown>;
          return {
            id: String(s.id || `slide-${idx + 1}`),
            title: String(s.title || ''),
            subtitle: String(s.subtitle || ''),
            description: String(s.description || ''),
            imageUrl: String(s.imageUrl || ''),
            mobileImageUrl: String(s.mobileImageUrl || ''),
            imageFit: s.imageFit === 'COVER' ? 'COVER' : 'CONTAIN',
            imagePosition: (typeof s.imagePosition === 'string' ? s.imagePosition : 'center') as ImageFocalPosition,
            ctaText: String(s.ctaText || ''),
            ctaLink: String(s.ctaLink || '/products'),
            isActive: s.isActive !== false,
          };
        });
      } else {
        const activeLegacy = legacyBanners
          .filter((b) => b.placement === 'HERO')
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .slice(0, 4);

        const primarySlide: HeroBannerSlideDraft = {
          id: 'hero-primary',
          title: existing?.title || 'Feed The Future — Precision Dairy Nutrition',
          subtitle: String(meta.badge || 'MMC GROUP SISTER CONCERN • EST. 2001'),
          description: existing?.subtitle || '',
          imageUrl: existing?.imageUrl || 'https://hihello-iota.vercel.app/hb1.png',
          mobileImageUrl: '',
          imageFit: 'CONTAIN',
          imagePosition: 'center',
          ctaText: existing?.ctaLabel || 'Explore Holstein India',
          ctaLink: existing?.ctaHref || '/about',
          isActive: true,
        };

        const legacySlides: HeroBannerSlideDraft[] = activeLegacy
          .filter((lb) => lb.imageUrl !== primarySlide.imageUrl)
          .map((lb) => ({
            id: lb._id,
            title: lb.title,
            subtitle: lb.subtitle || '',
            description: lb.description || '',
            imageUrl: lb.imageUrl,
            mobileImageUrl: lb.mobileImageUrl || '',
            imageFit: lb.imageFit === 'COVER' ? 'COVER' : 'CONTAIN',
            imagePosition: (lb.imagePosition || 'center') as ImageFocalPosition,
            ctaText: lb.ctaText || 'Shop Products',
            ctaLink: lb.ctaLink || '/products',
            isActive: lb.isActive !== false,
          }));

        resolvedHeroSlides = [primarySlide, ...legacySlides].slice(0, 4);
      }
    }

    const existingImages = Array.isArray(existing?.images)
      ? existing.images.map(String).filter(Boolean)
      : existing?.imageUrl
        ? [existing.imageUrl]
        : [];

    const defaultGuide = CMS_IMAGE_GUIDES[getGuideKeyForSection(key)];

    setSectionForm({
      title: existing?.title || key.replace(/_/g, ' '),
      subtitle: existing?.subtitle || '',
      body: existing?.body || '',
      ctaLabel: existing?.ctaLabel || '',
      ctaHref: existing?.ctaHref || '',
      imageUrl: existing?.imageUrl || '',
      imageFit:
        meta.imageFit === 'CONTAIN' || meta.imageFit === 'COVER'
          ? (meta.imageFit as ImageDisplayMode)
          : defaultGuide.defaultFit,
      imagePosition:
        typeof meta.imagePosition === 'string'
          ? (meta.imagePosition as ImageFocalPosition)
          : 'center',
      images: existingImages,
      items: effectiveItems,
      heroBanners: resolvedHeroSlides,
      heroBannerUrl: typeof meta.heroBannerUrl === 'string' ? meta.heroBannerUrl : '',
      badge: typeof meta.badge === 'string' ? meta.badge : '',
      secondaryCtaLabel: typeof meta.secondaryCtaLabel === 'string' ? meta.secondaryCtaLabel : '',
      secondaryCtaHref: typeof meta.secondaryCtaHref === 'string' ? meta.secondaryCtaHref : '',
      isPublished: existing ? existing.isPublished !== false : true,
    });
    setActiveSlideIdx(0);
    setHasUnsavedChanges(false);
  };

  useEffect(() => {
    populateSectionForm(selectedKey, sections);
  }, [selectedKey, sections, legacyBanners]);

  const updateSectionForm = (updater: (prev: typeof sectionForm) => typeof sectionForm) => {
    setSectionForm(updater);
    setHasUnsavedChanges(true);
  };

  const uploadSingleImage = async (file: File, folder = 'holstein-cms'): Promise<string> => {
    const res = await adminApiClient.cms.uploadImage(file, folder);
    return res.data.secure_url;
  };

  const handleMultiGalleryUpload = async (files: FileList) => {
    setUploadingTarget('SECTION_GALLERY');
    setFeedback(null);
    try {
      const urls: string[] = [];
      for (const file of Array.from(files)) {
        const url = await uploadSingleImage(file, 'holstein-sections');
        urls.push(url);
      }
      updateSectionForm((prev) => ({
        ...prev,
        imageUrl: prev.imageUrl || urls[0] || '',
        images: [...prev.images, ...urls],
      }));
      setFeedback({ type: 'success', text: `${urls.length} image(s) uploaded. Click Publish Changes to go live.` });
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Upload failed' });
    } finally {
      setUploadingTarget(null);
    }
  };

  const saveSectionMutation = useMutation({
    mutationFn: () => {
      const existing = sections.find((s) => s.sectionKey === selectedKey);
      const existingMeta = { ...((existing?.metadata as Record<string, unknown>) || {}) };

      if (sectionForm.heroBannerUrl.trim()) {
        existingMeta.heroBannerUrl = sectionForm.heroBannerUrl.trim();
      } else {
        delete existingMeta.heroBannerUrl;
      }

      existingMeta.imageFit = sectionForm.imageFit;
      existingMeta.imagePosition = sectionForm.imagePosition;

      let primaryImageUrl = sectionForm.imageUrl.trim() || sectionForm.images[0] || '';
      let primaryTitle = sectionForm.title.trim() || selectedKey.replace(/_/g, ' ');
      let primarySubtitle = sectionForm.subtitle.trim() || undefined;

      if (selectedKey === 'HERO_BANNER') {
        if (sectionForm.badge.trim()) existingMeta.badge = sectionForm.badge.trim();
        if (sectionForm.secondaryCtaLabel.trim()) existingMeta.secondaryCtaLabel = sectionForm.secondaryCtaLabel.trim();
        if (sectionForm.secondaryCtaHref.trim()) existingMeta.secondaryCtaHref = sectionForm.secondaryCtaHref.trim();
        existingMeta.quickCards = sectionForm.items;
        existingMeta.heroBanners = sectionForm.heroBanners.slice(0, 4);

        const firstActiveHero =
          sectionForm.heroBanners.find((b) => b.isActive && b.imageUrl.trim()) || sectionForm.heroBanners[0];
        if (firstActiveHero) {
          if (firstActiveHero.imageUrl.trim()) primaryImageUrl = firstActiveHero.imageUrl.trim();
          if (firstActiveHero.title.trim()) primaryTitle = firstActiveHero.title.trim();
          if (firstActiveHero.subtitle.trim()) primarySubtitle = firstActiveHero.subtitle.trim();
        }
      }

      const cleanImages = sectionForm.images.map((u) => u.trim()).filter(Boolean);

      return adminApiClient.cms.upsertSection({
        sectionKey: selectedKey,
        title: primaryTitle,
        subtitle: primarySubtitle,
        body: sectionForm.body || undefined,
        ctaLabel: sectionForm.ctaLabel.trim() || undefined,
        ctaHref: sectionForm.ctaHref.trim() || undefined,
        imageUrl: primaryImageUrl,
        images: cleanImages,
        items: sectionForm.items,
        metadata: existingMeta,
        isPublished: sectionForm.isPublished,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-cms-sections'] });
      setHasUnsavedChanges(false);
      setFeedback({ type: 'success', text: `"${selectedKey.replace(/_/g, ' ')}" saved and published to the website.` });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message || 'Failed to save CMS section' });
    },
  });

  const saveTestimonialMutation = useMutation({
    mutationFn: () => {
      const payload = {
        ...testimonialForm,
        rating: Number(testimonialForm.rating) || 5,
        sortOrder: Number(testimonialForm.sortOrder) || 0,
        videoUrl: testimonialForm.videoUrl.trim() || undefined,
        avatarUrl: testimonialForm.avatarUrl.trim() || undefined,
      };
      if (editingTestimonialId) {
        return adminApiClient.cms.updateTestimonial(editingTestimonialId, payload);
      }
      return adminApiClient.cms.createTestimonial(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-testimonials'] });
      setEditingTestimonialId(null);
      setTestimonialForm(EMPTY_TESTIMONIAL);
      setFeedback({ type: 'success', text: 'Testimonial saved successfully.' });
    },
    onError: (err: Error) => setFeedback({ type: 'error', text: err.message || 'Failed to save testimonial' }),
  });

  const toggleTestimonialMutation = useMutation({
    mutationFn: (item: TestimonialDTO) =>
      adminApiClient.cms.updateTestimonial(item._id, { isActive: !item.isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-testimonials'] }),
  });

  const deleteTestimonialMutation = useMutation({
    mutationFn: (id: string) => adminApiClient.cms.deleteTestimonial(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-testimonials'] });
      setDeleteTestimonialTarget(null);
      setFeedback({ type: 'success', text: 'Testimonial deleted.' });
    },
  });

  const filteredSectionKeys = CMS_SECTION_KEYS.filter((k) =>
    k.toLowerCase().includes(sectionFilter.trim().toLowerCase().replace(/\s+/g, '_')),
  );

  const moveItem = (index: number, direction: -1 | 1) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= sectionForm.items.length) return;
    const copy = [...sectionForm.items];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, moved);
    updateSectionForm((prev) => ({ ...prev, items: copy }));
  };

  const moveHeroSlide = (index: number, direction: -1 | 1) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= sectionForm.heroBanners.length) return;
    const copy = [...sectionForm.heroBanners];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, moved);
    updateSectionForm((prev) => ({ ...prev, heroBanners: copy }));
    setActiveSlideIdx(nextIdx);
  };

  const sectionGuideKey = getGuideKeyForSection(selectedKey);
  const sectionMetaInfo = SECTION_DESCRIPTIONS[selectedKey] || {
    summary: 'Manage content and imagery for this website section.',
    location: 'Holstein Website',
  };
  const currentHeroSlide = sectionForm.heroBanners[activeSlideIdx] || sectionForm.heroBanners[0];

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Website CMS</h1>
          <p className="text-xs text-gray-600 dark:text-slate-400">
            Select a page section on the left to edit headings, up to 4 hero banners, rich copy, images, and testimonials.
          </p>
        </div>

        {/* Clean 2-Tab Navigation (No duplicate Hero & Promo Banners tab) */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('SECTIONS')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
              activeTab === 'SECTIONS'
                ? 'bg-gradient-to-r from-[#C89F4E] to-[#AC8134] text-white shadow-sm'
                : 'border border-[#E6DEC8] bg-white text-gray-700 hover:bg-[#F5EEDB] dark:border-[#242E38] dark:bg-[#141A20] dark:text-slate-200 dark:hover:bg-white/10'
            }`}
          >
            <Layers className="h-3.5 w-3.5" /> Page Sections ({CMS_SECTION_KEYS.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('TESTIMONIALS')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
              activeTab === 'TESTIMONIALS'
                ? 'bg-gradient-to-r from-[#C89F4E] to-[#AC8134] text-white shadow-sm'
                : 'border border-[#E6DEC8] bg-white text-gray-700 hover:bg-[#F5EEDB] dark:border-[#242E38] dark:bg-[#141A20] dark:text-slate-200 dark:hover:bg-white/10'
            }`}
          >
            <Video className="h-3.5 w-3.5" /> Testimonials ({testimonials.length})
          </button>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DEC8] bg-white px-4 py-2 text-xs font-bold text-[#8D682B] hover:bg-[#FAF8F3] dark:border-[#242E38] dark:bg-[#141A20] dark:text-[#E5BD6B]"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Preview Website
          </a>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'border-green-200 bg-green-50 text-green-800 dark:border-green-800/50 dark:bg-green-950/30 dark:text-green-200'
              : 'border-red-200 bg-red-50 text-red-700 dark:border-red-800/50 dark:bg-red-950/30 dark:text-red-200'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="ml-4 opacity-70 hover:opacity-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 1: PAGE SECTIONS (MANAGES HERO 4-BANNERS + ALL 20 SECTIONS)        */}
      {/* ===================================================================== */}
      {activeTab === 'SECTIONS' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Section Navigator */}
          <div className="lg:col-span-4 xl:col-span-3">
            <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-gray-900 dark:text-white">Website Sections</h2>
                <span className="rounded-full bg-[#FDF3DB] px-2 py-0.5 text-[10px] font-bold text-[#8F6828] dark:bg-white/10 dark:text-[#E5BD6B]">
                  {filteredSectionKeys.length}
                </span>
              </div>

              <input
                type="search"
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                placeholder="Search section..."
                className="mb-3 w-full rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 text-xs outline-none focus:border-[#A57C36] dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-100"
              />

              {/* Mobile Section Dropdown */}
              <div className="mb-2 lg:hidden">
                <select
                  aria-label="Select Website Section"
                  value={selectedKey}
                  onChange={(e) => setSelectedKey(e.target.value as (typeof CMS_SECTION_KEYS)[number])}
                  className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 text-xs font-semibold dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-100"
                >
                  {filteredSectionKeys.map((key) => (
                    <option key={key} value={key}>
                      {key.replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>
              </div>

              <div className="hidden max-h-[680px] space-y-1 overflow-y-auto pr-1 lg:block">
                {filteredSectionKeys.map((key) => {
                  const isActive = selectedKey === key;
                  const savedDoc = sections.find((s) => s.sectionKey === key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setSelectedKey(key);
                        setFeedback(null);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                        isActive
                          ? 'bg-gradient-to-r from-[#C89F4E] to-[#A67C36] text-white shadow-sm'
                          : 'text-gray-700 hover:bg-[#EFE7D4] hover:text-gray-900 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white'
                      }`}
                    >
                      <span className="truncate">{key.replace(/_/g, ' ')}</span>
                      <span
                        className={`ml-2 h-2 w-2 shrink-0 rounded-full ${
                          savedDoc?.isPublished === false
                            ? 'bg-amber-400'
                            : isActive
                              ? 'bg-white'
                              : 'bg-green-500/70'
                        }`}
                        title={savedDoc?.isPublished === false ? 'Draft / Hidden' : 'Published'}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Guided Form Area */}
          <div className="space-y-5 rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20] lg:col-span-8 xl:col-span-9">
            {/* Section Header + Status Pills + Save Toolbar */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFE9D8] pb-4 dark:border-[#242E38]">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#A57C36] dark:text-[#E5BD6B]" />
                  <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                    {selectedKey.replace(/_/g, ' ')}
                  </h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      hasUnsavedChanges
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200'
                        : 'bg-green-50 text-green-700 dark:bg-green-500/20 dark:text-green-300'
                    }`}
                  >
                    {hasUnsavedChanges ? 'Unsaved Changes' : 'All Changes Saved'}
                  </span>
                </div>
                <p className="text-xs text-gray-500 dark:text-slate-400">{sectionMetaInfo.summary}</p>
                <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#FAF8F3] px-2.5 py-1 text-[11px] font-semibold text-[#8D682B] dark:bg-[#192028] dark:text-[#E5BD6B]">
                  Appears on: {sectionMetaInfo.location}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 text-xs font-semibold text-gray-800 dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={sectionForm.isPublished}
                    onChange={(e) =>
                      updateSectionForm((p) => ({ ...p, isPublished: e.target.checked }))
                    }
                    className="rounded border-gray-300"
                  />
                  {sectionForm.isPublished ? 'Published' : 'Hidden (Draft)'}
                </label>

                {hasUnsavedChanges && (
                  <button
                    type="button"
                    onClick={() => populateSectionForm(selectedKey, sections)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#E6DEC8] px-3 py-2 font-semibold text-gray-600 hover:bg-[#FAF8F3] dark:border-[#2D3844] dark:text-slate-300"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reset
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => saveSectionMutation.mutate()}
                  disabled={saveSectionMutation.isPending || Boolean(uploadingTarget)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5B32] px-4 py-2 font-bold text-white shadow-sm hover:bg-[#174826] disabled:opacity-50"
                >
                  <Check className="h-4 w-4" />
                  {saveSectionMutation.isPending ? 'Saving...' : 'Save & Publish'}
                </button>
              </div>
            </div>

            {/* SPECIAL GROUP FOR HERO_BANNER: MANAGE UP TO 4 HOMEPAGE HERO BANNERS */}
            {selectedKey === 'HERO_BANNER' && (
              <div className="space-y-4 rounded-2xl border border-[#C89F4E]/40 bg-[#FAF8F3]/60 p-4 dark:border-[#2D3844] dark:bg-[#192028]/70">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                      1. Homepage Hero Carousel Banners ({sectionForm.heroBanners.length} / 4)
                    </h3>
                    <p className="text-[11px] text-gray-500 dark:text-slate-400">
                      Configure up to 4 active rotating homepage banners. If only 1 banner is active, it displays statically without arrows.
                    </p>
                  </div>
                  {sectionForm.heroBanners.length < 4 && (
                    <button
                      type="button"
                      onClick={() => {
                        const nextIdx = sectionForm.heroBanners.length;
                        updateSectionForm((p) => ({
                          ...p,
                          heroBanners: [...p.heroBanners, createEmptySlide(nextIdx + 1)],
                        }));
                        setActiveSlideIdx(nextIdx);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#A57C36] px-3.5 py-2 font-bold text-white hover:bg-[#8E682B]"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Hero Banner ({sectionForm.heroBanners.length}/4)
                    </button>
                  )}
                </div>

                {/* Slide Selector Tabs (Banner 1..4) */}
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {sectionForm.heroBanners.map((slide, idx) => (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => setActiveSlideIdx(idx)}
                      className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 text-left transition ${
                        idx === activeSlideIdx
                          ? 'border-[#A57C36] bg-[#FDF3DB] text-gray-900 shadow-sm dark:border-[#C89F4E] dark:bg-[#2A2316] dark:text-white'
                          : 'border-[#E6DEC8] bg-white text-gray-700 hover:bg-[#FAF8F3] dark:border-[#2D3844] dark:bg-[#141A20] dark:text-slate-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase text-[#A57C36]">
                          Banner #{idx + 1} • {slide.isActive ? 'Active' : 'Hidden'}
                        </div>
                        <div className="truncate text-xs font-semibold">
                          {slide.title || 'Untitled Banner'}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>

                {currentHeroSlide && (
                  <div className="space-y-4 rounded-xl border border-[#E6DEC8] bg-white p-4 dark:border-[#2D3844] dark:bg-[#141A20]">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE9D8] pb-3 dark:border-[#242E38]">
                      <div className="font-bold text-gray-900 dark:text-white">
                        Editing Hero Banner #{activeSlideIdx + 1}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E6DEC8] px-2.5 py-1 text-[11px] font-semibold dark:border-[#2D3844]">
                          <input
                            type="checkbox"
                            checked={currentHeroSlide.isActive}
                            onChange={(e) => {
                              const next = [...sectionForm.heroBanners];
                              next[activeSlideIdx] = { ...next[activeSlideIdx], isActive: e.target.checked };
                              updateSectionForm((p) => ({ ...p, heroBanners: next }));
                            }}
                          />
                          Active on Website
                        </label>
                        <button
                          type="button"
                          title="Move Banner Earlier"
                          onClick={() => moveHeroSlide(activeSlideIdx, -1)}
                          disabled={activeSlideIdx === 0}
                          className="rounded-lg border border-[#E6DEC8] p-1.5 disabled:opacity-30 dark:border-[#2D3844]"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Move Banner Later"
                          onClick={() => moveHeroSlide(activeSlideIdx, 1)}
                          disabled={activeSlideIdx === sectionForm.heroBanners.length - 1}
                          className="rounded-lg border border-[#E6DEC8] p-1.5 disabled:opacity-30 dark:border-[#2D3844]"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        {sectionForm.heroBanners.length > 1 && (
                          <button
                            type="button"
                            title="Delete Banner Slot"
                            onClick={() => {
                              const next = sectionForm.heroBanners.filter((_, i) => i !== activeSlideIdx);
                              updateSectionForm((p) => ({ ...p, heroBanners: next }));
                              setActiveSlideIdx(0);
                            }}
                            className="rounded-lg bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block font-semibold">
                          Banner Heading <span className="text-red-500">*</span>
                        </label>
                        <input
                          value={currentHeroSlide.title}
                          onChange={(e) => {
                            const next = [...sectionForm.heroBanners];
                            next[activeSlideIdx] = { ...next[activeSlideIdx], title: e.target.value };
                            updateSectionForm((p) => ({ ...p, heroBanners: next }));
                          }}
                          className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold">
                          Subtitle / Badge Text <span className="font-normal text-gray-400">(Optional)</span>
                        </label>
                        <input
                          value={currentHeroSlide.subtitle}
                          onChange={(e) => {
                            const next = [...sectionForm.heroBanners];
                            next[activeSlideIdx] = { ...next[activeSlideIdx], subtitle: e.target.value };
                            updateSectionForm((p) => ({ ...p, heroBanners: next }));
                          }}
                          className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block font-semibold">
                          Supporting Description <span className="font-normal text-gray-400">(Optional)</span>
                        </label>
                        <textarea
                          rows={2}
                          value={currentHeroSlide.description}
                          onChange={(e) => {
                            const next = [...sectionForm.heroBanners];
                            next[activeSlideIdx] = { ...next[activeSlideIdx], description: e.target.value };
                            updateSectionForm((p) => ({ ...p, heroBanners: next }));
                          }}
                          className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold">CTA Button Text</label>
                        <input
                          value={currentHeroSlide.ctaText}
                          onChange={(e) => {
                            const next = [...sectionForm.heroBanners];
                            next[activeSlideIdx] = { ...next[activeSlideIdx], ctaText: e.target.value };
                            updateSectionForm((p) => ({ ...p, heroBanners: next }));
                          }}
                          className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold">CTA Destination URL</label>
                        <input
                          value={currentHeroSlide.ctaLink}
                          onChange={(e) => {
                            const next = [...sectionForm.heroBanners];
                            next[activeSlideIdx] = { ...next[activeSlideIdx], ctaLink: e.target.value };
                            updateSectionForm((p) => ({ ...p, heroBanners: next }));
                          }}
                          className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                        />
                      </div>
                    </div>

                    <ImageUploadField
                      label={`Hero Banner #${activeSlideIdx + 1} Desktop Image`}
                      required
                      value={currentHeroSlide.imageUrl}
                      onChange={(url) => {
                        const next = [...sectionForm.heroBanners];
                        next[activeSlideIdx] = { ...next[activeSlideIdx], imageUrl: url };
                        updateSectionForm((p) => ({ ...p, heroBanners: next }));
                      }}
                      guideKey="HERO_BANNER"
                      folder="holstein-banners"
                      imageFit={currentHeroSlide.imageFit}
                      onImageFitChange={(fit) => {
                        const next = [...sectionForm.heroBanners];
                        next[activeSlideIdx] = { ...next[activeSlideIdx], imageFit: fit };
                        updateSectionForm((p) => ({ ...p, heroBanners: next }));
                      }}
                      imagePosition={currentHeroSlide.imagePosition}
                      onImagePositionChange={(pos) => {
                        const next = [...sectionForm.heroBanners];
                        next[activeSlideIdx] = { ...next[activeSlideIdx], imagePosition: pos };
                        updateSectionForm((p) => ({ ...p, heroBanners: next }));
                      }}
                    />

                    <div>
                      <label className="mb-1 block font-semibold text-gray-600 dark:text-slate-300">
                        Optional Separate Mobile Image URL{' '}
                        <span className="font-normal text-gray-400">(uses Desktop image cleanly if blank)</span>
                      </label>
                      <input
                        placeholder="https://... (optional tall/compact banner for phones)"
                        value={currentHeroSlide.mobileImageUrl}
                        onChange={(e) => {
                          const next = [...sectionForm.heroBanners];
                          next[activeSlideIdx] = { ...next[activeSlideIdx], mobileImageUrl: e.target.value };
                          updateSectionForm((p) => ({ ...p, heroBanners: next }));
                        }}
                        className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* GROUP: SECTION HEADINGS & CALL-TO-ACTION */}
            <div className="space-y-4 rounded-2xl border border-[#E6DEC8] bg-[#FAF8F3]/40 p-4 dark:border-[#242E38] dark:bg-[#192028]/40">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                {selectedKey === 'HERO_BANNER' ? '2. Default Fallback Title & Secondary CTA' : '1. Section Title & Call-To-Action'}
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                    Section Heading <span className="text-red-500">*</span>
                  </label>
                  <input
                    value={sectionForm.title}
                    onChange={(e) => updateSectionForm((p) => ({ ...p, title: e.target.value }))}
                    className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                    Subtitle / Eyebrow Label <span className="font-normal text-gray-400">(Optional)</span>
                  </label>
                  <input
                    value={sectionForm.subtitle}
                    onChange={(e) => updateSectionForm((p) => ({ ...p, subtitle: e.target.value }))}
                    className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                    Primary CTA Button Text <span className="font-normal text-gray-400">(Optional)</span>
                  </label>
                  <input
                    placeholder="e.g. Explore Holstein India"
                    value={sectionForm.ctaLabel}
                    onChange={(e) => updateSectionForm((p) => ({ ...p, ctaLabel: e.target.value }))}
                    className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                    Primary CTA Link <span className="font-normal text-gray-400">(Optional)</span>
                  </label>
                  <input
                    placeholder="e.g. /products or /nutritious-feed"
                    value={sectionForm.ctaHref}
                    onChange={(e) => updateSectionForm((p) => ({ ...p, ctaHref: e.target.value }))}
                    className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                  />
                </div>
              </div>

              {selectedKey === 'HERO_BANNER' && (
                <div className="grid gap-4 border-t border-[#EFE9D8] pt-3 dark:border-[#242E38] sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block font-semibold">Hero Badge Text</label>
                    <input
                      value={sectionForm.badge}
                      onChange={(e) => updateSectionForm((p) => ({ ...p, badge: e.target.value }))}
                      placeholder="MMC GROUP • EST. 2001"
                      className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Secondary CTA Text</label>
                    <input
                      value={sectionForm.secondaryCtaLabel}
                      onChange={(e) => updateSectionForm((p) => ({ ...p, secondaryCtaLabel: e.target.value }))}
                      placeholder="Shop Products →"
                      className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Secondary CTA Link</label>
                    <input
                      value={sectionForm.secondaryCtaHref}
                      onChange={(e) => updateSectionForm((p) => ({ ...p, secondaryCtaHref: e.target.value }))}
                      placeholder="/products"
                      className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* GROUP: RICH TEXT DESCRIPTION */}
            <div className="space-y-2 rounded-2xl border border-[#E6DEC8] bg-[#FAF8F3]/40 p-4 dark:border-[#242E38] dark:bg-[#192028]/40">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                {selectedKey === 'HERO_BANNER' ? '3. Section Rich Text Copy' : '2. Section Rich Text Copy'}{' '}
                <span className="text-xs font-normal text-gray-400">(Optional)</span>
              </h3>
              <RichTextEditor
                value={sectionForm.body}
                onChange={(html) => updateSectionForm((p) => ({ ...p, body: html }))}
                placeholder="Write rich formatted section description..."
              />
            </div>

            {/* GROUP: IMAGES (Skipped duplicating primary Hero image input when managing slides above) */}
            {selectedKey !== 'HERO_BANNER' && (
              <div className="space-y-4">
                <ImageUploadField
                  label="3. Primary Section Image / Banner"
                  value={sectionForm.imageUrl}
                  onChange={(url) => updateSectionForm((p) => ({ ...p, imageUrl: url }))}
                  guideKey={sectionGuideKey}
                  folder="holstein-sections"
                  imageFit={sectionForm.imageFit}
                  onImageFitChange={(fit) => updateSectionForm((p) => ({ ...p, imageFit: fit }))}
                  imagePosition={sectionForm.imagePosition}
                  onImagePositionChange={(pos) => updateSectionForm((p) => ({ ...p, imagePosition: pos }))}
                />

                <ImageUploadField
                  label="Subpage Dedicated Header Banner (for /about, /breed, /nutritious-feed)"
                  value={sectionForm.heroBannerUrl}
                  onChange={(url) => updateSectionForm((p) => ({ ...p, heroBannerUrl: url }))}
                  guideKey="SECTION_WIDE_BANNER"
                  folder="holstein-subpages"
                />
              </div>
            )}

            {/* GROUP: MULTI-IMAGE GALLERY */}
            <div className="space-y-3 rounded-2xl border border-[#E6DEC8] bg-[#FAF8F3]/60 p-4 dark:border-[#242E38] dark:bg-[#192028]/60">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-gray-800 dark:text-slate-100">
                    Section Multi-Image Gallery ({sectionForm.images.length})
                  </div>
                  <div className="text-[11px] text-gray-500 dark:text-slate-400">
                    Recommended: {CMS_IMAGE_GUIDES.PRODUCT_GALLERY.recommendedDimensions} (
                    {CMS_IMAGE_GUIDES.PRODUCT_GALLERY.aspectRatio}) • JPG, PNG, WebP up to 5 MB.
                  </div>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#A57C36] px-3.5 py-2 font-bold text-white shadow-sm hover:bg-[#8E682B]">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingTarget === 'SECTION_GALLERY' ? 'Uploading...' : 'Add Gallery Images'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    multiple
                    className="hidden"
                    disabled={uploadingTarget === 'SECTION_GALLERY'}
                    onChange={(e) => {
                      if (e.target.files?.length) handleMultiGalleryUpload(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              {sectionForm.images.length > 0 && (
                <div className="grid gap-3 pt-2 sm:grid-cols-2 md:grid-cols-3">
                  {sectionForm.images.map((imgUrl, idx) => (
                    <div
                      key={`${imgUrl}-${idx}`}
                      className="overflow-hidden rounded-xl border border-[#E6DEC8] bg-white p-2 dark:border-[#2D3844] dark:bg-[#141A20]"
                    >
                      <img
                        src={imgUrl}
                        alt={`Section asset ${idx + 1}`}
                        className="aspect-[4/3] w-full rounded-lg object-cover"
                      />
                      <div className="mt-2 flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => updateSectionForm((p) => ({ ...p, imageUrl: imgUrl }))}
                          className={`rounded-lg px-2 py-1 text-[10px] font-bold ${
                            sectionForm.imageUrl === imgUrl
                              ? 'bg-[#1E5B32] text-white'
                              : 'bg-[#FAF8F3] text-gray-700 hover:bg-[#FDF3DB] dark:bg-white/10 dark:text-slate-200'
                          }`}
                        >
                          {sectionForm.imageUrl === imgUrl ? 'Primary' : 'Set Primary'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateSectionForm((p) => ({
                              ...p,
                              images: p.images.filter((_, i) => i !== idx),
                            }))
                          }
                          title="Remove image"
                          className="rounded-lg p-1 text-red-600 hover:bg-red-50 dark:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* GROUP: DYNAMIC CARDS BUILDER */}
            <div className="space-y-3 rounded-2xl border border-[#E6DEC8] bg-[#FAF8F3]/60 p-4 dark:border-[#242E38] dark:bg-[#192028]/60">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-gray-800 dark:text-slate-100">
                    {selectedKey === 'HERO_BANNER' ? '4. Hero Quick-Action Solution Cards' : '4. Section Cards / Carousel Items'}{' '}
                    ({sectionForm.items.length})
                  </div>
                  <div className="text-[11px] text-gray-500 dark:text-slate-400">
                    Card Thumbnail Guide:{' '}
                    {(CMS_IMAGE_GUIDES[sectionGuideKey] || CMS_IMAGE_GUIDES.NUTRITIOUS_FEED).recommendedDimensions} (
                    {(CMS_IMAGE_GUIDES[sectionGuideKey] || CMS_IMAGE_GUIDES.NUTRITIOUS_FEED).aspectRatio}) • JPG, PNG, WebP max 5 MB.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateSectionForm((p) => ({
                      ...p,
                      items: [
                        ...p.items,
                        {
                          title: '',
                          subtitle: '',
                          desc: '',
                          imageUrl: '',
                          href: selectedKey === 'NUTRITIOUS_FEED' ? '/nutritious-feed' : '',
                          isEnabled: true,
                        },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5B32] px-3.5 py-2 font-bold text-white shadow-sm hover:bg-[#174826]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Card
                </button>
              </div>

              {sectionForm.items.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#E6DEC8] py-5 text-center text-xs text-gray-500 dark:border-[#2D3844] dark:text-slate-400">
                  No custom cards in this section yet. Click &ldquo;Add Card&rdquo; to attach dynamic items.
                </p>
              ) : (
                <div className="space-y-3">
                  {sectionForm.items.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-[#E6DEC8] bg-white p-3.5 dark:border-[#2D3844] dark:bg-[#141A20]"
                    >
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#A57C36] dark:text-[#E5BD6B]">
                          Card #{idx + 1}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <label className="mr-2 inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold">
                            <input
                              type="checkbox"
                              checked={item.isEnabled !== false}
                              onChange={(e) => {
                                const next = [...sectionForm.items];
                                next[idx] = { ...next[idx], isEnabled: e.target.checked };
                                updateSectionForm((p) => ({ ...p, items: next }));
                              }}
                            />
                            Visible
                          </label>
                          <button
                            type="button"
                            title="Move Up"
                            onClick={() => moveItem(idx, -1)}
                            disabled={idx === 0}
                            className="rounded-lg border border-[#E6DEC8] p-1 disabled:opacity-30 dark:border-[#2D3844]"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Move Down"
                            onClick={() => moveItem(idx, 1)}
                            disabled={idx === sectionForm.items.length - 1}
                            className="rounded-lg border border-[#E6DEC8] p-1 disabled:opacity-30 dark:border-[#2D3844]"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Remove Card"
                            onClick={() =>
                              updateSectionForm((p) => ({
                                ...p,
                                items: p.items.filter((_, i) => i !== idx),
                              }))
                            }
                            className="rounded-lg bg-red-50 p-1 text-red-600 hover:bg-red-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <input
                          placeholder="Card Title / Stat Label *"
                          value={item.title || ''}
                          onChange={(e) => {
                            const next = [...sectionForm.items];
                            next[idx] = { ...next[idx], title: e.target.value };
                            updateSectionForm((p) => ({ ...p, items: next }));
                          }}
                          className="rounded-xl border border-[#E6DEC8] px-3 py-2"
                        />
                        <input
                          placeholder="Subtitle or Stat Value (Optional)"
                          value={item.subtitle || item.value || ''}
                          onChange={(e) => {
                            const next = [...sectionForm.items];
                            next[idx] = { ...next[idx], subtitle: e.target.value, value: e.target.value };
                            updateSectionForm((p) => ({ ...p, items: next }));
                          }}
                          className="rounded-xl border border-[#E6DEC8] px-3 py-2"
                        />
                        <input
                          placeholder="Link URL (e.g. /nutritious-feed)"
                          value={item.href || ''}
                          onChange={(e) => {
                            const next = [...sectionForm.items];
                            next[idx] = { ...next[idx], href: e.target.value };
                            updateSectionForm((p) => ({ ...p, items: next }));
                          }}
                          className="rounded-xl border border-[#E6DEC8] px-3 py-2"
                        />
                        <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
                          <input
                            placeholder="Card Image URL (Optional)"
                            value={item.imageUrl || ''}
                            onChange={(e) => {
                              const next = [...sectionForm.items];
                              next[idx] = { ...next[idx], imageUrl: e.target.value };
                              updateSectionForm((p) => ({ ...p, items: next }));
                            }}
                            className="flex-1 rounded-xl border border-[#E6DEC8] px-3 py-2"
                          />
                          <label className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#A57C36] px-3 py-2 font-semibold text-[#A57C36] hover:bg-[#FDF3DB]">
                            <Upload className="h-3.5 w-3.5" />
                            Upload
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                setUploadingTarget(`ITEM_${idx}`);
                                try {
                                  const url = await uploadSingleImage(file, 'holstein-cards');
                                  const next = [...sectionForm.items];
                                  next[idx] = { ...next[idx], imageUrl: url };
                                  updateSectionForm((p) => ({ ...p, items: next }));
                                } finally {
                                  setUploadingTarget(null);
                                  e.target.value = '';
                                }
                              }}
                            />
                          </label>
                          {item.imageUrl && (
                            <img
                              src={item.imageUrl}
                              alt={item.title || 'Card'}
                              className="h-9 w-12 shrink-0 rounded-lg border object-cover"
                            />
                          )}
                        </div>
                        <textarea
                          rows={2}
                          placeholder="Card Description / Supporting Copy"
                          value={item.desc || ''}
                          onChange={(e) => {
                            const next = [...sectionForm.items];
                            next[idx] = { ...next[idx], desc: e.target.value };
                            updateSectionForm((p) => ({ ...p, items: next }));
                          }}
                          className="rounded-xl border border-[#E6DEC8] px-3 py-2 sm:col-span-2 lg:col-span-3"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              {hasUnsavedChanges && (
                <button
                  type="button"
                  onClick={() => populateSectionForm(selectedKey, sections)}
                  className="rounded-xl border border-[#E6DEC8] px-4 py-2.5 text-xs font-semibold text-gray-600 hover:bg-[#FAF8F3] dark:border-[#2D3844] dark:text-slate-300"
                >
                  Cancel Changes
                </button>
              )}
              <button
                type="button"
                onClick={() => saveSectionMutation.mutate()}
                disabled={saveSectionMutation.isPending || Boolean(uploadingTarget)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1E5B32] px-6 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#174826] disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                {saveSectionMutation.isPending ? 'Publishing...' : 'Publish Section Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: FARMER & VETERINARY VIDEO TESTIMONIALS MANAGER                  */}
      {/* ===================================================================== */}
      {activeTab === 'TESTIMONIALS' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="h-fit space-y-3 rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20] lg:col-span-5">
            <h2 className="text-base font-bold text-gray-900 dark:text-white">
              {editingTestimonialId ? 'Edit Testimonial' : 'Add Farmer / Vet Testimonial'}
            </h2>
            <div>
              <label className="mb-1 block font-semibold">
                Video Title / Speaker Name <span className="text-red-500">*</span>
              </label>
              <input
                placeholder="e.g. Success Story of Dairy Farmer Mr. Simranjeet Singh"
                value={testimonialForm.authorName}
                onChange={(e) => setTestimonialForm((p) => ({ ...p, authorName: e.target.value }))}
                className="w-full rounded-xl border px-3 py-2"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-semibold">
                  Role <span className="text-red-500">*</span>
                </label>
                <input
                  placeholder="Dairy Farmer"
                  value={testimonialForm.authorRole}
                  onChange={(e) => setTestimonialForm((p) => ({ ...p, authorRole: e.target.value }))}
                  className="w-full rounded-xl border px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Location</label>
                <input
                  placeholder="Ludhiana, Punjab"
                  value={testimonialForm.location}
                  onChange={(e) => setTestimonialForm((p) => ({ ...p, location: e.target.value }))}
                  className="w-full rounded-xl border px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Display Order</label>
                <input
                  type="number"
                  value={testimonialForm.sortOrder}
                  onChange={(e) => setTestimonialForm((p) => ({ ...p, sortOrder: Number(e.target.value) }))}
                  className="w-full rounded-xl border px-3 py-2"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block font-semibold">YouTube or MP4 Video URL</label>
              <input
                placeholder="https://youtu.be/..."
                value={testimonialForm.videoUrl}
                onChange={(e) => setTestimonialForm((p) => ({ ...p, videoUrl: e.target.value }))}
                className="w-full rounded-xl border px-3 py-2"
              />
            </div>
            <ImageUploadField
              label="Video Thumbnail Image"
              value={testimonialForm.avatarUrl}
              onChange={(url) => setTestimonialForm((p) => ({ ...p, avatarUrl: url }))}
              guideKey="TESTIMONIAL_THUMBNAIL"
              folder="holstein-testimonials"
            />
            <div>
              <label className="mb-1 block font-semibold">Video Description / Quote</label>
              <textarea
                rows={2}
                placeholder="Short story summary shown with testimonial..."
                value={testimonialForm.quote}
                onChange={(e) => setTestimonialForm((p) => ({ ...p, quote: e.target.value }))}
                className="w-full rounded-xl border px-3 py-2"
              />
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex cursor-pointer items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={testimonialForm.isFeatured}
                  onChange={(e) => setTestimonialForm((p) => ({ ...p, isFeatured: e.target.checked }))}
                />
                Featured Story
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={testimonialForm.isActive}
                  onChange={(e) => setTestimonialForm((p) => ({ ...p, isActive: e.target.checked }))}
                />
                Published
              </label>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => saveTestimonialMutation.mutate()}
                disabled={!testimonialForm.authorName.trim() || saveTestimonialMutation.isPending}
                className="flex-1 rounded-xl bg-[#1E5B32] py-2.5 font-bold text-white disabled:opacity-50"
              >
                {saveTestimonialMutation.isPending
                  ? 'Saving...'
                  : editingTestimonialId
                    ? 'Update Testimonial'
                    : 'Create Testimonial'}
              </button>
              {editingTestimonialId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTestimonialId(null);
                    setTestimonialForm(EMPTY_TESTIMONIAL);
                  }}
                  className="rounded-xl border px-4 py-2.5 font-semibold"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>

          <div className="space-y-3 lg:col-span-7">
            {deleteTestimonialTarget && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs">
                <span className="font-bold text-red-800">
                  Delete testimonial &ldquo;{deleteTestimonialTarget.authorName}&rdquo;?
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => deleteTestimonialMutation.mutate(deleteTestimonialTarget._id)}
                    className="rounded-xl bg-red-700 px-3 py-1.5 font-bold text-white"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTestimonialTarget(null)}
                    className="rounded-xl border bg-white px-3 py-1.5 font-semibold text-gray-700"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {testimonials.map((t) => (
              <div
                key={t._id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6DEC8] bg-white p-4 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[#FDF3DB] px-2 py-0.5 text-[10px] font-bold text-[#8F6828]">
                      Order #{t.sortOrder ?? 0}
                    </span>
                    <span className="text-sm font-bold text-gray-900 dark:text-white">{t.authorName}</span>
                    <span className="text-gray-500">
                      • {t.authorRole}
                      {t.location ? ` (${t.location})` : ''}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                        t.isActive ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {t.isActive ? 'Active' : 'Hidden'}
                    </span>
                  </div>
                  {t.quote && <p className="mt-1 line-clamp-2 text-gray-600 dark:text-slate-300">{t.quote}</p>}
                  {t.videoUrl && <div className="mt-1 truncate text-[11px] text-[#A57C36]">{t.videoUrl}</div>}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    title={t.isActive ? 'Hide Testimonial' : 'Show Testimonial'}
                    onClick={() => toggleTestimonialMutation.mutate(t)}
                    className="rounded-lg border p-1.5 hover:bg-[#FAF8F3]"
                  >
                    {t.isActive ? <Eye className="h-3.5 w-3.5 text-green-600" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    title="Edit Testimonial"
                    onClick={() => {
                      setEditingTestimonialId(t._id);
                      setTestimonialForm({
                        authorName: t.authorName,
                        authorRole: t.authorRole,
                        location: t.location || '',
                        rating: t.rating || 5,
                        quote: t.quote || '',
                        videoUrl: t.videoUrl || '',
                        avatarUrl: t.avatarUrl || '',
                        sortOrder: t.sortOrder ?? 0,
                        isFeatured: t.isFeatured,
                        isActive: t.isActive,
                      });
                    }}
                    className="rounded-lg bg-[#FDF3DB] p-1.5 text-[#8F6828]"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Delete Testimonial"
                    onClick={() => setDeleteTestimonialTarget(t)}
                    className="rounded-lg bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

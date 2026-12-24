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
  FileText,
  Globe,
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
import {
  getCmsCardFieldErrors,
  getCmsCardRuleSpec,
  validateCmsSectionForm,
  validateTestimonialForm,
} from '@/lib/validation';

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

type SectionKey = (typeof CMS_SECTION_KEYS)[number];

interface CmsPageSectionEntry {
  key: SectionKey;
  label: string;
  summary: string;
  previewPath: string;
}

interface CmsPageGroup {
  pageId: string;
  pageLabel: string;
  pagePath: string;
  sections: CmsPageSectionEntry[];
}

const CMS_PAGE_GROUPS: CmsPageGroup[] = [
  {
    pageId: 'homepage',
    pageLabel: 'Homepage',
    pagePath: '/',
    sections: [
      {
        key: 'HERO_BANNER',
        label: 'Homepage Hero Banner',
        summary: 'Configure up to 4 active rotating homepage banners (images, headings, CTAs, order) & 4 quick-action solution cards.',
        previewPath: '/',
      },
      {
        key: 'ABOUT_HOLSTEIN',
        label: 'Who We Are',
        summary: 'Homepage "Who We Are — Building the Future of Dairy in India" split section narrative & image.',
        previewPath: '/',
      },
      {
        key: 'WHY_CHOOSE_HOLSTEIN',
        label: 'Why Vets & Farmers Choose Holstein',
        summary: 'Holistic Dairy Care 3-pillar cards (Animal Health, Breeding Excellence, Dairy Intelligence).',
        previewPath: '/',
      },
      {
        key: 'NUTRITIOUS_FEED',
        label: 'Nutritious Feed – Healthy Cattle',
        summary: 'Moving circular card carousel headings, circular feed images, titles, descriptions & destination links.',
        previewPath: '/',
      },
      {
        key: 'TESTIMONIALS',
        label: 'Farmer & Veterinary Video Testimonials',
        summary: 'Edit section heading & intro copy above testimonials (manage individual video items in the Testimonials tab).',
        previewPath: '/',
      },
      {
        key: 'HOLSTEIN_DIFFERENCE',
        label: 'The Holstein Difference',
        summary: 'Interactive breed-standard cards and the Holstein Difference showcase banner.',
        previewPath: '/',
      },
      {
        key: 'FEATURED_PRODUCTS',
        label: 'Featured Products & Feeds',
        summary: 'Heading, eyebrow label, and View Full Catalogue button for homepage product showcase.',
        previewPath: '/',
      },
      {
        key: 'PRODUCT_GALLERY',
        label: 'Holstein Product Gallery',
        summary: 'Multi-image feed showcase grid displayed below Featured Products.',
        previewPath: '/',
      },
      {
        key: 'PRODUCT_BENEFITS',
        label: 'Why Farmers Trust Holstein',
        summary: '4 trust & delivery benefit badges (Direct Farm Delivery, Quality Assured, Packaging, Support).',
        previewPath: '/',
      },
      {
        key: 'PARTNER_FARMS',
        label: 'Partner Dairy Farms',
        summary: 'Optional spotlight cards showcasing partner commercial dairy farms.',
        previewPath: '/',
      },
      {
        key: 'REGISTERED_ANIMALS',
        label: 'Registered Pedigree Animals',
        summary: 'Optional spotlight cards showcasing registered high-yielding cattle benchmarks.',
        previewPath: '/',
      },
      {
        key: 'COMPANY_STATISTICS',
        label: 'Company Statistics',
        summary: 'Key metric counters (200+ Partner Farms, 50,000+ Registered Animals, 10+ Years Excellence).',
        previewPath: '/',
      },
      {
        key: 'DEALERSHIP_ENQUIRY',
        label: 'Partner with Holstein India (Dealership)',
        summary: 'Homepage Distributorship & Dealership CTA band.',
        previewPath: '/',
      },
    ],
  },
  {
    pageId: 'about',
    pageLabel: 'About Us',
    pagePath: '/about',
    sections: [
      {
        key: 'ABOUT_HOLSTEIN',
        label: 'About Holstein India & Mission/Vision',
        summary: 'Edit About Us hero banner, narrative, Mission, Vision, and Future Dairy in India imagery.',
        previewPath: '/about',
      },
    ],
  },
  {
    pageId: 'services',
    pageLabel: 'Our Services',
    pagePath: '/breed',
    sections: [
      {
        key: 'BREEDING_EXCELLENCE',
        label: 'Breeding Excellence & Services Banner',
        summary: 'Configure Our Services page header banner, proven genetics visuals, and breeding pillar copy.',
        previewPath: '/breed',
      },
      {
        key: 'ANIMAL_HEALTH',
        label: 'Animal Health',
        summary: 'Manage Animal Health pillar narrative and healthcare imagery.',
        previewPath: '/breed',
      },
      {
        key: 'DAIRY_INTELLIGENCE',
        label: 'Dairy Intelligence',
        summary: 'Manage Dairy Intelligence, ration balancing, and herd analytics content.',
        previewPath: '/breed',
      },
    ],
  },
  {
    pageId: 'products',
    pageLabel: 'Products & Feed',
    pagePath: '/products',
    sections: [
      {
        key: 'FEATURED_PRODUCTS',
        label: 'Featured Products Header & Intro',
        summary: 'Configure storefront catalog headings and featured product messaging.',
        previewPath: '/products',
      },
      {
        key: 'NUTRITIOUS_FEED',
        label: 'Nutritious Feed Programs Page',
        summary: 'Dedicated /nutritious-feed banner, rich overview copy, gallery & feed stages.',
        previewPath: '/nutritious-feed',
      },
      {
        key: 'PRODUCT_GALLERY',
        label: 'Holstein Product Gallery',
        summary: 'Manage multiple product showcase gallery photos.',
        previewPath: '/products',
      },
    ],
  },
  {
    pageId: 'contact',
    pageLabel: 'Contact & Footer',
    pagePath: '/contact',
    sections: [
      {
        key: 'DEALERSHIP_ENQUIRY',
        label: 'Dealership & Enquiry Callout',
        summary: 'Distributorship application banner text and call-to-action link.',
        previewPath: '/dealer-enquiry',
      },
      {
        key: 'CONTACT_AND_FOOTER',
        label: 'Contact Us & Website Footer',
        summary: 'Corporate & Kapurthala addresses, helpline, email, and footer metadata.',
        previewPath: '/contact',
      },
    ],
  },
  {
    pageId: 'global',
    pageLabel: 'Navigation, SEO & Policies',
    pagePath: '/policies',
    sections: [
      {
        key: 'NAVIGATION',
        label: 'Website Navigation Settings',
        summary: 'Topbar announcement and navigation metadata.',
        previewPath: '/',
      },
      {
        key: 'SEO_SETTINGS',
        label: 'SEO & Meta Tags',
        summary: 'Default search engine title, description, and metadata.',
        previewPath: '/',
      },
      {
        key: 'POLICIES',
        label: 'Policies (Privacy, Shipping & Terms)',
        summary: 'Customer policy details managed via formatted rich text.',
        previewPath: '/policies',
      },
    ],
  },
];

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
  const [selectedPageId, setSelectedPageId] = useState<string>('homepage');
  const [selectedKey, setSelectedKey] = useState<SectionKey>('HERO_BANNER');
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
    missionImageUrl: '',
    visionImageUrl: '',
    futureImageUrl: '',
    badge: '',
    secondaryCtaLabel: '',
    secondaryCtaHref: '',
    isPublished: true,
  });

  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);
  const [cardValidationActive, setCardValidationActive] = useState(false);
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

  const currentPageGroup =
    CMS_PAGE_GROUPS.find((g) => g.pageId === selectedPageId) || CMS_PAGE_GROUPS[0];
  const currentSectionEntry =
    currentPageGroup.sections.find((s) => s.key === selectedKey) ||
    CMS_PAGE_GROUPS.flatMap((g) => g.sections).find((s) => s.key === selectedKey);

  const populateSectionForm = (key: SectionKey, list: CmsSectionDTO[]) => {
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
      title: existing?.title || currentSectionEntry?.label || key.replace(/_/g, ' '),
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
      missionImageUrl: typeof meta.missionImageUrl === 'string' ? meta.missionImageUrl : '',
      visionImageUrl: typeof meta.visionImageUrl === 'string' ? meta.visionImageUrl : '',
      futureImageUrl: typeof meta.futureImageUrl === 'string' ? meta.futureImageUrl : '',
      badge: typeof meta.badge === 'string' ? meta.badge : '',
      secondaryCtaLabel: typeof meta.secondaryCtaLabel === 'string' ? meta.secondaryCtaLabel : '',
      secondaryCtaHref: typeof meta.secondaryCtaHref === 'string' ? meta.secondaryCtaHref : '',
      isPublished: existing ? existing.isPublished !== false : true,
    });
    setActiveSlideIdx(0);
    setCardValidationActive(false);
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
      setCardValidationActive(true);
      validateCmsSectionForm({
        selectedKey,
        title: sectionForm.title,
        subtitle: sectionForm.subtitle,
        body: sectionForm.body,
        ctaLabel: sectionForm.ctaLabel,
        ctaHref: sectionForm.ctaHref,
        imageUrl: sectionForm.imageUrl,
        images: sectionForm.images,
        heroBannerUrl: sectionForm.heroBannerUrl,
        missionImageUrl: sectionForm.missionImageUrl,
        visionImageUrl: sectionForm.visionImageUrl,
        futureImageUrl: sectionForm.futureImageUrl,
        badge: sectionForm.badge,
        secondaryCtaLabel: sectionForm.secondaryCtaLabel,
        secondaryCtaHref: sectionForm.secondaryCtaHref,
        heroBanners: sectionForm.heroBanners,
        items: sectionForm.items,
      });

      const existing = sections.find((s) => s.sectionKey === selectedKey);
      const existingMeta = { ...((existing?.metadata as Record<string, unknown>) || {}) };

      if (sectionForm.heroBannerUrl.trim()) {
        existingMeta.heroBannerUrl = sectionForm.heroBannerUrl.trim();
      } else {
        delete existingMeta.heroBannerUrl;
      }

      if (selectedKey === 'ABOUT_HOLSTEIN') {
        if (sectionForm.missionImageUrl.trim()) existingMeta.missionImageUrl = sectionForm.missionImageUrl.trim();
        if (sectionForm.visionImageUrl.trim()) existingMeta.visionImageUrl = sectionForm.visionImageUrl.trim();
        if (sectionForm.futureImageUrl.trim()) existingMeta.futureImageUrl = sectionForm.futureImageUrl.trim();
      }

      existingMeta.imageFit = sectionForm.imageFit;
      existingMeta.imagePosition = sectionForm.imagePosition;

      let primaryImageUrl = sectionForm.imageUrl.trim() || sectionForm.images[0] || '';
      let primaryTitle = sectionForm.title.trim() || selectedKey.replace(/_/g, ' ');
      let primarySubtitle = sectionForm.subtitle.trim();

      if (selectedKey === 'HERO_BANNER') {
        existingMeta.badge = sectionForm.badge.trim();
        existingMeta.secondaryCtaLabel = sectionForm.secondaryCtaLabel.trim();
        existingMeta.secondaryCtaHref = sectionForm.secondaryCtaHref.trim();
        existingMeta.quickCards = sectionForm.items;
        existingMeta.heroBanners = sectionForm.heroBanners.slice(0, 4);
        existingMeta.heroSlidesCustomized = true;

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
        body: sectionForm.body,
        ctaLabel: sectionForm.ctaLabel.trim(),
        ctaHref: sectionForm.ctaHref.trim(),
        imageUrl: primaryImageUrl,
        images: cleanImages,
        items: sectionForm.items,
        metadata: existingMeta,
        isPublished: sectionForm.isPublished,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-cms-sections'] });
      setCardValidationActive(false);
      setHasUnsavedChanges(false);
      setFeedback({
        type: 'success',
        text: `"${currentSectionEntry?.label || selectedKey}" published cleanly to ${currentPageGroup.pageLabel}.`,
      });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message || 'Failed to save section' });
    },
  });

  const saveTestimonialMutation = useMutation({
    mutationFn: () => {
      validateTestimonialForm(testimonialForm);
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

  const visiblePageSections = currentPageGroup.sections.filter((sec) =>
    sec.label.toLowerCase().includes(sectionFilter.trim().toLowerCase()),
  );

  const sectionGuideKey = getGuideKeyForSection(selectedKey);
  const currentHeroSlide = sectionForm.heroBanners[activeSlideIdx] || sectionForm.heroBanners[0];

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Page-Wise Website CMS
          </h1>
          <p className="text-xs text-gray-600 dark:text-slate-400">
            Choose a website page, pick any section matching the website heading, and update content or images live.
          </p>
        </div>

        {/* Clean 2-Tab Switch (Page Sections vs Testimonials; zero separate Hero & Promo Banners tab) */}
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
            <Layers className="h-3.5 w-3.5" /> Page Sections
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
      {/* TAB 1: PAGE-WISE WEBSITE CMS                                          */}
      {/* ===================================================================== */}
      {activeTab === 'SECTIONS' && (
        <div className="space-y-5">
          {/* Website Page Selector Pills */}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E6DEC8] bg-white p-3 shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
            <span className="inline-flex items-center gap-1.5 px-2 text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">
              <Globe className="h-3.5 w-3.5 text-[#A57C36]" /> Website Page:
            </span>
            {CMS_PAGE_GROUPS.map((group) => {
              const active = group.pageId === selectedPageId;
              return (
                <button
                  key={group.pageId}
                  type="button"
                  onClick={() => {
                    setSelectedPageId(group.pageId);
                    setSectionFilter('');
                    if (!group.sections.some((s) => s.key === selectedKey)) {
                      setSelectedKey(group.sections[0].key);
                    }
                  }}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? 'bg-[#1E5B32] text-white shadow-sm'
                      : 'bg-[#FAF8F3] text-gray-700 hover:bg-[#EFE7D4] dark:bg-[#192028] dark:text-slate-200 dark:hover:bg-white/10'
                  }`}
                >
                  {group.pageLabel} ({group.sections.length})
                </button>
              );
            })}
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Sidebar: Exact Matching Website Sections for Selected Page */}
            <div className="lg:col-span-4 xl:col-span-3">
              <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                    {currentPageGroup.pageLabel} Sections
                  </h2>
                  <span className="rounded-full bg-[#FDF3DB] px-2 py-0.5 text-[10px] font-bold text-[#8F6828] dark:bg-white/10 dark:text-[#E5BD6B]">
                    {visiblePageSections.length}
                  </span>
                </div>

                <input
                  type="search"
                  value={sectionFilter}
                  onChange={(e) => setSectionFilter(e.target.value)}
                  placeholder={`Search in ${currentPageGroup.pageLabel}...`}
                  className="mb-3 w-full rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 text-xs outline-none focus:border-[#A57C36] dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-100"
                />

                {/* Mobile Quick Selector */}
                <div className="mb-2 lg:hidden">
                  <select
                    aria-label="Select Website Section"
                    value={selectedKey}
                    onChange={(e) => setSelectedKey(e.target.value as SectionKey)}
                    className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 text-xs font-semibold dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-100"
                  >
                    {visiblePageSections.map((sec) => (
                      <option key={sec.key} value={sec.key}>
                        {sec.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="hidden max-h-[650px] space-y-1.5 overflow-y-auto pr-1 lg:block">
                  {visiblePageSections.map((sec) => {
                    const isActive = selectedKey === sec.key;
                    const savedDoc = sections.find((s) => s.sectionKey === sec.key);
                    return (
                      <button
                        key={sec.key}
                        type="button"
                        onClick={() => {
                          setSelectedKey(sec.key);
                          setFeedback(null);
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                          isActive
                            ? 'bg-gradient-to-r from-[#C89F4E] to-[#A67C36] text-white shadow-sm'
                            : 'text-gray-700 hover:bg-[#EFE7D4] hover:text-gray-900 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <FileText className="h-3.5 w-3.5 shrink-0 opacity-75" />
                          <span className="truncate">{sec.label}</span>
                        </span>
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            savedDoc?.isPublished === false
                              ? 'bg-amber-400'
                              : isActive
                                ? 'bg-white'
                                : 'bg-green-500/75'
                          }`}
                          title={savedDoc?.isPublished === false ? 'Hidden / Draft' : 'Published'}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Guided Editor Panel */}
            <div className="space-y-5 rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20] lg:col-span-8 xl:col-span-9">
              {/* Breadcrumb + Status + Primary Actions */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFE9D8] pb-4 dark:border-[#242E38]">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#A57C36] dark:text-[#E5BD6B]">
                    <span>{currentPageGroup.pageLabel}</span>
                    <span>→</span>
                    <span>{currentSectionEntry?.label || selectedKey.replace(/_/g, ' ')}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Sparkles className="h-4 w-4 text-[#A57C36] dark:text-[#E5BD6B]" />
                    <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                      {currentSectionEntry?.label || selectedKey.replace(/_/g, ' ')}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        hasUnsavedChanges
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200'
                          : 'bg-green-50 text-green-700 dark:bg-green-500/20 dark:text-green-300'
                      }`}
                    >
                      {hasUnsavedChanges ? 'Unsaved Changes' : 'Saved'}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-slate-400">
                    {currentSectionEntry?.summary}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={currentSectionEntry?.previewPath || currentPageGroup.pagePath}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 font-semibold text-[#8D682B] hover:bg-[#EFE7D4] dark:border-[#2D3844] dark:bg-[#192028] dark:text-[#E5BD6B]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> View on Site
                  </a>

                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 text-xs font-semibold text-gray-800 dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={sectionForm.isPublished}
                      onChange={(e) =>
                        updateSectionForm((p) => ({ ...p, isPublished: e.target.checked }))
                      }
                      className="rounded border-gray-300"
                    />
                    {sectionForm.isPublished ? 'Published' : 'Hidden'}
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

              {/* TESTIMONIALS LINK HELPER */}
              {selectedKey === 'TESTIMONIALS' && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C89F4E]/40 bg-[#FDF3DB]/50 p-4 dark:border-[#2D3844] dark:bg-[#192028]">
                  <div>
                    <div className="font-bold text-gray-900 dark:text-white">
                      Looking to add, edit, or reorder testimonial videos?
                    </div>
                    <div className="text-[11px] text-gray-600 dark:text-slate-300">
                      Use the fields below to edit the section heading & intro, or open the Testimonials Manager for video URLs and thumbnails.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('TESTIMONIALS')}
                    className="rounded-xl bg-[#A57C36] px-4 py-2 font-bold text-white"
                  >
                    Manage Testimonial Videos →
                  </button>
                </div>
              )}

              {/* HERO_BANNER 4-SLIDE MANAGER DIRECTLY INSIDE PAGE SECTIONS */}
              {selectedKey === 'HERO_BANNER' && (
                <div className="space-y-4 rounded-2xl border border-[#C89F4E]/40 bg-[#FAF8F3]/60 p-4 dark:border-[#2D3844] dark:bg-[#192028]/70">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                        1. Homepage Hero Carousel ({sectionForm.heroBanners.length} / 4 Banners)
                      </h3>
                      <p className="text-[11px] text-gray-500 dark:text-slate-400">
                        Manage up to 4 active slides inside Homepage Hero Banner. When only 1 banner is active, it displays statically.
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
                            Subtitle / Eyebrow Tag <span className="text-red-500">*</span>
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
                            Supporting Description <span className="text-red-500">*</span>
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
                          <label className="mb-1 block font-semibold">
                            CTA Button Text <span className="text-red-500">*</span>
                          </label>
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
                          <label className="mb-1 block font-semibold">
                            CTA Destination URL <span className="text-red-500">*</span>
                          </label>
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
                          Optional Mobile Banner Image URL{' '}
                          <span className="font-normal text-gray-400">(uses Desktop banner proportionally if blank)</span>
                        </label>
                        <input
                          placeholder="https://... (optional tall banner for mobile screens)"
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

              {/* GROUP: HEADING & CTA */}
              <div className="space-y-4 rounded-2xl border border-[#E6DEC8] bg-[#FAF8F3]/40 p-4 dark:border-[#242E38] dark:bg-[#192028]/40">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                  {selectedKey === 'HERO_BANNER' ? '2. Default Fallback Heading & Secondary CTA' : '1. Heading, Subtitle & Call-To-Action'}
                </h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                      Main Section Heading <span className="text-red-500">*</span>
                    </label>
                    <input
                      value={sectionForm.title}
                      onChange={(e) => updateSectionForm((p) => ({ ...p, title: e.target.value }))}
                      className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                      Section Eyebrow Label / Subtitle{' '}
                      <span className="font-normal text-gray-400">
                        (Shown above section title, e.g. HOLISTIC DAIRY CARE, BALANCED RATION PROGRAMS)
                      </span>
                    </label>
                    <input
                      value={sectionForm.subtitle}
                      onChange={(e) => updateSectionForm((p) => ({ ...p, subtitle: e.target.value }))}
                      placeholder="e.g. HOLISTIC DAIRY CARE"
                      className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                    />
                    {sectionForm.subtitle.trim() && (
                      <div className="mt-1.5 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#A37835] dark:text-[#E5BD6B]">
                        <span className="h-0.5 w-4 bg-[#C99C4D]" />
                        {sectionForm.subtitle}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                      CTA Button Text <span className="font-normal text-gray-400">(Optional)</span>
                    </label>
                    <input
                      placeholder="e.g. Explore About Us →"
                      value={sectionForm.ctaLabel}
                      onChange={(e) => updateSectionForm((p) => ({ ...p, ctaLabel: e.target.value }))}
                      className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                      CTA Destination Link <span className="font-normal text-gray-400">(Optional)</span>
                    </label>
                    <input
                      placeholder="e.g. /about or /products"
                      value={sectionForm.ctaHref}
                      onChange={(e) => updateSectionForm((p) => ({ ...p, ctaHref: e.target.value }))}
                      className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                    />
                  </div>
                </div>

                {selectedKey === 'HERO_BANNER' && (
                  <div className="grid gap-4 border-t border-[#EFE9D8] pt-3 dark:border-[#242E38] sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block font-semibold">Hero Eyebrow Badge</label>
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
                  {selectedKey === 'HERO_BANNER' ? '3. Rich Text Body Copy' : '2. Rich Text Body Copy'}{' '}
                  <span className="text-xs font-normal text-gray-400">(Optional)</span>
                </h3>
                <RichTextEditor
                  value={sectionForm.body}
                  onChange={(html) => updateSectionForm((p) => ({ ...p, body: html }))}
                  placeholder="Write formatted section description..."
                />
              </div>

              {/* GROUP: IMAGES */}
              {selectedKey !== 'HERO_BANNER' && (
                <div className="space-y-4">
                  <ImageUploadField
                    label={`3. Primary Image — ${currentSectionEntry?.label || selectedKey}`}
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
                    label="Subpage Top Header Banner (used on /about, /breed, /nutritious-feed)"
                    value={sectionForm.heroBannerUrl}
                    onChange={(url) => updateSectionForm((p) => ({ ...p, heroBannerUrl: url }))}
                    guideKey="SECTION_WIDE_BANNER"
                    folder="holstein-subpages"
                  />

                  {selectedKey === 'ABOUT_HOLSTEIN' && (
                    <div className="grid gap-4 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block font-semibold">Mission Card Image URL</label>
                        <input
                          value={sectionForm.missionImageUrl}
                          onChange={(e) => updateSectionForm((p) => ({ ...p, missionImageUrl: e.target.value }))}
                          placeholder="https://hihello-iota.vercel.app/m.png"
                          className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold">Vision Card Image URL</label>
                        <input
                          value={sectionForm.visionImageUrl}
                          onChange={(e) => updateSectionForm((p) => ({ ...p, visionImageUrl: e.target.value }))}
                          placeholder="https://hihello-iota.vercel.app/v.png"
                          className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold">Future of Dairy Image URL</label>
                        <input
                          value={sectionForm.futureImageUrl}
                          onChange={(e) => updateSectionForm((p) => ({ ...p, futureImageUrl: e.target.value }))}
                          placeholder="https://hihello-iota.vercel.app/a.png"
                          className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* GROUP: MULTI-IMAGE GALLERY */}
              <div className="space-y-3 rounded-2xl border border-[#E6DEC8] bg-[#FAF8F3]/60 p-4 dark:border-[#242E38] dark:bg-[#192028]/60">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-gray-800 dark:text-slate-100">
                      Section Image Gallery ({sectionForm.images.length})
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
              {(() => {
                const cardRules = getCmsCardRuleSpec(selectedKey);
                const handleAddCard = () => {
                  const firstInvalidIdx = sectionForm.items.findIndex((item) => {
                    const errs = getCmsCardFieldErrors(selectedKey, item);
                    return Object.values(errs).some(Boolean);
                  });
                  if (firstInvalidIdx !== -1) {
                    const errs = getCmsCardFieldErrors(
                      selectedKey,
                      sectionForm.items[firstInvalidIdx],
                    );
                    const msg =
                      errs.title ||
                      errs.subtitle ||
                      errs.href ||
                      errs.imageUrl ||
                      errs.desc ||
                      'Complete mandatory fields first.';
                    setCardValidationActive(true);
                    setFeedback({
                      type: 'error',
                      text: `Please complete Card #${firstInvalidIdx + 1} before adding another card (${msg})`,
                    });
                    return;
                  }
                  setCardValidationActive(false);
                  setFeedback(null);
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
                  }));
                };

                return (
                  <div className="space-y-3 rounded-2xl border border-[#E6DEC8] bg-[#FAF8F3]/60 p-4 dark:border-[#242E38] dark:bg-[#192028]/60">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-gray-800 dark:text-slate-100">
                          {selectedKey === 'HERO_BANNER'
                            ? '4. Hero Quick-Action Solution Cards'
                            : `4. ${currentSectionEntry?.label || 'Section'} Cards & Highlights`}{' '}
                          ({sectionForm.items.length})
                        </div>
                        <div className="text-[11px] text-gray-500 dark:text-slate-400">
                          Card Thumbnail Spec:{' '}
                          {(CMS_IMAGE_GUIDES[sectionGuideKey] || CMS_IMAGE_GUIDES.NUTRITIOUS_FEED).recommendedDimensions} (
                          {(CMS_IMAGE_GUIDES[sectionGuideKey] || CMS_IMAGE_GUIDES.NUTRITIOUS_FEED).aspectRatio}) • Fields marked{' '}
                          <span className="font-bold text-red-500">*</span> are mandatory.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleAddCard}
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
                        {sectionForm.items.map((item, idx) => {
                          const cardErrors = getCmsCardFieldErrors(selectedKey, item);
                          const isNewlyAddedEmpty =
                            !item.title?.trim() &&
                            !item.desc?.trim() &&
                            !item.imageUrl?.trim() &&
                            idx === sectionForm.items.length - 1;
                          const showErrors = cardValidationActive || isNewlyAddedEmpty;
                          const titleErr =
                            showErrors || (item.title || '').trim().length > 0
                              ? cardErrors.title
                              : undefined;
                          const subErr =
                            showErrors || (item.subtitle || item.value || '').trim().length > 0
                              ? cardErrors.subtitle
                              : undefined;
                          const hrefErr =
                            showErrors || (item.href || '').trim().length > 0
                              ? cardErrors.href
                              : undefined;
                          const imgErr =
                            showErrors || (item.imageUrl || '').trim().length > 0
                              ? cardErrors.imageUrl
                              : undefined;
                          const descErr =
                            showErrors || (item.desc || '').trim().length > 0
                              ? cardErrors.desc
                              : undefined;
                          const hasCardError = Boolean(titleErr || subErr || hrefErr || imgErr || descErr);

                          return (
                            <div
                              key={idx}
                              className={`rounded-xl border bg-white p-3.5 dark:bg-[#141A20] ${
                                hasCardError && cardValidationActive
                                  ? 'border-red-400 dark:border-red-500/60'
                                  : 'border-[#E6DEC8] dark:border-[#2D3844]'
                              }`}
                            >
                              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#A57C36] dark:text-[#E5BD6B]">
                                    Card #{idx + 1}
                                  </span>
                                  {hasCardError && cardValidationActive && (
                                    <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-600 dark:bg-red-500/15 dark:text-red-300">
                                      Mandatory fields missing
                                    </span>
                                  )}
                                </div>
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
                                <div>
                                  <label className="mb-1 block text-[11px] font-semibold text-gray-600 dark:text-slate-300">
                                    {selectedKey === 'COMPANY_STATISTICS' ? 'Stat Label' : 'Card Title'}{' '}
                                    {cardRules.titleRequired && <span className="text-red-500">*</span>}
                                  </label>
                                  <input
                                    placeholder={
                                      selectedKey === 'COMPANY_STATISTICS'
                                        ? 'e.g. PARTNER FARMS'
                                        : 'e.g. Animal Health'
                                    }
                                    value={item.title || ''}
                                    onChange={(e) => {
                                      const next = [...sectionForm.items];
                                      next[idx] = { ...next[idx], title: e.target.value };
                                      updateSectionForm((p) => ({ ...p, items: next }));
                                    }}
                                    className={`w-full rounded-xl border px-3 py-2 ${
                                      titleErr ? 'border-red-500' : 'border-[#E6DEC8] dark:border-[#2D3844]'
                                    }`}
                                  />
                                  {titleErr && <p className="mt-1 text-[10px] font-medium text-red-500">{titleErr}</p>}
                                </div>

                                <div>
                                  <label className="mb-1 block text-[11px] font-semibold text-gray-600 dark:text-slate-300">
                                    {selectedKey === 'COMPANY_STATISTICS' ? 'Stat Value' : 'Subtitle / Eyebrow'}{' '}
                                    {cardRules.subtitleRequired ? (
                                      <span className="text-red-500">*</span>
                                    ) : (
                                      <span className="font-normal text-gray-400">(Optional)</span>
                                    )}
                                  </label>
                                  <input
                                    placeholder={
                                      selectedKey === 'COMPANY_STATISTICS'
                                        ? 'e.g. 200+'
                                        : 'Short subtitle or metric'
                                    }
                                    value={item.subtitle || item.value || ''}
                                    onChange={(e) => {
                                      const next = [...sectionForm.items];
                                      next[idx] = {
                                        ...next[idx],
                                        subtitle: e.target.value,
                                        value: e.target.value,
                                      };
                                      updateSectionForm((p) => ({ ...p, items: next }));
                                    }}
                                    className={`w-full rounded-xl border px-3 py-2 ${
                                      subErr ? 'border-red-500' : 'border-[#E6DEC8] dark:border-[#2D3844]'
                                    }`}
                                  />
                                  {subErr && <p className="mt-1 text-[10px] font-medium text-red-500">{subErr}</p>}
                                </div>

                                <div>
                                  <label className="mb-1 block text-[11px] font-semibold text-gray-600 dark:text-slate-300">
                                    Destination Link{' '}
                                    {cardRules.hrefRequired ? (
                                      <span className="text-red-500">*</span>
                                    ) : (
                                      <span className="font-normal text-gray-400">(Optional)</span>
                                    )}
                                  </label>
                                  <input
                                    placeholder="/nutritious-feed or /products"
                                    value={item.href || ''}
                                    onChange={(e) => {
                                      const next = [...sectionForm.items];
                                      next[idx] = { ...next[idx], href: e.target.value };
                                      updateSectionForm((p) => ({ ...p, items: next }));
                                    }}
                                    className={`w-full rounded-xl border px-3 py-2 ${
                                      hrefErr ? 'border-red-500' : 'border-[#E6DEC8] dark:border-[#2D3844]'
                                    }`}
                                  />
                                  {hrefErr && <p className="mt-1 text-[10px] font-medium text-red-500">{hrefErr}</p>}
                                </div>

                                <div className="sm:col-span-2 lg:col-span-3">
                                  <label className="mb-1 block text-[11px] font-semibold text-gray-600 dark:text-slate-300">
                                    Card Image URL{' '}
                                    {cardRules.imageRequired ? (
                                      <span className="text-red-500">*</span>
                                    ) : (
                                      <span className="font-normal text-gray-400">(Optional)</span>
                                    )}
                                  </label>
                                  <div className="flex gap-2">
                                    <input
                                      placeholder="https://... or upload image"
                                      value={item.imageUrl || ''}
                                      onChange={(e) => {
                                        const next = [...sectionForm.items];
                                        next[idx] = { ...next[idx], imageUrl: e.target.value };
                                        updateSectionForm((p) => ({ ...p, items: next }));
                                      }}
                                      className={`flex-1 rounded-xl border px-3 py-2 ${
                                        imgErr ? 'border-red-500' : 'border-[#E6DEC8] dark:border-[#2D3844]'
                                      }`}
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
                                  {imgErr && <p className="mt-1 text-[10px] font-medium text-red-500">{imgErr}</p>}
                                </div>

                                <div className="sm:col-span-2 lg:col-span-3">
                                  <label className="mb-1 block text-[11px] font-semibold text-gray-600 dark:text-slate-300">
                                    Card Description / Supporting Copy{' '}
                                    {cardRules.descRequired && <span className="text-red-500">*</span>}
                                  </label>
                                  <textarea
                                    rows={2}
                                    placeholder="Supporting copy shown inside this card (min 8 chars)"
                                    value={item.desc || ''}
                                    onChange={(e) => {
                                      const next = [...sectionForm.items];
                                      next[idx] = { ...next[idx], desc: e.target.value };
                                      updateSectionForm((p) => ({ ...p, items: next }));
                                    }}
                                    className={`w-full rounded-xl border px-3 py-2 ${
                                      descErr ? 'border-red-500' : 'border-[#E6DEC8] dark:border-[#2D3844]'
                                    }`}
                                  />
                                  {descErr && <p className="mt-1 text-[10px] font-medium text-red-500">{descErr}</p>}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}

              {feedback?.type === 'error' && (
                <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300">
                  {feedback.text}
                </div>
              )}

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
                <label className="mb-1 block font-semibold">
                  Location <span className="text-red-500">*</span>
                </label>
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
              <label className="mb-1 block font-semibold">
                YouTube or MP4 Video URL <span className="text-red-500">*</span>
              </label>
              <input
                placeholder="https://youtu.be/..."
                value={testimonialForm.videoUrl}
                onChange={(e) => setTestimonialForm((p) => ({ ...p, videoUrl: e.target.value }))}
                className="w-full rounded-xl border px-3 py-2"
              />
            </div>
            <ImageUploadField
              label="Video Thumbnail Image"
              required
              value={testimonialForm.avatarUrl}
              onChange={(url) => setTestimonialForm((p) => ({ ...p, avatarUrl: url }))}
              guideKey="TESTIMONIAL_THUMBNAIL"
              folder="holstein-testimonials"
            />
            <div>
              <label className="mb-1 block font-semibold">
                Video Description / Quote <span className="text-red-500">*</span>
              </label>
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
                disabled={saveTestimonialMutation.isPending}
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

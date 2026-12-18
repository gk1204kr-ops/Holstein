'use client';

import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Edit2,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Info,
  Layers,
  Plus,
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
import type { BannerDTO, CmsSectionDTO, TestimonialDTO } from '@holstein/shared-types';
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

const SECTION_DESCRIPTIONS: Record<string, string> = {
  HERO_BANNER: 'Main homepage hero fallback content, quick-action cards, and hero metadata.',
  WHY_CHOOSE_HOLSTEIN: '3-pillar Dairy Care grid (Animal Health, Breeding Excellence, Dairy Intelligence).',
  ABOUT_HOLSTEIN: 'About Holstein company narrative, images, and dedicated /about subpage banner.',
  ANIMAL_HEALTH: 'Animal Health pillar details and nutrition highlights.',
  BREEDING_EXCELLENCE: 'Breeding & Pedigree section and /breed page banner.',
  DAIRY_INTELLIGENCE: 'Dairy Intelligence & technology analytics section.',
  NUTRITIOUS_FEED: 'Homepage Nutritious Feed – Healthy Cattle carousel cards & dedicated /nutritious-feed page content.',
  PRODUCT_GALLERY: 'Product showcase gallery images and messaging.',
  HOLSTEIN_DIFFERENCE: 'Holstein Standard visual banner & balanced interactive characteristic cards.',
  FEATURED_PRODUCTS: 'Heading, subheading, and promotional framing for Featured Products.',
  PRODUCT_BENEFITS: '4-column Product Benefits cards (milk yield, rumen stability, fertility, etc.).',
  PARTNER_FARMS: 'Partner dairy farms spotlight cards and farm partnership highlights.',
  REGISTERED_ANIMALS: 'Registered cattle highlights, breed pedigree benchmarks, and showcase items.',
  COMPANY_STATISTICS: 'Homepage numeric impact counters & company milestone cards.',
  DEALERSHIP_ENQUIRY: 'Dealership program benefits & partner enquiry section.',
  TESTIMONIALS: 'Farmer & Veterinary video testimonials heading and intro copy.',
  CONTACT_AND_FOOTER: 'Footer tagline, contact address/email/phone, and social links metadata.',
  NAVIGATION: 'Header & quick navigation callouts.',
  SEO_SETTINGS: 'Default SEO title, description, and Open Graph keywords.',
  POLICIES: 'Privacy policy, shipping, return, and terms content.',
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

const EMPTY_BANNER = {
  title: '',
  subtitle: '',
  description: '',
  imageUrl: '',
  mobileImageUrl: '',
  imageFit: 'COVER' as ImageDisplayMode,
  imagePosition: 'center' as ImageFocalPosition,
  ctaText: 'Shop Products',
  ctaLink: '/products',
  placement: 'HERO' as 'HERO' | 'PROMO' | 'MOBILE_HOME',
  sortOrder: 1,
  isActive: true,
};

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
  const [activeTab, setActiveTab] = useState<'SECTIONS' | 'BANNERS' | 'TESTIMONIALS'>('SECTIONS');
  const [selectedKey, setSelectedKey] = useState<(typeof CMS_SECTION_KEYS)[number]>('HERO_BANNER');
  const [sectionFilter, setSectionFilter] = useState('');

  const [sectionForm, setSectionForm] = useState({
    title: '',
    subtitle: '',
    body: '',
    ctaLabel: '',
    ctaHref: '',
    imageUrl: '',
    imageFit: 'COVER' as ImageDisplayMode,
    imagePosition: 'center' as ImageFocalPosition,
    images: [] as string[],
    items: [] as SectionItemDraft[],
    heroBannerUrl: '',
    badge: '',
    secondaryCtaLabel: '',
    secondaryCtaHref: '',
    isPublished: true,
  });

  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [bannerForm, setBannerForm] = useState(EMPTY_BANNER);
  const [deleteBannerTarget, setDeleteBannerTarget] = useState<BannerDTO | null>(null);

  const [editingTestimonialId, setEditingTestimonialId] = useState<string | null>(null);
  const [testimonialForm, setTestimonialForm] = useState(EMPTY_TESTIMONIAL);
  const [deleteTestimonialTarget, setDeleteTestimonialTarget] = useState<TestimonialDTO | null>(null);

  const { data: sections = [] } = useQuery({
    queryKey: ['admin-cms-sections'],
    queryFn: async () => (await adminApiClient.cms.getSections()).data,
  });

  const { data: banners = [] } = useQuery({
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
      heroBannerUrl: typeof meta.heroBannerUrl === 'string' ? meta.heroBannerUrl : '',
      badge: typeof meta.badge === 'string' ? meta.badge : '',
      secondaryCtaLabel: typeof meta.secondaryCtaLabel === 'string' ? meta.secondaryCtaLabel : '',
      secondaryCtaHref: typeof meta.secondaryCtaHref === 'string' ? meta.secondaryCtaHref : '',
      isPublished: existing ? existing.isPublished !== false : true,
    });
  };

  useEffect(() => {
    populateSectionForm(selectedKey, sections);
  }, [selectedKey, sections]);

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
      setSectionForm((prev) => ({
        ...prev,
        imageUrl: prev.imageUrl || urls[0] || '',
        images: [...prev.images, ...urls],
      }));
      setFeedback({ type: 'success', text: `${urls.length} image(s) uploaded. Save section to publish.` });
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

      if (selectedKey === 'HERO_BANNER') {
        if (sectionForm.badge.trim()) existingMeta.badge = sectionForm.badge.trim();
        if (sectionForm.secondaryCtaLabel.trim()) existingMeta.secondaryCtaLabel = sectionForm.secondaryCtaLabel.trim();
        if (sectionForm.secondaryCtaHref.trim()) existingMeta.secondaryCtaHref = sectionForm.secondaryCtaHref.trim();
        existingMeta.quickCards = sectionForm.items;
      }

      const cleanImages = sectionForm.images.map((u) => u.trim()).filter(Boolean);
      const primaryImage = sectionForm.imageUrl.trim() || cleanImages[0] || '';

      return adminApiClient.cms.upsertSection({
        sectionKey: selectedKey,
        title: sectionForm.title.trim() || selectedKey.replace(/_/g, ' '),
        subtitle: sectionForm.subtitle.trim() || undefined,
        body: sectionForm.body || undefined,
        ctaLabel: sectionForm.ctaLabel.trim() || undefined,
        ctaHref: sectionForm.ctaHref.trim() || undefined,
        imageUrl: primaryImage,
        images: cleanImages,
        items: sectionForm.items,
        metadata: existingMeta,
        isPublished: sectionForm.isPublished,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-cms-sections'] });
      setFeedback({ type: 'success', text: `"${selectedKey.replace(/_/g, ' ')}" published to Website & Mobile.` });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message || 'Failed to save CMS section' });
    },
  });

  const saveBannerMutation = useMutation({
    mutationFn: () => {
      const payload = {
        ...bannerForm,
        sortOrder: Number(bannerForm.sortOrder) || 0,
        mobileImageUrl: bannerForm.mobileImageUrl.trim() || undefined,
      };
      if (editingBannerId) {
        return adminApiClient.cms.updateBanner(editingBannerId, payload);
      }
      return adminApiClient.cms.createBanner(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-banners'] });
      setEditingBannerId(null);
      setBannerForm(EMPTY_BANNER);
      setFeedback({ type: 'success', text: 'Hero banner saved successfully.' });
    },
    onError: (err: Error) => setFeedback({ type: 'error', text: err.message || 'Failed to save banner' }),
  });

  const toggleBannerMutation = useMutation({
    mutationFn: (banner: BannerDTO) =>
      adminApiClient.cms.updateBanner(banner._id, { isActive: !banner.isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-banners'] }),
  });

  const reorderBannerMutation = useMutation({
    mutationFn: ({ id, sortOrder }: { id: string; sortOrder: number }) =>
      adminApiClient.cms.updateBanner(id, { sortOrder }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-banners'] }),
  });

  const deleteBannerMutation = useMutation({
    mutationFn: (id: string) => adminApiClient.cms.deleteBanner(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-banners'] });
      setDeleteBannerTarget(null);
      setFeedback({ type: 'success', text: 'Banner deleted.' });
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
    setSectionForm((prev) => ({ ...prev, items: copy }));
  };

  const sectionGuideKey = getGuideKeyForSection(selectedKey);
  const heroBanners = banners.filter((b) => b.placement === 'HERO').sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Website CMS, 4-Banner Hero &amp; Video Testimonials
          </h1>
          <p className="text-xs text-gray-600 dark:text-slate-400">
            Manage rich text formatting, image upload specs &amp; display modes, dynamic cards, 4 hero banners, and testimonials live.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'SECTIONS', label: `Page Sections (${CMS_SECTION_KEYS.length})`, icon: Layers },
            { id: 'BANNERS', label: `Hero & Promo Banners (${banners.length})`, icon: ImageIcon },
            { id: 'TESTIMONIALS', label: `Testimonials (${testimonials.length})`, icon: Video },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
                  active
                    ? 'bg-gradient-to-r from-[#C89F4E] to-[#AC8134] text-white shadow-sm'
                    : 'border border-[#E6DEC8] bg-white text-gray-700 hover:bg-[#F5EEDB] dark:border-[#242E38] dark:bg-[#141A20] dark:text-slate-200 dark:hover:bg-white/10'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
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
      {/* TAB 1: DYNAMIC CMS SECTIONS WITH RICH TEXT, IMAGE SPECS & CARD ITEMS  */}
      {/* ===================================================================== */}
      {activeTab === 'SECTIONS' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4 xl:col-span-3">
            <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                  Editable Website Sections
                </h2>
                <span className="rounded-full bg-[#FDF3DB] px-2 py-0.5 text-[10px] font-bold text-[#8F6828] dark:bg-white/10 dark:text-[#E5BD6B]">
                  {filteredSectionKeys.length}
                </span>
              </div>

              <input
                type="search"
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                placeholder="Filter sections..."
                className="mb-3 w-full rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 text-xs outline-none focus:border-[#A57C36] dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-100"
              />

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

              <div className="hidden max-h-[640px] space-y-1 overflow-y-auto pr-1 lg:block">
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
                      {savedDoc && savedDoc.isPublished === false && (
                        <span
                          className={`ml-2 rounded px-1.5 py-0.5 text-[9px] font-bold ${
                            isActive
                              ? 'bg-white/25 text-white'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                          }`}
                        >
                          Hidden
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-5 rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20] lg:col-span-8 xl:col-span-9">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFE9D8] pb-4 dark:border-[#242E38]">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#A57C36] dark:text-[#E5BD6B]" />
                  <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                    Editing: {selectedKey.replace(/_/g, ' ')}
                  </h2>
                </div>
                <p className="mt-1 text-xs text-gray-500 dark:text-slate-400">
                  {SECTION_DESCRIPTIONS[selectedKey] || 'Dynamic website section persisted to MongoDB.'}
                </p>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-1.5 text-xs font-semibold text-gray-800 dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={sectionForm.isPublished}
                  onChange={(e) => setSectionForm((p) => ({ ...p, isPublished: e.target.checked }))}
                  className="rounded border-gray-300"
                />
                {sectionForm.isPublished ? 'Published on Website' : 'Hidden / Draft'}
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                  Section Title / Heading
                </label>
                <input
                  value={sectionForm.title}
                  onChange={(e) => setSectionForm((p) => ({ ...p, title: e.target.value }))}
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                  Subtitle / Eyebrow Label
                </label>
                <input
                  value={sectionForm.subtitle}
                  onChange={(e) => setSectionForm((p) => ({ ...p, subtitle: e.target.value }))}
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                  Primary CTA Button Text
                </label>
                <input
                  placeholder="e.g. Explore Holstein India"
                  value={sectionForm.ctaLabel}
                  onChange={(e) => setSectionForm((p) => ({ ...p, ctaLabel: e.target.value }))}
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                  Primary CTA Destination Link
                </label>
                <input
                  placeholder="e.g. /products or /nutritious-feed"
                  value={sectionForm.ctaHref}
                  onChange={(e) => setSectionForm((p) => ({ ...p, ctaHref: e.target.value }))}
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
              </div>
            </div>

            {selectedKey === 'HERO_BANNER' && (
              <div className="space-y-3 rounded-xl border border-[#E6DEC8] bg-[#FAF8F3]/60 p-4 dark:border-[#242E38] dark:bg-[#192028]/60">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-gray-800 dark:text-slate-100">
                    4-Slide Hero Carousel Management
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('BANNERS')}
                    className="rounded-lg bg-[#A57C36] px-3 py-1.5 text-[11px] font-bold text-white"
                  >
                    Manage All 4 Hero Banners →
                  </button>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                      Hero Eyebrow Badge
                    </label>
                    <input
                      value={sectionForm.badge}
                      onChange={(e) => setSectionForm((p) => ({ ...p, badge: e.target.value }))}
                      placeholder="MMC GROUP • EST. 2001"
                      className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                      Secondary CTA Label
                    </label>
                    <input
                      value={sectionForm.secondaryCtaLabel}
                      onChange={(e) => setSectionForm((p) => ({ ...p, secondaryCtaLabel: e.target.value }))}
                      placeholder="Shop Products →"
                      className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                      Secondary CTA Link
                    </label>
                    <input
                      value={sectionForm.secondaryCtaHref}
                      onChange={(e) => setSectionForm((p) => ({ ...p, secondaryCtaHref: e.target.value }))}
                      placeholder="/products"
                      className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Full Rich Text Editor */}
            <div>
              <label className="mb-1.5 block font-semibold text-gray-700 dark:text-slate-300">
                Rich Text Body Content (Font size, Colors, Highlighting, Spacing, Lists &amp; Secure HTML)
              </label>
              <RichTextEditor
                value={sectionForm.body}
                onChange={(html) => setSectionForm((p) => ({ ...p, body: html }))}
                placeholder="Write rich formatted section description..."
              />
            </div>

            {/* Section Primary Image + Upload Specs + Contain/Cover Mode */}
            <ImageUploadField
              label="Primary Section Banner / Image"
              value={sectionForm.imageUrl}
              onChange={(url) => setSectionForm((p) => ({ ...p, imageUrl: url }))}
              guideKey={sectionGuideKey}
              folder="holstein-sections"
              imageFit={sectionForm.imageFit}
              onImageFitChange={(fit) => setSectionForm((p) => ({ ...p, imageFit: fit }))}
              imagePosition={sectionForm.imagePosition}
              onImagePositionChange={(pos) => setSectionForm((p) => ({ ...p, imagePosition: pos }))}
            />

            {/* Optional Subpage Wide Hero Banner */}
            <ImageUploadField
              label="Dedicated Subpage Wide Banner (optional)"
              value={sectionForm.heroBannerUrl}
              onChange={(url) => setSectionForm((p) => ({ ...p, heroBannerUrl: url }))}
              guideKey="SECTION_WIDE_BANNER"
              folder="holstein-subpages"
            />

            {/* Multi-Image Gallery Manager */}
            <div className="space-y-3 rounded-2xl border border-[#E6DEC8] bg-[#FAF8F3]/60 p-4 dark:border-[#242E38] dark:bg-[#192028]/60">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-gray-800 dark:text-slate-100">
                    Multi-Image Gallery ({sectionForm.images.length})
                  </div>
                  <div className="text-[11px] text-gray-500 dark:text-slate-400">
                    Recommended: {CMS_IMAGE_GUIDES.PRODUCT_GALLERY.recommendedDimensions} (
                    {CMS_IMAGE_GUIDES.PRODUCT_GALLERY.aspectRatio}) • PNG/JPG/WEBP up to 5 MB each.
                  </div>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#A57C36] px-3.5 py-2 font-bold text-white shadow-sm hover:bg-[#8E682B]">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingTarget === 'SECTION_GALLERY' ? 'Uploading...' : 'Upload Multiple Images'}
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
                          onClick={() => setSectionForm((p) => ({ ...p, imageUrl: imgUrl }))}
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
                            setSectionForm((p) => ({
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

            {/* Dynamic Section Cards / Carousel Builder */}
            <div className="space-y-3 rounded-2xl border border-[#E6DEC8] bg-[#FAF8F3]/60 p-4 dark:border-[#242E38] dark:bg-[#192028]/60">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-gray-800 dark:text-slate-100">
                    Section Cards / Carousel / Highlights ({sectionForm.items.length})
                  </div>
                  <div className="text-[11px] text-gray-500 dark:text-slate-400">
                    Card Thumbnail Guide:{' '}
                    {
                      (CMS_IMAGE_GUIDES[sectionGuideKey] || CMS_IMAGE_GUIDES.NUTRITIOUS_FEED)
                        .recommendedDimensions
                    }{' '}
                    ({(CMS_IMAGE_GUIDES[sectionGuideKey] || CMS_IMAGE_GUIDES.NUTRITIOUS_FEED).aspectRatio}) •
                    PNG/JPG/WEBP max 5 MB.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setSectionForm((p) => ({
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
                  <Plus className="h-3.5 w-3.5" /> Add Card / Item
                </button>
              </div>

              {sectionForm.items.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#E6DEC8] py-6 text-center text-xs text-gray-500 dark:border-[#2D3844] dark:text-slate-400">
                  No custom cards in this section yet. Click &ldquo;Add Card / Item&rdquo; to attach dynamic items.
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
                          Item #{idx + 1}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <label className="mr-2 inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold">
                            <input
                              type="checkbox"
                              checked={item.isEnabled !== false}
                              onChange={(e) => {
                                const next = [...sectionForm.items];
                                next[idx] = { ...next[idx], isEnabled: e.target.checked };
                                setSectionForm((p) => ({ ...p, items: next }));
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
                              setSectionForm((p) => ({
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
                          placeholder="Card Title / Stat Label"
                          value={item.title || ''}
                          onChange={(e) => {
                            const next = [...sectionForm.items];
                            next[idx] = { ...next[idx], title: e.target.value };
                            setSectionForm((p) => ({ ...p, items: next }));
                          }}
                          className="rounded-xl border border-[#E6DEC8] px-3 py-2"
                        />
                        <input
                          placeholder="Subtitle or Stat Value (e.g. 25,000+)"
                          value={item.subtitle || item.value || ''}
                          onChange={(e) => {
                            const next = [...sectionForm.items];
                            next[idx] = { ...next[idx], subtitle: e.target.value, value: e.target.value };
                            setSectionForm((p) => ({ ...p, items: next }));
                          }}
                          className="rounded-xl border border-[#E6DEC8] px-3 py-2"
                        />
                        <input
                          placeholder="Destination Link (/nutritious-feed#...)"
                          value={item.href || ''}
                          onChange={(e) => {
                            const next = [...sectionForm.items];
                            next[idx] = { ...next[idx], href: e.target.value };
                            setSectionForm((p) => ({ ...p, items: next }));
                          }}
                          className="rounded-xl border border-[#E6DEC8] px-3 py-2"
                        />
                        <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
                          <input
                            placeholder="Card Image URL (https://...)"
                            value={item.imageUrl || ''}
                            onChange={(e) => {
                              const next = [...sectionForm.items];
                              next[idx] = { ...next[idx], imageUrl: e.target.value };
                              setSectionForm((p) => ({ ...p, items: next }));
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
                                  setSectionForm((p) => ({ ...p, items: next }));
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
                          placeholder="Card Description / Copy"
                          value={item.desc || ''}
                          onChange={(e) => {
                            const next = [...sectionForm.items];
                            next[idx] = { ...next[idx], desc: e.target.value };
                            setSectionForm((p) => ({ ...p, items: next }));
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
      {/* TAB 2: 4-BANNER HOMEPAGE HERO CAROUSEL & PROMO BANNERS MANAGER        */}
      {/* ===================================================================== */}
      {activeTab === 'BANNERS' && (
        <div className="space-y-6">
          {/* 4-Slot Quick Overview Bar */}
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                  Homepage Hero Carousel Slots (Up to 4 Active Banners)
                </h2>
                <p className="text-[11px] text-gray-500 dark:text-slate-400">
                  The website hero carousel displays the top 4 active HERO banners in ascending Sort Order (1 → 4).
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF3DB] px-3 py-1 text-[11px] font-bold text-[#8F6828]">
                <Info className="h-3.5 w-3.5" /> Recommended: 1920 × 700 px (2.74:1)
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((slotNum) => {
                const slotBanner = heroBanners[slotNum - 1];
                return (
                  <button
                    key={slotNum}
                    type="button"
                    onClick={() => {
                      if (slotBanner) {
                        setEditingBannerId(slotBanner._id);
                        setBannerForm({
                          title: slotBanner.title,
                          subtitle: slotBanner.subtitle || '',
                          description: slotBanner.description || '',
                          imageUrl: slotBanner.imageUrl,
                          mobileImageUrl: slotBanner.mobileImageUrl || '',
                          imageFit: slotBanner.imageFit || 'COVER',
                          imagePosition: slotBanner.imagePosition || 'center',
                          ctaText: slotBanner.ctaText || '',
                          ctaLink: slotBanner.ctaLink || '',
                          placement: slotBanner.placement,
                          sortOrder: slotBanner.sortOrder,
                          isActive: slotBanner.isActive,
                        });
                      } else {
                        setEditingBannerId(null);
                        setBannerForm({ ...EMPTY_BANNER, placement: 'HERO', sortOrder: slotNum });
                      }
                    }}
                    className="flex items-center gap-3 rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] p-3 text-left transition hover:border-[#A57C36] dark:border-[#2D3844] dark:bg-[#192028]"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#A57C36] text-xs font-extrabold text-white">
                      #{slotNum}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold text-gray-900 dark:text-white">
                        {slotBanner ? slotBanner.title : `Empty Hero Slot #${slotNum}`}
                      </div>
                      <div className="text-[10px] text-gray-500">
                        {slotBanner
                          ? `${slotBanner.isActive ? 'Active' : 'Hidden'} • Click to Edit`
                          : 'Click to configure banner'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="h-fit space-y-4 rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20] lg:col-span-5">
              <h2 className="text-base font-bold text-gray-900 dark:text-white">
                {editingBannerId ? 'Edit Hero / Promo Banner' : 'Add New Hero Banner'}
              </h2>
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                    Banner Heading *
                  </label>
                  <input
                    value={bannerForm.title}
                    onChange={(e) => setBannerForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. Precision Dairy Nutrition — MMC Group"
                    className="w-full rounded-xl border px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                    Subtitle / Eyebrow Tag
                  </label>
                  <input
                    value={bannerForm.subtitle}
                    onChange={(e) => setBannerForm((p) => ({ ...p, subtitle: e.target.value }))}
                    placeholder="e.g. MMC GROUP SISTER CONCERN • EST. 2001"
                    className="w-full rounded-xl border px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                    Supporting Description
                  </label>
                  <textarea
                    rows={2}
                    value={bannerForm.description}
                    onChange={(e) => setBannerForm((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Supporting value proposition shown over/below the hero banner..."
                    className="w-full rounded-xl border px-3 py-2"
                  />
                </div>

                <ImageUploadField
                  label="Desktop Banner Image *"
                  value={bannerForm.imageUrl}
                  onChange={(url) => setBannerForm((p) => ({ ...p, imageUrl: url }))}
                  guideKey="HERO_BANNER"
                  folder="holstein-banners"
                  imageFit={bannerForm.imageFit}
                  onImageFitChange={(fit) => setBannerForm((p) => ({ ...p, imageFit: fit }))}
                  imagePosition={bannerForm.imagePosition}
                  onImagePositionChange={(pos) => setBannerForm((p) => ({ ...p, imagePosition: pos }))}
                />

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                      CTA Label
                    </label>
                    <input
                      value={bannerForm.ctaText}
                      onChange={(e) => setBannerForm((p) => ({ ...p, ctaText: e.target.value }))}
                      className="w-full rounded-xl border px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                      CTA Destination URL
                    </label>
                    <input
                      value={bannerForm.ctaLink}
                      onChange={(e) => setBannerForm((p) => ({ ...p, ctaLink: e.target.value }))}
                      className="w-full rounded-xl border px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                      Placement
                    </label>
                    <select
                      value={bannerForm.placement}
                      onChange={(e) =>
                        setBannerForm((p) => ({
                          ...p,
                          placement: e.target.value as 'HERO' | 'PROMO' | 'MOBILE_HOME',
                        }))
                      }
                      className="w-full rounded-xl border px-3 py-2"
                    >
                      <option value="HERO">HERO</option>
                      <option value="PROMO">PROMO</option>
                      <option value="MOBILE_HOME">MOBILE HOME</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                      Display Order
                    </label>
                    <input
                      type="number"
                      value={bannerForm.sortOrder}
                      onChange={(e) => setBannerForm((p) => ({ ...p, sortOrder: Number(e.target.value) }))}
                      className="w-full rounded-xl border px-3 py-2"
                    />
                  </div>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={bannerForm.isActive}
                    onChange={(e) => setBannerForm((p) => ({ ...p, isActive: e.target.checked }))}
                  />
                  Visible / Active
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => saveBannerMutation.mutate()}
                    disabled={!bannerForm.title.trim() || !bannerForm.imageUrl.trim() || saveBannerMutation.isPending}
                    className="flex-1 rounded-xl bg-[#1E5B32] py-2.5 font-bold text-white disabled:opacity-50"
                  >
                    {saveBannerMutation.isPending ? 'Saving...' : editingBannerId ? 'Update Banner' : 'Add Banner'}
                  </button>
                  {editingBannerId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBannerId(null);
                        setBannerForm(EMPTY_BANNER);
                      }}
                      className="rounded-xl border px-4 py-2.5 font-semibold"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-4 lg:col-span-7">
              {deleteBannerTarget && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs">
                  <span className="font-bold text-red-800">
                    Delete banner &ldquo;{deleteBannerTarget.title}&rdquo;?
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => deleteBannerMutation.mutate(deleteBannerTarget._id)}
                      className="rounded-xl bg-red-700 px-3 py-1.5 font-bold text-white"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteBannerTarget(null)}
                      className="rounded-xl border bg-white px-3 py-1.5 font-semibold text-gray-700"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-3">
                {banners.map((b, idx) => (
                  <div
                    key={b._id}
                    className="flex flex-col gap-4 rounded-2xl border border-[#E6DEC8] bg-white p-4 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20] sm:flex-row sm:items-center"
                  >
                    <img
                      src={b.imageUrl}
                      alt={b.title}
                      className={`h-24 w-full shrink-0 rounded-xl border bg-[#FAF8F3] sm:w-44 ${
                        b.imageFit === 'CONTAIN' ? 'object-contain' : 'object-cover'
                      }`}
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-[#FDF3DB] px-2 py-0.5 text-[10px] font-bold text-[#8F6828]">
                          {b.placement} • Order #{b.sortOrder}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                            b.isActive ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {b.isActive ? 'Active' : 'Disabled'}
                        </span>
                        <span className="rounded bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-700 dark:bg-white/10 dark:text-slate-300">
                          {b.imageFit === 'CONTAIN' ? 'Contain' : 'Cover'}
                        </span>
                      </div>
                      <div className="truncate text-sm font-bold text-gray-900 dark:text-white">{b.title}</div>
                      {b.subtitle && <div className="truncate text-gray-500">{b.subtitle}</div>}
                      {b.description && <p className="line-clamp-2 text-[11px] text-gray-600 dark:text-slate-300">{b.description}</p>}
                      <div className="text-[11px] text-gray-500">
                        CTA: {b.ctaText || 'None'} → <code>{b.ctaLink || '/'}</code>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        title="Move Order Up"
                        onClick={() => reorderBannerMutation.mutate({ id: b._id, sortOrder: Math.max(1, b.sortOrder - 1) })}
                        className="rounded-lg border p-1.5 hover:bg-[#FAF8F3]"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Move Order Down"
                        onClick={() => reorderBannerMutation.mutate({ id: b._id, sortOrder: Math.max(1, idx + 2) })}
                        className="rounded-lg border p-1.5 hover:bg-[#FAF8F3]"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title={b.isActive ? 'Hide Banner' : 'Show Banner'}
                        onClick={() => toggleBannerMutation.mutate(b)}
                        className="rounded-lg border p-1.5 hover:bg-[#FAF8F3]"
                      >
                        {b.isActive ? <Eye className="h-3.5 w-3.5 text-green-600" /> : <EyeOff className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        title="Edit Banner"
                        onClick={() => {
                          setEditingBannerId(b._id);
                          setBannerForm({
                            title: b.title,
                            subtitle: b.subtitle || '',
                            description: b.description || '',
                            imageUrl: b.imageUrl,
                            mobileImageUrl: b.mobileImageUrl || '',
                            imageFit: b.imageFit || 'COVER',
                            imagePosition: b.imagePosition || 'center',
                            ctaText: b.ctaText || '',
                            ctaLink: b.ctaLink || '',
                            placement: b.placement,
                            sortOrder: b.sortOrder,
                            isActive: b.isActive,
                          });
                        }}
                        className="rounded-lg bg-[#FDF3DB] p-1.5 text-[#8F6828]"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Delete Banner"
                        onClick={() => setDeleteBannerTarget(b)}
                        className="rounded-lg bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: VIDEO TESTIMONIALS MANAGER WITH 16:9 THUMBNAIL GUIDE           */}
      {/* ===================================================================== */}
      {activeTab === 'TESTIMONIALS' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="h-fit space-y-3 rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20] lg:col-span-5">
            <h2 className="text-base font-bold text-gray-900 dark:text-white">
              {editingTestimonialId ? 'Edit Testimonial' : 'Add Farmer / Vet Testimonial'}
            </h2>
            <input
              placeholder="Video Title / Author Name"
              value={testimonialForm.authorName}
              onChange={(e) => setTestimonialForm((p) => ({ ...p, authorName: e.target.value }))}
              className="w-full rounded-xl border px-3 py-2"
            />
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                placeholder="Role (e.g. Dairy Farmer)"
                value={testimonialForm.authorRole}
                onChange={(e) => setTestimonialForm((p) => ({ ...p, authorRole: e.target.value }))}
                className="rounded-xl border px-3 py-2"
              />
              <input
                placeholder="Location"
                value={testimonialForm.location}
                onChange={(e) => setTestimonialForm((p) => ({ ...p, location: e.target.value }))}
                className="rounded-xl border px-3 py-2"
              />
              <input
                type="number"
                placeholder="Sort Order"
                value={testimonialForm.sortOrder}
                onChange={(e) => setTestimonialForm((p) => ({ ...p, sortOrder: Number(e.target.value) }))}
                className="rounded-xl border px-3 py-2"
              />
            </div>
            <input
              placeholder="YouTube or MP4 Video URL"
              value={testimonialForm.videoUrl}
              onChange={(e) => setTestimonialForm((p) => ({ ...p, videoUrl: e.target.value }))}
              className="w-full rounded-xl border px-3 py-2"
            />
            <ImageUploadField
              label="Custom Video Thumbnail Image (optional)"
              value={testimonialForm.avatarUrl}
              onChange={(url) => setTestimonialForm((p) => ({ ...p, avatarUrl: url }))}
              guideKey="TESTIMONIAL_THUMBNAIL"
              folder="holstein-testimonials"
            />
            <textarea
              rows={2}
              placeholder="Written Testimonial Description / Quote"
              value={testimonialForm.quote}
              onChange={(e) => setTestimonialForm((p) => ({ ...p, quote: e.target.value }))}
              className="w-full rounded-xl border px-3 py-2"
            />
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
                  Delete testimonial from &ldquo;{deleteTestimonialTarget.authorName}&rdquo;?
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
                      #{t.sortOrder ?? 0}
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

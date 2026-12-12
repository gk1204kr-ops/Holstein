'use client';

import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Upload } from 'lucide-react';
import { CMS_SECTION_KEYS } from '@holstein/constants';
import type { CmsSectionDTO } from '@holstein/shared-types';
import { adminApiClient } from '@/lib/api';

export default function AdminCmsPage() {
  const queryClient = useQueryClient();
  const [selectedKey, setSelectedKey] = useState<string>('HERO_BANNER');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [body, setBody] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [heroBannerUrl, setHeroBannerUrl] = useState('');
  const [uploadingField, setUploadingField] = useState<'imageUrl' | 'heroBannerUrl' | null>(null);
  const [savedMsg, setSavedMsg] = useState('');

  const { data: sections = [] } = useQuery({
    queryKey: ['admin-cms-sections'],
    queryFn: async () => (await adminApiClient.cms.getSections()).data,
  });

  const { data: testimonials = [] } = useQuery({
    queryKey: ['admin-testimonials'],
    queryFn: async () => (await adminApiClient.cms.getTestimonials()).data,
  });

  const applySectionToForm = (key: string, list: CmsSectionDTO[]) => {
    const existing = list.find((s) => s.sectionKey === key);
    setTitle(existing?.title || '');
    setSubtitle(existing?.subtitle || '');
    setBody(existing?.body || '');
    setImageUrl(existing?.imageUrl || '');
    const meta = (existing?.metadata || {}) as Record<string, unknown>;
    setHeroBannerUrl(typeof meta.heroBannerUrl === 'string' ? meta.heroBannerUrl : '');
  };

  useEffect(() => {
    if (sections.length > 0 && !title && !imageUrl) {
      applySectionToForm(selectedKey, sections);
    }
  }, [sections, selectedKey, title, imageUrl]);

  const loadSection = (key: string) => {
    setSelectedKey(key);
    applySectionToForm(key, sections);
    setSavedMsg('');
  };

  const handleFileUpload = async (
    file: File | undefined,
    targetField: 'imageUrl' | 'heroBannerUrl',
  ) => {
    if (!file) return;
    setUploadingField(targetField);
    setSavedMsg('');
    try {
      const res = await adminApiClient.cms.uploadImage(file, 'holstein-banners');
      if (targetField === 'imageUrl') {
        setImageUrl(res.data.secure_url);
      } else {
        setHeroBannerUrl(res.data.secure_url);
      }
      setSavedMsg(`Image uploaded (${res.data.provider || 'SERVER'}). Click "Publish Changes" to apply live.`);
    } catch (err) {
      setSavedMsg(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploadingField(null);
    }
  };

  const saveSection = useMutation({
    mutationFn: () => {
      const existing = sections.find((s) => s.sectionKey === selectedKey);
      const nextMetadata = { ...(existing?.metadata || {}) };
      if (heroBannerUrl.trim()) {
        nextMetadata.heroBannerUrl = heroBannerUrl.trim();
      }
      return adminApiClient.cms.upsertSection({
        sectionKey: selectedKey,
        title: title || selectedKey,
        subtitle,
        body,
        imageUrl,
        items: existing?.items,
        metadata: nextMetadata,
        isPublished: true,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-cms-sections'] });
      setSavedMsg('Website CMS section updated and published live!');
    },
  });

  const supportsPageHeroBanner =
    selectedKey === 'ABOUT_HOLSTEIN' || selectedKey === 'BREEDING_EXCELLENCE';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Website CMS, Banners &amp; Testimonials</h1>
        <p className="text-xs text-gray-600">
          Upload a new banner image file or paste an image URL below—changes publish live to the website via /api/v1/cms/public.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4">
          <h2 className="mb-3 text-sm font-bold text-gray-900">Editable Website Sections</h2>
          <div className="max-h-[480px] space-y-1 overflow-y-auto">
            {CMS_SECTION_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => loadSection(key)}
                className={`block w-full rounded-xl px-3 py-2 text-left text-xs font-medium ${
                  selectedKey === key ? 'bg-[#A57C36] text-white' : 'hover:bg-[#FAF8F3]'
                }`}
              >
                {key.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 lg:col-span-2">
          <h2 className="text-base font-bold text-gray-900">
            Editing: {selectedKey.replace(/_/g, ' ')}
          </h2>
          <div className="mt-4 space-y-4 text-xs">
            <div>
              <label className="font-semibold text-gray-600">Section Title</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-xl border px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold text-gray-600">Subtitle</label>
              <input
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="mt-1 w-full rounded-xl border px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold text-gray-600">Body Copy</label>
              <textarea
                rows={3}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="mt-1 w-full rounded-xl border px-3 py-2"
              />
            </div>

            {/* Primary / Hero Banner Image via Upload OR URL */}
            <div className="rounded-xl border border-[#EFE9D8] bg-[#FAF8F3] p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="font-semibold text-gray-700">
                  {selectedKey === 'HERO_BANNER' || selectedKey === 'PRODUCT_GALLERY'
                    ? 'Hero Banner Image (Upload File or Paste URL)'
                    : 'Section Image (Upload File or Paste URL)'}
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#A57C36] px-3 py-1.5 font-bold text-white hover:bg-[#8D682B]">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingField === 'imageUrl' ? 'Uploading...' : 'Upload Image'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e.target.files?.[0], 'imageUrl')}
                  />
                </label>
              </div>
              <input
                placeholder="https://..."
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                className="w-full rounded-xl border bg-white px-3 py-2"
              />
              {imageUrl && (
                <img
                  src={imageUrl}
                  alt="Section Preview"
                  className="h-36 w-full rounded-xl border bg-white object-cover"
                />
              )}
            </div>

            {supportsPageHeroBanner && (
              <div className="rounded-xl border border-[#EFE9D8] bg-[#FAF8F3] p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="font-semibold text-gray-700">
                    Dedicated Subpage Hero Banner Image (Upload File or Paste URL)
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#1E5B32] px-3 py-1.5 font-bold text-white">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingField === 'heroBannerUrl' ? 'Uploading...' : 'Upload Subpage Banner'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e.target.files?.[0], 'heroBannerUrl')}
                    />
                  </label>
                </div>
                <input
                  placeholder="https://..."
                  value={heroBannerUrl}
                  onChange={(e) => setHeroBannerUrl(e.target.value)}
                  className="w-full rounded-xl border bg-white px-3 py-2"
                />
                {heroBannerUrl && (
                  <img
                    src={heroBannerUrl}
                    alt="Subpage Hero Preview"
                    className="h-36 w-full rounded-xl border bg-white object-cover"
                  />
                )}
              </div>
            )}

            <button
              type="button"
              disabled={saveSection.isPending}
              onClick={() => saveSection.mutate()}
              className="rounded-xl bg-[#1E5B32] px-5 py-2.5 font-bold text-white"
            >
              {saveSection.isPending ? 'Publishing...' : 'Publish Changes'}
            </button>
            {savedMsg && <p className="font-semibold text-green-700">{savedMsg}</p>}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5">
        <h2 className="mb-3 text-base font-bold">Published Testimonials ({testimonials.length})</h2>
        <div className="grid gap-3 text-xs md:grid-cols-3">
          {testimonials.map((t) => (
            <div key={t._id} className="rounded-xl border border-[#EFE9D8] p-3">
              <div className="font-bold text-gray-900">{t.authorName}</div>
              <div className="text-gray-500">{t.authorRole}</div>
              {t.videoUrl && (
                <a
                  href={t.videoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 block truncate text-[#1D4ED8] underline"
                >
                  {t.videoUrl}
                </a>
              )}
              {t.quote && <p className="mt-2 text-gray-700">&ldquo;{t.quote}&rdquo;</p>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

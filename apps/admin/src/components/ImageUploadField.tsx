'use client';

import React, { useState } from 'react';
import { Info, Maximize2, Minimize2, Upload } from 'lucide-react';
import {
  CMS_IMAGE_GUIDES,
  IMAGE_FOCAL_POSITIONS,
  ImageDisplayMode,
  ImageFocalPosition,
} from '@holstein/constants';
import { adminApiClient } from '@/lib/api';

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  guideKey: keyof typeof CMS_IMAGE_GUIDES | string;
  folder?: string;
  imageFit?: ImageDisplayMode;
  onImageFitChange?: (fit: ImageDisplayMode) => void;
  imagePosition?: ImageFocalPosition;
  onImagePositionChange?: (pos: ImageFocalPosition) => void;
  previewAspectClass?: string;
}

export function ImageUploadField({
  label,
  value,
  onChange,
  guideKey,
  folder = 'holstein-cms',
  imageFit,
  onImageFitChange,
  imagePosition = 'center',
  onImagePositionChange,
  previewAspectClass,
}: ImageUploadFieldProps) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const guide = CMS_IMAGE_GUIDES[guideKey] || CMS_IMAGE_GUIDES.SECTION_WIDE_BANNER;
  const effectiveFit = imageFit || guide.defaultFit;

  const aspectByGuide: Record<string, string> = {
    HERO_BANNER: 'aspect-[2.74/1]',
    HOLSTEIN_DIFFERENCE: 'aspect-[3/2]',
    SECTION_WIDE_BANNER: 'aspect-[3.2/1]',
    PRODUCT_CARD: 'aspect-square max-w-[220px]',
    PRODUCT_GALLERY: 'aspect-[4/3]',
    NUTRITIOUS_FEED: 'aspect-[4/3]',
    TESTIMONIAL_THUMBNAIL: 'aspect-video',
    PARTNER_FARM: 'aspect-[4/3]',
    POPUP_BANNER: 'aspect-[5/6] max-w-[240px]',
  };

  const handleUpload = async (file: File) => {
    setUploadError('');
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('File exceeds 5 MB limit. Please upload an image under 5 MB.');
      return;
    }
    setUploading(true);
    try {
      const res = await adminApiClient.cms.uploadImage(file, folder);
      onChange(res.data.secure_url);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const objectPositionClass: Record<ImageFocalPosition, string> = {
    center: 'object-center',
    top: 'object-top',
    bottom: 'object-bottom',
    left: 'object-left',
    right: 'object-right',
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[#E6DEC8] bg-[#FAF8F3]/70 p-4 text-xs dark:border-[#242E38] dark:bg-[#192028]/70">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="font-bold text-gray-800 dark:text-slate-100">{label}</label>
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#A57C36] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#8E682B]">
          <Upload className="h-3.5 w-3.5" />
          {uploading ? 'Uploading...' : 'Upload Image'}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            disabled={uploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleUpload(file);
              e.target.value = '';
            }}
          />
        </label>
      </div>

      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Paste image URL (https://...) or click Upload Image"
        className="w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-xs dark:border-[#2D3844] dark:bg-[#141A20]"
      />

      {uploadError && <p className="text-[11px] font-semibold text-red-600">{uploadError}</p>}

      {/* Structured Image Upload Guidance Card */}
      <div className="rounded-xl border border-[#E6DEC8]/90 bg-white/90 p-3 dark:border-[#2D3844] dark:bg-[#141A20]">
        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-[#8D682B] dark:text-[#E5BD6B]">
          <Info className="h-3.5 w-3.5 shrink-0" />
          Upload Instructions — {guide.label}
        </div>
        <div className="grid gap-1.5 text-[11px] text-gray-600 dark:text-slate-300 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <span className="font-semibold text-gray-800 dark:text-white">Recommended:</span>{' '}
            {guide.recommendedDimensions}
          </div>
          <div>
            <span className="font-semibold text-gray-800 dark:text-white">Aspect Ratio:</span>{' '}
            {guide.aspectRatio}
          </div>
          <div>
            <span className="font-semibold text-gray-800 dark:text-white">Formats:</span> {guide.formats}
          </div>
          <div>
            <span className="font-semibold text-gray-800 dark:text-white">Max Size:</span> {guide.maxFileSize}
          </div>
        </div>
        <p className="mt-1.5 text-[11px] leading-relaxed text-gray-500 dark:text-slate-400">
          {guide.guidance}
        </p>
      </div>

      {/* Display Mode & Focal Position Controls */}
      {(onImageFitChange || onImagePositionChange) && (
        <div className="flex flex-wrap items-center gap-3">
          {onImageFitChange && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-gray-600 dark:text-slate-300">
                Display Mode:
              </span>
              <button
                type="button"
                onClick={() => onImageFitChange('CONTAIN')}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                  effectiveFit === 'CONTAIN'
                    ? 'border-[#1E5B32] bg-[#1E5B32] text-white'
                    : 'border-[#E6DEC8] bg-white text-gray-700 dark:border-[#2D3844] dark:bg-[#141A20] dark:text-slate-300'
                }`}
              >
                <Minimize2 className="h-3 w-3" /> Contain / Fit Entire Image
              </button>
              <button
                type="button"
                onClick={() => onImageFitChange('COVER')}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                  effectiveFit === 'COVER'
                    ? 'border-[#A57C36] bg-[#A57C36] text-white'
                    : 'border-[#E6DEC8] bg-white text-gray-700 dark:border-[#2D3844] dark:bg-[#141A20] dark:text-slate-300'
                }`}
              >
                <Maximize2 className="h-3 w-3" /> Cover / Fill Frame
              </button>
            </div>
          )}

          {onImagePositionChange && effectiveFit === 'COVER' && (
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-gray-600 dark:text-slate-300">
                Focal Point:
              </span>
              <select
                aria-label="Image Focal Point"
                value={imagePosition}
                onChange={(e) => onImagePositionChange(e.target.value as ImageFocalPosition)}
                className="rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1 text-[11px] font-semibold dark:border-[#2D3844] dark:bg-[#141A20]"
              >
                {IMAGE_FOCAL_POSITIONS.map((pos) => (
                  <option key={pos} value={pos}>
                    {pos.charAt(0).toUpperCase() + pos.slice(1)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* Responsive Pre-Publish Preview */}
      {value && (
        <div className="space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">
            Live Frame Preview ({effectiveFit === 'CONTAIN' ? 'Fit Entire Image' : `Cover • ${imagePosition}`})
          </div>
          <div
            className={`w-full overflow-hidden rounded-xl border border-[#E6DEC8] bg-white dark:border-[#2D3844] dark:bg-[#0B0F13] ${
              previewAspectClass || aspectByGuide[guideKey] || 'aspect-[16/9]'
            }`}
          >
            <img
              src={value}
              alt={`${guide.label} preview`}
              className={`h-full w-full ${
                effectiveFit === 'CONTAIN'
                  ? 'object-contain'
                  : `object-cover ${objectPositionClass[imagePosition] || 'object-center'}`
              }`}
            />
          </div>
        </div>
      )}
    </div>
  );
}

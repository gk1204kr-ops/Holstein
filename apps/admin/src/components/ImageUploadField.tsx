'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Info,
  Maximize2,
  Minimize2,
  Monitor,
  Smartphone,
  Upload,
} from 'lucide-react';
import {
  CMS_IMAGE_GUIDES,
  IMAGE_FOCAL_POSITIONS,
  ImageDisplayMode,
  ImageFocalPosition,
} from '@holstein/constants';
import { adminApiClient } from '@/lib/api';

interface ImageUploadFieldProps {
  label: string;
  required?: boolean;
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
  required = false,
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
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [naturalDims, setNaturalDims] = useState<{ w: number; h: number } | null>(null);

  const guide = CMS_IMAGE_GUIDES[guideKey] || CMS_IMAGE_GUIDES.SECTION_WIDE_BANNER;
  const effectiveFit = imageFit || guide.defaultFit;

  useEffect(() => {
    setNaturalDims(null);
  }, [value]);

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
    if (file.size > guide.maxBytes) {
      setUploadError(`File exceeds the ${guide.maxFileSize} limit. Please choose a smaller image.`);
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

  const actualRatio = naturalDims && naturalDims.h > 0 ? naturalDims.w / naturalDims.h : null;
  const ratioMismatch =
    actualRatio !== null &&
    Math.abs(actualRatio - guide.expectedRatio) / guide.expectedRatio > 0.3;

  return (
    <div className="space-y-3 rounded-2xl border border-[#E6DEC8] bg-[#FAF8F3]/70 p-4 text-xs dark:border-[#242E38] dark:bg-[#192028]/70">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="font-bold text-gray-800 dark:text-slate-100">
          {label}{' '}
          {required ? (
            <span className="text-red-600 dark:text-red-400">*</span>
          ) : (
            <span className="font-normal text-gray-500 dark:text-slate-400">(Optional)</span>
          )}
        </label>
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

      {/* Structured, Spaced Image Upload Guidelines */}
      <div className="space-y-2 rounded-xl border border-[#E6DEC8]/90 bg-white/95 p-3.5 dark:border-[#2D3844] dark:bg-[#141A20]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE9D8] pb-2 dark:border-[#242E38]">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#8D682B] dark:text-[#E5BD6B]">
            <Info className="h-3.5 w-3.5 shrink-0" />
            Image Upload Guidelines — {guide.label}
          </span>
          <span className="rounded-full bg-[#FDF3DB] px-2 py-0.5 text-[10px] font-bold text-[#8F6828] dark:bg-white/10 dark:text-[#E5BD6B]">
            {guide.layoutType}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-x-5 gap-y-2 text-[11px] text-gray-600 dark:text-slate-300 sm:grid-cols-2">
          <div>
            <span className="font-semibold text-gray-800 dark:text-white">Recommended Size: </span>
            <span>{guide.recommendedDimensions}</span>
          </div>
          <div>
            <span className="font-semibold text-gray-800 dark:text-white">Aspect Ratio: </span>
            <span>{guide.aspectRatio}</span>
          </div>
          <div>
            <span className="font-semibold text-gray-800 dark:text-white">Supported Formats: </span>
            <span>{guide.formats}</span>
          </div>
          <div>
            <span className="font-semibold text-gray-800 dark:text-white">Max File Size: </span>
            <span>{guide.maxFileSize}</span>
          </div>
          <div className="sm:col-span-2">
            <span className="font-semibold text-gray-800 dark:text-white">Display &amp; Cropping: </span>
            <span>
              {guide.defaultFit === 'CONTAIN' ? 'Contain / Fit Entire Image' : 'Cover / Fill Frame'} —{' '}
              {guide.croppingNote}
            </span>
          </div>
        </div>

        <p className="text-[11px] leading-relaxed text-gray-500 dark:text-slate-400">
          {guide.guidance}
        </p>

        {onImageFitChange && (
          <div className="grid gap-2 rounded-lg bg-[#FAF8F3] p-2.5 text-[10px] text-gray-600 dark:bg-[#192028] dark:text-slate-300 sm:grid-cols-2">
            <div>
              <strong className="text-gray-800 dark:text-white">Contain / Fit Entire Image:</strong> Shows
              100% of the image with zero cropping; may show neutral margins if ratio differs.
            </div>
            <div>
              <strong className="text-gray-800 dark:text-white">Cover / Fill Frame:</strong> Fills edge to
              edge; minor side or top/bottom cropping may occur.
            </div>
          </div>
        )}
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

      {/* Non-blocking Aspect Ratio Mismatch Warning */}
      {ratioMismatch && naturalDims && actualRatio !== null && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-[11px] text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <strong>Aspect Ratio Notice:</strong> Uploaded image is {naturalDims.w}×{naturalDims.h} px (
            {actualRatio.toFixed(2)}:1), while {guide.recommendedDimensions} ({guide.aspectRatio}) is
            recommended. Using <strong>Contain / Fit Entire Image</strong> ensures nothing is cropped.
          </div>
        </div>
      )}

      {/* Responsive Desktop & Mobile Pre-Publish Preview */}
      {value && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">
              Preview ({effectiveFit === 'CONTAIN' ? 'Contain — Full Image' : `Cover • ${imagePosition}`})
              {naturalDims ? ` • ${naturalDims.w}×${naturalDims.h} px` : ''}
            </span>
            <div className="flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white p-0.5 dark:border-[#2D3844] dark:bg-[#141A20]">
              <button
                type="button"
                onClick={() => setPreviewDevice('desktop')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                  previewDevice === 'desktop'
                    ? 'bg-[#A57C36] text-white'
                    : 'text-gray-600 dark:text-slate-300'
                }`}
              >
                <Monitor className="h-3 w-3" /> Desktop
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('mobile')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                  previewDevice === 'mobile'
                    ? 'bg-[#A57C36] text-white'
                    : 'text-gray-600 dark:text-slate-300'
                }`}
              >
                <Smartphone className="h-3 w-3" /> Mobile
              </button>
            </div>
          </div>

          <div
            className={`mx-auto overflow-hidden rounded-xl border border-[#E6DEC8] bg-white dark:border-[#2D3844] dark:bg-[#0B0F13] ${
              previewDevice === 'mobile'
                ? 'w-full max-w-[240px] aspect-[16/10]'
                : `w-full ${previewAspectClass || aspectByGuide[guideKey] || 'aspect-[16/9]'}`
            }`}
          >
            <img
              src={value}
              alt={`${guide.label} preview`}
              onLoad={(e) => {
                const img = e.currentTarget;
                if (img.naturalWidth && img.naturalHeight) {
                  setNaturalDims({ w: img.naturalWidth, h: img.naturalHeight });
                }
              }}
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

'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Play, Volume2 } from 'lucide-react';
import type { TestimonialDTO } from '@holstein/shared-types';

function extractYouTubeId(url?: string): string | null {
  if (!url) return null;
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
}

function getThumbnailUrl(t: TestimonialDTO, ytId: string | null): string | null {
  if (ytId) return `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
  return t.avatarUrl || null;
}

export function VideoTestimonialsCarousel({ testimonials }: { testimonials: TestimonialDTO[] }) {
  const videoItems = testimonials
    .map((t) => ({ ...t, youtubeId: extractYouTubeId(t.videoUrl) }))
    .filter((t) => Boolean(t.youtubeId || t.videoUrl));

  const [activeIndex, setActiveIndex] = useState(0);
  const [supportsHover, setSupportsHover] = useState(false);
  const [hoveredPlay, setHoveredPlay] = useState(false);
  const [explicitPlay, setExplicitPlay] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const sync = () => setSupportsHover(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    setHoveredPlay(false);
    setExplicitPlay(false);
  }, [activeIndex]);

  if (videoItems.length === 0) return null;

  const current = videoItems[activeIndex % videoItems.length];
  const goPrev = () => setActiveIndex((i) => (i - 1 + videoItems.length) % videoItems.length);
  const goNext = () => setActiveIndex((i) => (i + 1) % videoItems.length);

  const isPlaying = explicitPlay || hoveredPlay;
  const isMutedPreview = hoveredPlay && !explicitPlay;
  const thumb = getThumbnailUrl(current, current.youtubeId);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Main Featured Large Video Card */}
      <div
        className="relative overflow-hidden rounded-3xl bg-[#0F172A] shadow-2xl ring-1 ring-[#E8D7B8]"
        onMouseEnter={() => {
          if (supportsHover && !explicitPlay) {
            setHoveredPlay(true);
            videoRef.current?.play().catch(() => {});
          }
        }}
        onMouseLeave={() => {
          if (supportsHover && !explicitPlay) {
            setHoveredPlay(false);
            videoRef.current?.pause();
          }
        }}
      >
        <div className="relative aspect-[16/9] min-h-[260px] w-full sm:min-h-[380px] lg:min-h-[480px]">
          {current.youtubeId ? (
            isPlaying ? (
              <iframe
                key={`${current.youtubeId}-${isMutedPreview ? 'mute' : 'sound'}`}
                src={`https://www.youtube.com/embed/${current.youtubeId}?rel=0&modestbranding=1&autoplay=1&mute=${
                  isMutedPreview ? '1' : '0'
                }&controls=1`}
                title={current.authorName}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full"
              />
            ) : (
              <div className="relative h-full w-full">
                {thumb && (
                  <img
                    src={thumb}
                    alt={current.authorName}
                    className="h-full w-full object-cover"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/30" />
                <button
                  type="button"
                  onClick={() => setExplicitPlay(true)}
                  aria-label={`Play video: ${current.authorName}`}
                  className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white transition hover:scale-105"
                >
                  <span className="flex h-16 w-16 items-center justify-center rounded-full bg-red-600 shadow-2xl ring-4 ring-white/30 sm:h-20 sm:w-20">
                    <Play className="ml-1 h-7 w-7 fill-white text-white sm:h-8 sm:w-8" />
                  </span>
                  <span className="rounded-full bg-black/65 px-4 py-1 text-xs font-semibold backdrop-blur">
                    {supportsHover ? 'Hover to preview • Click to watch with sound' : 'Tap to play testimonial video'}
                  </span>
                </button>
              </div>
            )
          ) : (
            <video
              ref={videoRef}
              src={current.videoUrl}
              controls
              muted={isMutedPreview}
              playsInline
              poster={current.avatarUrl}
              onClick={() => setExplicitPlay(true)}
              className="h-full w-full object-cover"
            />
          )}

          {isMutedPreview && (
            <button
              type="button"
              onClick={() => setExplicitPlay(true)}
              className="absolute bottom-4 right-4 z-20 inline-flex items-center gap-1.5 rounded-full bg-black/75 px-3.5 py-1.5 text-xs font-bold text-white backdrop-blur transition hover:bg-[#1E5B32]"
            >
              <Volume2 className="h-3.5 w-3.5" /> Unmute &amp; Watch Full Video
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous Video"
          className="absolute left-3 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/95 p-2.5 text-gray-900 shadow-lg transition hover:bg-white sm:left-4 sm:p-3"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={goNext}
          aria-label="Next Video"
          className="absolute right-3 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/95 p-2.5 text-gray-900 shadow-lg transition hover:bg-white sm:right-4 sm:p-3"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Caption & Responsive Card Thumbnails Strip */}
      <div className="space-y-4">
        <div className="text-center">
          <h3 className="text-lg font-bold text-gray-900 sm:text-xl">{current.authorName}</h3>
          <p className="text-xs font-semibold text-[#A37835] sm:text-sm">
            {current.authorRole}
            {current.location ? ` • ${current.location}` : ''}
          </p>
          {current.quote && (
            <p className="mx-auto mt-2 max-w-2xl text-xs text-gray-600 sm:text-sm">{current.quote}</p>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {videoItems.map((item, idx) => {
            const itemThumb = getThumbnailUrl(item, item.youtubeId);
            const active = idx === activeIndex;
            return (
              <button
                key={item._id}
                type="button"
                onClick={() => {
                  setActiveIndex(idx);
                  setExplicitPlay(true);
                }}
                className={`group flex items-center gap-3 rounded-2xl border p-3 text-left transition ${
                  active
                    ? 'border-[#A37835] bg-[#FAF6ED] shadow-md'
                    : 'border-[#E8D7B8] bg-white hover:border-[#A37835]/60 hover:bg-[#FAF6ED]/60'
                }`}
              >
                <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl bg-gray-900">
                  {itemThumb ? (
                    <img
                      src={itemThumb}
                      alt={item.authorName}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : null}
                  <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                    <Play className="h-5 w-5 fill-white text-white" />
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="line-clamp-2 text-xs font-bold text-gray-900 sm:text-sm">
                    {item.authorName}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] font-medium text-[#A37835]">
                    {item.authorRole}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

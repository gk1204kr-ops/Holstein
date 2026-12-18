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
  if (t.avatarUrl) return t.avatarUrl;
  if (ytId) return `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
  return null;
}

export function VideoTestimonialsCarousel({ testimonials }: { testimonials: TestimonialDTO[] }) {
  const videoItems = testimonials
    .filter(
      (t) =>
        t.authorRole !== 'Haryana Dairy Farmers' &&
        !String(t.videoUrl || '').includes('Lkdp34kR5_U'),
    )
    .map((t) => ({ ...t, youtubeId: extractYouTubeId(t.videoUrl) }))
    .filter((t) => Boolean(t.youtubeId || t.videoUrl));

  const [activeIndex, setActiveIndex] = useState(0);
  const [supportsHover, setSupportsHover] = useState(false);
  const [hoveredPlay, setHoveredPlay] = useState(false);
  const [explicitPlay, setExplicitPlay] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const touchStartX = useRef<number | null>(null);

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

  const safeIdx = activeIndex % videoItems.length;
  const current = videoItems[safeIdx];
  const goPrev = () => setActiveIndex((i) => (i - 1 + videoItems.length) % videoItems.length);
  const goNext = () => setActiveIndex((i) => (i + 1) % videoItems.length);

  const isPlaying = explicitPlay || hoveredPlay;
  const isMutedPreview = hoveredPlay && !explicitPlay;
  const thumb = getThumbnailUrl(current, current.youtubeId);

  return (
    <div
      className="w-full overflow-hidden"
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null || videoItems.length <= 1) return;
        const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
        const delta = touchStartX.current - endX;
        if (Math.abs(delta) > 45) {
          if (delta > 0) goNext();
          else goPrev();
        }
        touchStartX.current = null;
      }}
    >
      {/* Full Available Width Balanced Showcase Grid (zero side voids, zero overflow) */}
      <div className="grid items-stretch gap-6 lg:grid-cols-12">
        {/* Main 16:9 Featured Video Player */}
        <div
          className="flex flex-col overflow-hidden rounded-3xl border border-[#E8D7B8] bg-[#0F172A] shadow-xl lg:col-span-7"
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
          <div className="relative aspect-video w-full overflow-hidden bg-black">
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
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/20" />
                  <button
                    type="button"
                    onClick={() => setExplicitPlay(true)}
                    aria-label={`Play video: ${current.authorName}`}
                    className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 text-white transition hover:scale-105"
                  >
                    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-red-600 shadow-2xl ring-4 ring-white/30 sm:h-16 sm:w-16">
                      <Play className="ml-0.5 h-6 w-6 fill-white text-white" />
                    </span>
                    <span className="rounded-full bg-black/65 px-3.5 py-1 text-[11px] font-semibold backdrop-blur">
                      {supportsHover
                        ? 'Hover to preview • Click for full audio'
                        : 'Tap to play or swipe for next'}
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
                className="absolute bottom-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-full bg-black/80 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur transition hover:bg-[#1E5B32]"
              >
                <Volume2 className="h-3.5 w-3.5" /> Unmute Audio
              </button>
            )}

            {videoItems.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous Video"
                  className="absolute left-2.5 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/95 p-2 text-gray-900 shadow-lg transition hover:bg-white sm:left-3 sm:p-2.5"
                >
                  <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
                </button>

                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next Video"
                  className="absolute right-2.5 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/95 p-2 text-gray-900 shadow-lg transition hover:bg-white sm:right-3 sm:p-2.5"
                >
                  <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
                </button>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FAF6ED] px-4 py-3.5 text-left sm:px-5">
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-sm font-bold text-[#111827] sm:text-base">
                {current.authorName}
              </h3>
              <p className="truncate text-xs font-medium text-[#A37835]">
                {current.authorRole}
                {current.location ? ` • ${current.location}` : ''}
              </p>
              {current.quote && (
                <p className="mt-1 line-clamp-1 text-xs text-gray-600">{current.quote}</p>
              )}
            </div>
            <span className="shrink-0 rounded-full border border-[#E8D7B8] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#7A561E]">
              {safeIdx + 1} / {videoItems.length}
            </span>
          </div>
        </div>

        {/* Right Side Playlist Cards (spans full remaining width on desktop, clean grid on tablet/mobile) */}
        <div className="flex flex-col justify-between gap-2.5 lg:col-span-5">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
            {videoItems.map((item, idx) => {
              const itemThumb = getThumbnailUrl(item, item.youtubeId);
              const active = idx === safeIdx;
              return (
                <button
                  key={item._id}
                  type="button"
                  onClick={() => {
                    setActiveIndex(idx);
                    setExplicitPlay(true);
                  }}
                  className={`group flex w-full items-center gap-3 overflow-hidden rounded-2xl border p-2.5 text-left transition ${
                    active
                      ? 'border-[#A37835] bg-[#FAF6ED] shadow-sm'
                      : 'border-[#E8D7B8] bg-white hover:border-[#A37835]/60 hover:bg-[#FAF6ED]/60'
                  }`}
                >
                  <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-xl bg-gray-900">
                    {itemThumb && (
                      <img
                        src={itemThumb}
                        alt={item.authorName}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    )}
                    <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                      <Play className="h-4 w-4 fill-white text-white" />
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="line-clamp-2 text-xs font-bold leading-snug text-gray-900">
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
    </div>
  );
}

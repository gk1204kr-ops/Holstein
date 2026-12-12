'use client';

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { TestimonialDTO } from '@holstein/shared-types';

function extractYouTubeId(url?: string): string | null {
  if (!url) return null;
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
}

export function VideoTestimonialsCarousel({ testimonials }: { testimonials: TestimonialDTO[] }) {
  const videoItems = testimonials
    .map((t) => ({ ...t, youtubeId: extractYouTubeId(t.videoUrl) }))
    .filter((t): t is TestimonialDTO & { youtubeId: string } => Boolean(t.youtubeId));

  const [activeIndex, setActiveIndex] = useState(0);

  if (videoItems.length === 0) return null;

  const current = videoItems[activeIndex % videoItems.length];
  const goPrev = () => setActiveIndex((i) => (i - 1 + videoItems.length) % videoItems.length);
  const goNext = () => setActiveIndex((i) => (i + 1) % videoItems.length);

  return (
    <div className="mx-auto max-w-4xl">
      <div className="relative overflow-hidden rounded-3xl bg-[#111827] shadow-2xl ring-1 ring-[#E8D7B8]">
        <div className="aspect-video w-full">
          <iframe
            key={current.youtubeId}
            src={`https://www.youtube.com/embed/${current.youtubeId}?rel=0&modestbranding=1`}
            title={current.authorName}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="h-full w-full"
          />
        </div>

        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous Video"
          className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2.5 text-gray-900 shadow-lg transition hover:bg-white"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={goNext}
          aria-label="Next Video"
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2.5 text-gray-900 shadow-lg transition hover:bg-white"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <div className="mt-4 flex flex-col items-center gap-3 text-center">
        <div>
          <h3 className="text-base font-bold text-gray-900">{current.authorName}</h3>
          <p className="text-xs font-medium text-[#A37835]">{current.authorRole}</p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-[#E8D7B8] bg-[#FAF6ED] px-3.5 py-2">
          {videoItems.map((item, idx) => (
            <button
              key={item._id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`Select video ${idx + 1}`}
              className={`h-2.5 rounded-full transition-all duration-200 ${
                idx === activeIndex ? 'w-7 bg-[#A37835]' : 'w-2.5 bg-[#D4C3A3] hover:bg-[#A37835]/60'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

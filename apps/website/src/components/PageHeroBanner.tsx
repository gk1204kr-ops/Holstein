import React from 'react';
import Link from 'next/link';

export function PageHeroBanner({
  imageUrl,
  alt = 'Holstein Nutrition Banner',
  badge,
  title,
  subtitle,
  primaryCta,
  secondaryCta,
  children,
}: {
  imageUrl: string;
  alt?: string;
  badge?: string;
  title?: string;
  subtitle?: string;
  primaryCta?: { label: string; href: string };
  secondaryCta?: { label: string; href: string };
  children?: React.ReactNode;
}) {
  const hasFooterBar = Boolean(badge || title || subtitle || primaryCta || secondaryCta || children);

  return (
    <section className="w-full overflow-hidden border-b border-[#E8D7B8] bg-[#FAF6ED]">
      {/* Pure, unobstructed responsive banner image */}
      <div className="mx-auto w-full bg-white">
        <img
          src={imageUrl}
          alt={alt}
          className="mx-auto h-auto max-h-[560px] w-full object-contain object-center"
        />
      </div>

      {/* Optional clean responsive content/CTA bar below banner (never covers banner artwork) */}
      {hasFooterBar && (
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="max-w-3xl space-y-2.5">
              {badge && (
                <span className="inline-flex items-center gap-2 rounded-full border border-[#E8D7B8] bg-white px-4 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-[#8F6526] sm:text-sm">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#B4843D]" />
                  {badge}
                </span>
              )}
              {title && (
                <h1 className="text-2xl font-extrabold tracking-tight text-[#111827] sm:text-4xl">
                  {title}
                </h1>
              )}
              {subtitle && (
                <p className="text-sm leading-relaxed text-gray-600 sm:text-base">{subtitle}</p>
              )}
            </div>

            {(primaryCta || secondaryCta) && (
              <div className="flex flex-wrap gap-3 shrink-0">
                {primaryCta && (
                  <Link
                    href={primaryCta.href}
                    className="rounded-xl bg-[#A37835] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#7A561E]"
                  >
                    {primaryCta.label}
                  </Link>
                )}
                {secondaryCta && (
                  <Link
                    href={secondaryCta.href}
                    className="rounded-xl border border-[#E8D7B8] bg-white px-5 py-3 text-sm font-bold text-[#111827] transition hover:bg-[#FAF6ED]"
                  >
                    {secondaryCta.label}
                  </Link>
                )}
              </div>
            )}
          </div>
          {children && <div className="mt-5">{children}</div>}
        </div>
      )}
    </section>
  );
}

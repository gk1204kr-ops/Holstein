'use client';

import React, { useEffect, useState } from 'react';
import { ChevronDown, Share2 } from 'lucide-react';

export interface SocialLinksConfig {
  instagram?: string;
  facebook?: string;
  x?: string;
  youtube?: string;
  whatsapp?: string;
}

const DEFAULT_SOCIAL_LINKS: Required<SocialLinksConfig> = {
  instagram: 'https://www.instagram.com/holsteinfeeds/',
  facebook: 'https://www.facebook.com/holsteinfeeds/',
  x: 'https://x.com/HolsteinFeeds',
  youtube: 'https://www.youtube.com/@holsteinfeeds',
  whatsapp: 'https://wa.me/917087416929',
};

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
      <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2Zm0 1.8A3.95 3.95 0 0 0 3.8 7.75v8.5a3.95 3.95 0 0 0 3.95 3.95h8.5a3.95 3.95 0 0 0 3.95-3.95v-8.5a3.95 3.95 0 0 0-3.95-3.95h-8.5Zm9.1 1.45a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3ZM12 6.85a5.15 5.15 0 1 1 0 10.3 5.15 5.15 0 0 1 0-10.3Zm0 1.8a3.35 3.35 0 1 0 0 6.7 3.35 3.35 0 0 0 0-6.7Z" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
      <path d="M13.5 22v-8.2h2.75l.41-3.2H13.5V8.56c0-.93.26-1.56 1.59-1.56h1.7V4.14c-.29-.04-1.3-.14-2.48-.14-2.45 0-4.13 1.5-4.13 4.24v2.36H7.4v3.2h2.78V22h3.32Z" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
    </svg>
  );
}

function YouTubeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
      <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.54 12 3.54 12 3.54s-7.5 0-9.38.51A3.02 3.02 0 0 0 .5 6.19C0 8.08 0 12 0 12s0 3.92.5 5.81a3.02 3.02 0 0 0 2.12 2.14c1.88.51 9.38.51 9.38.51s7.5 0 9.38-.51a3.02 3.02 0 0 0 2.12-2.14c.5-1.89.5-5.81.5-5.81s0-3.92-.5-5.81ZM9.6 15.6V8.4l6.25 3.6-6.25 3.6Z" />
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
      <path d="M12.04 2C6.53 2 2.05 6.48 2.05 11.99c0 1.76.46 3.48 1.33 4.99L2 22l5.14-1.35a9.95 9.95 0 0 0 4.9 1.28h.01c5.51 0 9.99-4.48 9.99-9.99A9.93 9.93 0 0 0 12.04 2Zm5.82 14.17c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.13.1-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.26-4.79-4.2-4.94-4.4-.14-.19-1.18-1.57-1.18-2.99 0-1.42.74-2.12 1.01-2.41.26-.29.58-.36.77-.36.19 0 .39.01.56.01.18 0 .42-.07.66.5.24.58.82 2.01.89 2.16.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.58.17.29.75 1.24 1.61 2.01 1.11.99 2.04 1.3 2.33 1.44.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.39-.24.65-.14.26.1 1.68.79 1.97.94.29.14.48.22.55.34.07.12.07.7-.17 1.38Z" />
    </svg>
  );
}

export function SocialToggleButton({ links }: { links?: SocialLinksConfig }) {
  const [open, setOpen] = useState(true);
  const [footerVisible, setFooterVisible] = useState(false);

  useEffect(() => {
    const footerEl = document.getElementById('site-footer');
    if (!footerEl) return;

    const observer = new IntersectionObserver(
      (entries) => {
        setFooterVisible(entries.some((e) => e.isIntersecting));
      },
      { threshold: 0.05 },
    );

    observer.observe(footerEl);
    return () => observer.disconnect();
  }, []);

  const items = [
    {
      label: 'Instagram',
      href: links?.instagram || DEFAULT_SOCIAL_LINKS.instagram,
      icon: InstagramIcon,
      bg: 'bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF]',
    },
    {
      label: 'Facebook',
      href: links?.facebook || DEFAULT_SOCIAL_LINKS.facebook,
      icon: FacebookIcon,
      bg: 'bg-[#1877F2]',
    },
    {
      label: 'X',
      href: links?.x || DEFAULT_SOCIAL_LINKS.x,
      icon: XIcon,
      bg: 'bg-[#000000]',
    },
    {
      label: 'YouTube',
      href: links?.youtube || DEFAULT_SOCIAL_LINKS.youtube,
      icon: YouTubeIcon,
      bg: 'bg-[#FF0000]',
    },
    {
      label: 'WhatsApp',
      href: links?.whatsapp || DEFAULT_SOCIAL_LINKS.whatsapp,
      icon: WhatsAppIcon,
      bg: 'bg-[#25D366]',
    },
  ];

  return (
    <aside
      aria-label="Floating Social Connect"
      className={`fixed bottom-16 right-3 z-40 flex flex-col items-end gap-2 transition-all duration-300 ease-in-out sm:right-5 md:bottom-8 ${
        footerVisible
          ? 'pointer-events-none translate-y-8 scale-90 opacity-0'
          : 'pointer-events-auto translate-y-0 scale-100 opacity-100'
      }`}
    >
      {open && (
        <div className="flex flex-col items-end gap-2">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <a
                key={item.label}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={item.label}
                title={item.label}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white p-0.5 shadow-lg transition-all duration-200 hover:scale-110 hover:shadow-xl active:scale-95 sm:h-11 sm:w-11"
              >
                <span className={`flex h-full w-full items-center justify-center rounded-full text-white ${item.bg}`}>
                  <Icon />
                </span>
              </a>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Collapse social links' : 'Expand social links'}
        aria-expanded={open}
        className="flex h-10 w-10 items-center justify-center rounded-full bg-[#A37835] text-white shadow-xl ring-2 ring-white transition hover:bg-[#7A561E] sm:h-11 sm:w-11"
      >
        {open ? <ChevronDown className="h-5 w-5" /> : <Share2 className="h-5 w-5" />}
      </button>
    </aside>
  );
}

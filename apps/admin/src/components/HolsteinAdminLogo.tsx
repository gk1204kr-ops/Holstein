import React from 'react';

interface HolsteinAdminLogoProps {
  variant?: 'sidebar' | 'light';
  collapsed?: boolean;
}

/**
 * Crisp official Holstein logo lockup matching holstein-main in dark mode
 * and crisp gold vector mark in light/collapsed modes.
 */
export function HolsteinAdminLogo({
  variant = 'sidebar',
  collapsed = false,
}: HolsteinAdminLogoProps) {
  if (variant === 'light') {
    return (
      <div className="flex items-center gap-3 select-none">
        <svg
          viewBox="0 0 64 64"
          className="h-11 w-11 shrink-0"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M27.3 56.1 A26 26 0 1 1 59.1 24.3 A23.9 23.9 0 1 0 27.3 56.1 Z"
            fill="#C49A48"
          />
          <path
            d="M26.25 47.93 A17 17 0 1 1 52.42 29.60 A16.04 16.04 0 1 0 26.25 47.93 Z"
            fill="#9E7630"
          />
          <path
            d="M31.5 28 H34.8 V34.8 H41.2 V28 H44.5 V44 H41.2 V37.6 H34.8 V44 H31.5 V28 Z"
            fill="#1F2937"
          />
        </svg>
        <div className="min-w-0 leading-tight">
          <div className="flex items-center gap-2">
            <span className="text-lg font-extrabold tracking-[0.18em] text-[#9E7630] dark:text-[#DFB664]">
              HOLSTEIN
            </span>
            <span className="rounded bg-[#F7EED8] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#8F6828] dark:bg-[#242D37] dark:text-[#DFB664]">
              ERP
            </span>
          </div>
          <div className="text-[9.5px] font-semibold uppercase tracking-[0.22em] text-gray-500">
            Feed The Future
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center text-center select-none">
      {/* Dark Theme Expanded Sidebar: Exact official logo from holstein-main */}
      {!collapsed && (
        <img
          src="https://hihello-iota.vercel.app/hl2.png"
          alt="Holstein - Feed The Future"
          className="hidden h-16 w-auto object-contain dark:block"
        />
      )}

      {/* Light Theme (or collapsed dark sidebar) crisp vector emblem */}
      <div className={collapsed ? 'flex flex-col items-center' : 'flex flex-col items-center dark:hidden'}>
        <svg
          viewBox="0 0 64 64"
          className={collapsed ? 'h-9 w-9' : 'h-12 w-12'}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Outer sweeping crescent */}
          <path
            d="M27.3 56.1 A26 26 0 1 1 59.1 24.3 A23.9 23.9 0 1 0 27.3 56.1 Z"
            className="fill-[#C59B49] dark:fill-[#E5BD6B]"
          />
          {/* Inner concentric crescent */}
          <path
            d="M26.25 47.93 A17 17 0 1 1 52.42 29.60 A16.04 16.04 0 1 0 26.25 47.93 Z"
            className="fill-[#A77D34] dark:fill-[#C89C46]"
          />
          {/* Crisp centered H */}
          <path
            d="M31.5 28 H34.8 V34.8 H41.2 V28 H44.5 V44 H41.2 V37.6 H34.8 V44 H31.5 V28 Z"
            className="fill-[#2D210E] dark:fill-[#FFFBF2]"
          />
        </svg>

        {!collapsed && (
          <div className="mt-1.5 leading-none">
            <div className="text-base font-extrabold tracking-[0.24em] text-[#9E7630] dark:text-[#E5BD6B]">
              HOLSTEIN
            </div>
            <div className="mt-1 text-[8px] font-bold uppercase tracking-[0.28em] text-[#8A7550] dark:text-[#C4A66D]">
              FEED THE FUTURE
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Check, Copy, Sparkles, Tag, X } from 'lucide-react';
import type { PromotionDTO } from '@holstein/shared-types';
import { formatCurrency } from '@holstein/shared-utils';
import { webApiClient } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';

const POST_LOGIN_FLAG = 'holstein_just_logged_in';

function shouldShowCampaign(offer: PromotionDTO, justLoggedIn: boolean): boolean {
  if (typeof window === 'undefined') return false;
  if (!offer.isActive || !offer.isPopup || offer.popupFrequency === 'DISABLED') return false;

  if (offer.popupFrequency === 'AFTER_LOGIN_ONLY') {
    return justLoggedIn && offer.showAfterLogin !== false;
  }

  // If user just logged in and campaign allows showing after login, bypass non-daily caps once
  if (justLoggedIn && offer.showAfterLogin) {
    return true;
  }

  const sessionKey = `holstein_popup_session_${offer._id}`;
  const dayKey = `holstein_popup_day_${offer._id}`;

  if (offer.popupFrequency === 'ONCE_PER_SESSION') {
    return window.sessionStorage.getItem(sessionKey) !== 'dismissed';
  }

  if (offer.popupFrequency === 'ONCE_PER_DAY') {
    const last = window.localStorage.getItem(dayKey);
    if (!last) return true;
    return Date.now() - Number(last) > 24 * 60 * 60 * 1000;
  }

  if (offer.popupFrequency === 'ALWAYS_ON_VISIT') {
    return window.sessionStorage.getItem(`${sessionKey}_page`) !== 'dismissed';
  }

  return true;
}

function recordCampaignSeen(offer: PromotionDTO) {
  if (typeof window === 'undefined') return;
  const sessionKey = `holstein_popup_session_${offer._id}`;
  const dayKey = `holstein_popup_day_${offer._id}`;
  window.sessionStorage.setItem(sessionKey, 'dismissed');
  window.sessionStorage.setItem(`${sessionKey}_page`, 'dismissed');
  window.localStorage.setItem(dayKey, String(Date.now()));
}

export function PromoPopupModal() {
  const user = useAuthStore((s) => s.user);
  const [activeOffer, setActiveOffer] = useState<PromotionDTO | null>(null);
  const [copied, setCopied] = useState(false);

  const { data: popups = [] } = useQuery({
    queryKey: ['public-active-popups'],
    queryFn: async () => (await webApiClient.catalog.getActivePopups()).data,
    staleTime: 60 * 1000,
  });

  useEffect(() => {
    if (!popups || popups.length === 0 || typeof window === 'undefined') return;
    const justLoggedIn = window.sessionStorage.getItem(POST_LOGIN_FLAG) === '1';

    const timer = setTimeout(() => {
      const candidate = popups.find((p) => shouldShowCampaign(p, justLoggedIn));
      if (candidate) {
        setActiveOffer(candidate);
        if (justLoggedIn) {
          window.sessionStorage.removeItem(POST_LOGIN_FLAG);
        }
      }
    }, justLoggedIn ? 450 : 1200);

    return () => clearTimeout(timer);
  }, [popups, user?._id]);

  const dismiss = () => {
    if (activeOffer) {
      recordCampaignSeen(activeOffer);
    }
    setActiveOffer(null);
  };

  const handleCopyCode = async () => {
    if (!activeOffer) return;
    try {
      await navigator.clipboard.writeText(activeOffer.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  if (!activeOffer) return null;

  const badgeText =
    activeOffer.discountType === 'PERCENT'
      ? `FLAT ${activeOffer.discountValue}% OFF`
      : `SAVE ${formatCurrency(activeOffer.discountValue)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={dismiss}
      role="dialog"
      aria-modal="true"
      aria-labelledby="promo-popup-title"
    >
      <div
        className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-[#E6DEC8] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close offer popup"
          className="absolute right-3 top-3 z-10 rounded-full bg-white/95 p-2 text-gray-700 shadow-md transition hover:bg-gray-100"
        >
          <X className="h-4 w-4" />
        </button>

        {activeOffer.popupImageUrl && (
          <div className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden bg-[#1E5B32]">
            <img
              src={activeOffer.popupImageUrl}
              alt={activeOffer.popupTitle || activeOffer.title}
              className={`h-full w-full ${
                activeOffer.popupImageFit === 'COVER' ? 'object-cover' : 'object-contain bg-[#FAF6ED]'
              }`}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
            <div className="absolute bottom-3 left-5 right-5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E2B86B] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#2D210E]">
                <Sparkles className="h-3 w-3" /> {badgeText}
              </span>
              {activeOffer.minOrderAmount > 0 && (
                <span className="rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white">
                  Min Order {formatCurrency(activeOffer.minOrderAmount)}
                </span>
              )}
            </div>
          </div>
        )}

        <div className="p-6 sm:p-7">
          {!activeOffer.popupImageUrl && (
            <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-[#FDF3DB] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#8F6828]">
              <Sparkles className="h-3 w-3" /> {badgeText}
            </span>
          )}

          {activeOffer.popupSubtitle && (
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#A37835]">
              {activeOffer.popupSubtitle}
            </p>
          )}
          <h3 id="promo-popup-title" className="mt-1 text-xl font-extrabold text-gray-900 sm:text-2xl">
            {activeOffer.popupTitle || activeOffer.title}
          </h3>
          {(activeOffer.popupDescription || activeOffer.description) && (
            <p className="mt-2 text-sm leading-relaxed text-gray-600">
              {activeOffer.popupDescription || activeOffer.description}
            </p>
          )}

          {/* Coupon Copy Box */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-[#C99C4D] bg-[#FAF6ED] px-4 py-3">
            <div className="flex items-center gap-2.5">
              <Tag className="h-4 w-4 text-[#A37835]" />
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                  Promo Code
                </div>
                <div className="font-mono text-base font-extrabold tracking-wide text-[#111827]">
                  {activeOffer.code}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-[#7A561E] shadow-sm transition hover:bg-[#FDF3DB]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-green-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied!' : 'Copy Code'}
            </button>
          </div>

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <Link
              href={activeOffer.popupCtaLink || '/products'}
              onClick={dismiss}
              className="flex-1 rounded-xl bg-[#1E5B32] px-5 py-3 text-center text-sm font-bold text-white transition hover:bg-[#164626]"
            >
              {activeOffer.popupCtaText || 'Shop Products & Save'}
            </Link>
            <button
              type="button"
              onClick={dismiss}
              className="rounded-xl border border-[#E6DEC8] px-4 py-3 text-sm font-semibold text-gray-600 hover:bg-[#FAF8F3]"
            >
              Maybe Later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

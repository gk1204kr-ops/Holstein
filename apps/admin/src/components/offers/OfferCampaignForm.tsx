'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckSquare, Save, Sparkles, Tag } from 'lucide-react';
import { ImageDisplayMode, ImageFocalPosition, POPUP_FREQUENCIES } from '@holstein/constants';
import type { PromotionDTO } from '@holstein/shared-types';
import { adminApiClient } from '@/lib/api';
import { ImageUploadField } from '@/components/ImageUploadField';
import { validateOfferForm } from '@/lib/validation';
import { formatLabel } from '@/lib/formatLabel';

interface OfferFormState {
  code: string;
  title: string;
  description: string;
  discountType: 'PERCENT' | 'FLAT';
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount: string;
  validFrom: string;
  validTo: string;
  usageLimit: string;
  singleUsePerCustomer: boolean;
  perCustomerLimit: string;
  applicableCategoryIds: string[];
  applicableProductIds: string[];
  isPopup: boolean;
  popupTitle: string;
  popupSubtitle: string;
  popupDescription: string;
  popupImageUrl: string;
  popupImageFit: ImageDisplayMode;
  popupImagePosition: ImageFocalPosition;
  popupCtaText: string;
  popupCtaLink: string;
  popupFrequency: string;
  priority: number;
  isActive: boolean;
}

const createEmptyOffer = (): OfferFormState => ({
  code: '',
  title: '',
  description: '',
  discountType: 'PERCENT',
  discountValue: 10,
  minOrderAmount: 1000,
  maxDiscountAmount: '1500',
  validFrom: new Date().toISOString().slice(0, 10),
  validTo: new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10),
  usageLimit: '',
  singleUsePerCustomer: false,
  perCustomerLimit: '',
  applicableCategoryIds: [],
  applicableProductIds: [],
  isPopup: true,
  popupTitle: '',
  popupSubtitle: 'LIMITED TIME OFFER',
  popupDescription: '',
  popupImageUrl: '',
  popupImageFit: 'CONTAIN',
  popupImagePosition: 'center',
  popupCtaText: 'Shop Now & Apply Code',
  popupCtaLink: '/products',
  popupFrequency: 'ONCE_PER_SESSION',
  priority: 10,
  isActive: true,
});

export function OfferCampaignForm({ offerId }: { offerId?: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<OfferFormState>(() => createEmptyOffer());
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const { data: offers = [], isLoading: offersLoading } = useQuery({
    queryKey: ['admin-promotions'],
    queryFn: async () => (await adminApiClient.catalog.getPromotions({ includeInactive: true })).data,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => (await adminApiClient.catalog.getCategories()).data,
  });

  const { data: productsRes } = useQuery({
    queryKey: ['admin-products-list-for-offers'],
    queryFn: async () => adminApiClient.catalog.getProducts({ includeInactive: true, limit: 200 }),
  });
  const products = productsRes?.data || [];

  const editingOffer: PromotionDTO | undefined = useMemo(
    () => (offerId ? offers.find((o) => o._id === offerId) : undefined),
    [offerId, offers],
  );

  useEffect(() => {
    if (!editingOffer) return;
    setForm({
      code: editingOffer.code,
      title: editingOffer.title,
      description: editingOffer.description || '',
      discountType: editingOffer.discountType,
      discountValue: editingOffer.discountValue,
      minOrderAmount: editingOffer.minOrderAmount || 0,
      maxDiscountAmount: editingOffer.maxDiscountAmount ? String(editingOffer.maxDiscountAmount) : '',
      validFrom: editingOffer.validFrom ? new Date(editingOffer.validFrom).toISOString().slice(0, 10) : '',
      validTo: editingOffer.validTo ? new Date(editingOffer.validTo).toISOString().slice(0, 10) : '',
      usageLimit: editingOffer.usageLimit ? String(editingOffer.usageLimit) : '',
      singleUsePerCustomer: Boolean(editingOffer.singleUsePerCustomer),
      perCustomerLimit: editingOffer.perCustomerLimit ? String(editingOffer.perCustomerLimit) : '',
      applicableCategoryIds: (editingOffer.applicableCategoryIds || []).map(String),
      applicableProductIds: (editingOffer.applicableProductIds || []).map(String),
      isPopup: Boolean(editingOffer.isPopup),
      popupTitle: editingOffer.popupTitle || editingOffer.title || '',
      popupSubtitle: editingOffer.popupSubtitle || '',
      popupDescription: editingOffer.popupDescription || editingOffer.description || '',
      popupImageUrl: editingOffer.popupImageUrl || '',
      popupImageFit: editingOffer.popupImageFit || 'CONTAIN',
      popupImagePosition: editingOffer.popupImagePosition || 'center',
      popupCtaText: editingOffer.popupCtaText || 'Shop & Redeem Offer',
      popupCtaLink: editingOffer.popupCtaLink || '/products',
      popupFrequency: editingOffer.popupFrequency || 'ONCE_PER_SESSION',
      priority: editingOffer.priority ?? 0,
      isActive: editingOffer.isActive !== false,
    });
  }, [editingOffer]);

  // Products belonging ONLY to the currently selected categories
  const filteredCategoryProducts = useMemo(() => {
    if (form.applicableCategoryIds.length === 0) return [];
    const selectedSet = new Set(form.applicableCategoryIds);
    return products.filter((p) => selectedSet.has(String(p.categoryId)));
  }, [products, form.applicableCategoryIds]);

  const allCategoriesSelected =
    categories.length > 0 && form.applicableCategoryIds.length === categories.length;

  const allMatchingProductsSelected =
    filteredCategoryProducts.length > 0 &&
    filteredCategoryProducts.every((p) => form.applicableProductIds.includes(p._id));

  const toggleCategory = (categoryId: string) => {
    setForm((prev) => {
      const exists = prev.applicableCategoryIds.includes(categoryId);
      const nextCategories = exists
        ? prev.applicableCategoryIds.filter((c) => c !== categoryId)
        : [...prev.applicableCategoryIds, categoryId];
      const nextCatSet = new Set(nextCategories);
      const validProductIds = new Set(
        products.filter((p) => nextCatSet.has(String(p.categoryId))).map((p) => p._id),
      );
      return {
        ...prev,
        applicableCategoryIds: nextCategories,
        applicableProductIds: prev.applicableProductIds.filter((pid) => validProductIds.has(pid)),
      };
    });
  };

  const toggleSelectAllCategories = (checked: boolean) => {
    if (!checked) {
      setForm((prev) => ({
        ...prev,
        applicableCategoryIds: [],
        applicableProductIds: [],
      }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      applicableCategoryIds: categories.map((c) => c._id),
    }));
  };

  const toggleProduct = (productId: string) => {
    setForm((prev) => ({
      ...prev,
      applicableProductIds: prev.applicableProductIds.includes(productId)
        ? prev.applicableProductIds.filter((id) => id !== productId)
        : [...prev.applicableProductIds, productId],
    }));
  };

  const toggleSelectAllProducts = (checked: boolean) => {
    if (!checked) {
      setForm((prev) => ({ ...prev, applicableProductIds: [] }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      applicableProductIds: filteredCategoryProducts.map((p) => p._id),
    }));
  };

  const saveOffer = useMutation({
    mutationFn: () => {
      validateOfferForm(form);
      const payload = {
        code: form.code.trim().toUpperCase(),
        title: form.title.trim(),
        description: form.description.trim() || undefined,
        discountType: form.discountType,
        discountValue: Number(form.discountValue),
        minOrderAmount: Number(form.minOrderAmount) || 0,
        maxDiscountAmount: form.maxDiscountAmount ? Number(form.maxDiscountAmount) : null,
        validFrom: new Date(form.validFrom).toISOString(),
        validTo: new Date(`${form.validTo}T23:59:59`).toISOString(),
        usageLimit: form.usageLimit ? Number(form.usageLimit) : null,
        singleUsePerCustomer: form.singleUsePerCustomer,
        perCustomerLimit: form.perCustomerLimit ? Number(form.perCustomerLimit) : null,
        applicableCategoryIds: form.applicableCategoryIds,
        applicableProductIds: form.applicableProductIds,
        isPopup: form.isPopup,
        popupTitle: form.popupTitle.trim() || form.title.trim(),
        popupSubtitle: form.popupSubtitle.trim() || undefined,
        popupDescription: form.popupDescription.trim() || form.description.trim() || undefined,
        popupImageUrl: form.popupImageUrl.trim() || '',
        popupImageFit: form.popupImageFit,
        popupImagePosition: form.popupImagePosition,
        popupCtaText: form.popupCtaText.trim() || 'Shop Now',
        popupCtaLink: form.popupCtaLink.trim() || '/products',
        popupFrequency: form.popupFrequency,
        showAfterLogin: true, // Decided workflow: popups always show when customers visit or log in
        priority: Number(form.priority) || 0,
        isActive: form.isActive,
      };
      if (editingOffer) {
        return adminApiClient.catalog.updatePromotion(editingOffer._id, payload);
      }
      return adminApiClient.catalog.createPromotion(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-promotions'] });
      router.push('/offers');
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message || 'Could not save offer details.' });
    },
  });

  if (offerId && offersLoading) {
    return (
      <div className="flex flex-1 items-center justify-center rounded-2xl border border-[#E6DEC8] bg-white p-12 text-sm text-gray-500 dark:border-[#242E38] dark:bg-[#141A20]">
        Loading offer details...
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6DEC8] bg-white px-5 py-4 shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push('/offers')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 text-xs font-bold text-gray-700 hover:bg-[#EFE7D4] dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-200"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Offers
          </button>
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900 dark:text-white">
              <Tag className="h-5 w-5 text-[#A57C36]" />
              {editingOffer ? `Edit Offer: ${editingOffer.code}` : 'Create New Offer & Website Popup'}
            </h1>
            <p className="text-xs text-gray-500 dark:text-slate-400">
              Set discount rules, choose applicable categories and products, and configure the promotional popup.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={!form.code.trim() || !form.title.trim() || saveOffer.isPending}
          onClick={() => saveOffer.mutate()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#1E5B32] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#174826] disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saveOffer.isPending
            ? 'Saving...'
            : editingOffer
              ? 'Save Offer Changes'
              : 'Publish Offer & Popup'}
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300">
          {feedback.text}
        </div>
      )}

      {/* Main Offer Rules */}
      <div className="rounded-2xl border border-[#E6DEC8] bg-white p-6 text-sm shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
        <h2 className="mb-4 text-base font-bold text-gray-900 dark:text-white">
          1. Coupon Code &amp; Discount Rules
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-bold">
              Coupon Code <span className="text-red-500">*</span>
            </label>
            <input
              value={form.code}
              onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
              placeholder="HOLSTEIN10"
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2 font-mono uppercase"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-bold">
              Offer Name <span className="text-red-500">*</span>
            </label>
            <input
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="10% Off Dairy Nutrition Orders Above ₹3,000"
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Discount Type</label>
            <select
              value={form.discountType}
              onChange={(e) => setForm((p) => ({ ...p, discountType: e.target.value as 'PERCENT' | 'FLAT' }))}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            >
              <option value="PERCENT">Percentage (%)</option>
              <option value="FLAT">Flat Amount (₹)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">
              Discount Value ({form.discountType === 'PERCENT' ? '%' : '₹'}) <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              value={form.discountValue}
              onChange={(e) => setForm((p) => ({ ...p, discountValue: Number(e.target.value) }))}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Minimum Order Amount (₹)</label>
            <input
              type="number"
              value={form.minOrderAmount}
              onChange={(e) => setForm((p) => ({ ...p, minOrderAmount: Number(e.target.value) }))}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Max Discount Limit (₹, optional)</label>
            <input
              type="number"
              value={form.maxDiscountAmount}
              onChange={(e) => setForm((p) => ({ ...p, maxDiscountAmount: e.target.value }))}
              placeholder="No cap"
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Total Uses Allowed</label>
            <input
              type="number"
              value={form.usageLimit}
              onChange={(e) => setForm((p) => ({ ...p, usageLimit: e.target.value }))}
              placeholder="Unlimited"
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">
              Valid From <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={form.validFrom}
              onChange={(e) => setForm((p) => ({ ...p, validFrom: e.target.value }))}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">
              Valid Until <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={form.validTo}
              onChange={(e) => setForm((p) => ({ ...p, validTo: e.target.value }))}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Uses Per Customer</label>
            <input
              type="number"
              disabled={form.singleUsePerCustomer}
              value={form.singleUsePerCustomer ? '1' : form.perCustomerLimit}
              onChange={(e) => setForm((p) => ({ ...p, perCustomerLimit: e.target.value }))}
              placeholder="Unlimited"
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2 disabled:opacity-60"
            />
          </div>
          <div className="flex flex-col justify-end gap-2 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={form.singleUsePerCustomer}
                onChange={(e) => setForm((p) => ({ ...p, singleUsePerCustomer: e.target.checked }))}
              />
              Allow Once Per Customer
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
              />
              Offer Active
            </label>
          </div>
        </div>
      </div>

      {/* Step 2: Clean Cascading Category -> Product Eligibility */}
      <div className="rounded-2xl border border-[#E6DEC8] bg-white p-6 text-sm shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
        <div className="mb-4 border-b border-[#EFE9D8] pb-3 dark:border-[#242E38]">
          <h2 className="text-base font-bold text-gray-900 dark:text-white">
            2. Choose Categories &amp; Matching Products
          </h2>
          <p className="text-xs text-gray-500 dark:text-slate-400">
            Select a category on the left (for example, Cow Feed) to view and choose its matching products on the right. Leave both unselected to apply across all store items.
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          {/* Categories Box */}
          <div className="flex flex-col rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] p-4 dark:border-[#242E38] dark:bg-[#192028]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE9D8] pb-2.5 dark:border-[#242E38]">
              <div>
                <div className="font-bold text-gray-900 dark:text-white">
                  Categories ({form.applicableCategoryIds.length} selected)
                </div>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#C89F4E]/40 bg-white px-3 py-1.5 text-xs font-bold text-[#8F6828] dark:border-[#3A301D] dark:bg-[#141A20] dark:text-[#E5BD6B]">
                <input
                  type="checkbox"
                  checked={allCategoriesSelected}
                  onChange={(e) => toggleSelectAllCategories(e.target.checked)}
                />
                Select All Categories
              </label>
            </div>

            {categories.length === 0 ? (
              <p className="py-4 text-xs text-gray-500">No categories found.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {categories.map((cat) => {
                  const selected = form.applicableCategoryIds.includes(cat._id);
                  const productCount = products.filter((p) => String(p.categoryId) === cat._id).length;
                  return (
                    <label
                      key={cat._id}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                        selected
                          ? 'border-[#1E5B32] bg-emerald-50 text-emerald-900 dark:border-emerald-500/60 dark:bg-emerald-500/15 dark:text-emerald-200'
                          : 'border-[#E6DEC8] bg-white text-gray-800 hover:border-[#C89F4E] dark:border-[#2D3844] dark:bg-[#141A20] dark:text-slate-200'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleCategory(cat._id)}
                        />
                        <span className="truncate">{cat.name}</span>
                      </span>
                      <span className="shrink-0 rounded-full bg-black/5 px-2 py-0.5 text-[10px] font-bold dark:bg-white/10">
                        {productCount}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Products Filtered by Selected Categories */}
          <div className="flex flex-col rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] p-4 dark:border-[#242E38] dark:bg-[#192028]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE9D8] pb-2.5 dark:border-[#242E38]">
              <div>
                <div className="font-bold text-gray-900 dark:text-white">
                  Products in Selected Categories ({form.applicableProductIds.length} selected)
                </div>
              </div>
              {filteredCategoryProducts.length > 0 && (
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#C89F4E]/40 bg-white px-3 py-1.5 text-xs font-bold text-[#8F6828] dark:border-[#3A301D] dark:bg-[#141A20] dark:text-[#E5BD6B]">
                  <input
                    type="checkbox"
                    checked={allMatchingProductsSelected}
                    onChange={(e) => toggleSelectAllProducts(e.target.checked)}
                  />
                  Select All Products ({filteredCategoryProducts.length})
                </label>
              )}
            </div>

            {form.applicableCategoryIds.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[#E6DEC8] bg-white/60 p-6 text-center text-xs text-gray-500 dark:border-[#2D3844] dark:bg-[#141A20]/60 dark:text-slate-400">
                <CheckSquare className="mb-2 h-6 w-6 text-[#A57C36]" />
                <div className="font-bold text-gray-700 dark:text-slate-200">
                  No category selected yet
                </div>
                <p className="mt-1 max-w-sm">
                  Select a category on the left (like <strong>Cow Feed</strong>) to display only its products here. Leaving both blank applies this offer store-wide.
                </p>
              </div>
            ) : filteredCategoryProducts.length === 0 ? (
              <p className="py-6 text-center text-xs text-gray-500">
                No products found under the selected category.
              </p>
            ) : (
              <div className="grid max-h-60 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {filteredCategoryProducts.map((prod) => {
                  const selected = form.applicableProductIds.includes(prod._id);
                  return (
                    <label
                      key={prod._id}
                      className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        selected
                          ? 'border-[#1D4ED8] bg-blue-50 text-blue-900 dark:border-blue-500/60 dark:bg-blue-500/15 dark:text-blue-200'
                          : 'border-[#E6DEC8] bg-white text-gray-800 hover:border-[#C89F4E] dark:border-[#2D3844] dark:bg-[#141A20] dark:text-slate-200'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => toggleProduct(prod._id)}
                      />
                      <span className="truncate">{prod.name}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Step 3: Promotional Website Popup (Trigger After Login checkbox removed per decided workflow) */}
      <div className="rounded-2xl border border-[#E6DEC8] bg-white p-6 text-sm shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE9D8] pb-3 dark:border-[#242E38]">
          <label className="inline-flex cursor-pointer items-center gap-2.5 text-base font-bold text-gray-900 dark:text-white">
            <input
              type="checkbox"
              checked={form.isPopup}
              onChange={(e) => setForm((p) => ({ ...p, isPopup: e.target.checked }))}
            />
            <Sparkles className="h-4 w-4 text-[#A57C36]" />
            Show Promotional Popup on Website
          </label>
          <span className="text-xs text-gray-500 dark:text-slate-400">
            Displays automatically to website visitors and logged-in customers.
          </span>
        </div>

        {form.isPopup && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold">Popup Heading</label>
              <input
                value={form.popupTitle}
                onChange={(e) => setForm((p) => ({ ...p, popupTitle: e.target.value }))}
                placeholder="Welcome Offer: Save 10% Today"
                className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Small Tag Above Heading</label>
              <input
                value={form.popupSubtitle}
                onChange={(e) => setForm((p) => ({ ...p, popupSubtitle: e.target.value }))}
                placeholder="LIMITED TIME OFFER"
                className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">How Often to Show Popup</label>
              <select
                value={form.popupFrequency}
                onChange={(e) => setForm((p) => ({ ...p, popupFrequency: e.target.value }))}
                className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
              >
                {POPUP_FREQUENCIES.map((freq) => (
                  <option key={freq} value={freq}>
                    {formatLabel(freq)}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <ImageUploadField
                label="Promotional Popup Banner"
                required
                value={form.popupImageUrl}
                onChange={(url) => setForm((p) => ({ ...p, popupImageUrl: url }))}
                guideKey="POPUP_BANNER"
                folder="holstein-popups"
                imageFit={form.popupImageFit}
                onImageFitChange={(fit) => setForm((p) => ({ ...p, popupImageFit: fit }))}
                imagePosition={form.popupImagePosition}
                onImagePositionChange={(pos) => setForm((p) => ({ ...p, popupImagePosition: pos }))}
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="mb-1 block text-xs font-bold">Popup Message</label>
              <textarea
                rows={2}
                value={form.popupDescription}
                onChange={(e) => setForm((p) => ({ ...p, popupDescription: e.target.value }))}
                placeholder="Details shown inside the website promotional popup..."
                className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Button Label</label>
              <input
                value={form.popupCtaText}
                onChange={(e) => setForm((p) => ({ ...p, popupCtaText: e.target.value }))}
                className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Button Destination Link</label>
              <input
                value={form.popupCtaLink}
                onChange={(e) => setForm((p) => ({ ...p, popupCtaLink: e.target.value }))}
                className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Display Priority</label>
              <input
                type="number"
                value={form.priority}
                onChange={(e) => setForm((p) => ({ ...p, priority: Number(e.target.value) }))}
                className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

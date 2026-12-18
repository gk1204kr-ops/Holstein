'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import { Edit2, Eye, EyeOff, Plus, Sparkles, Tag, Trash2, Upload, X } from 'lucide-react';
import { POPUP_FREQUENCIES } from '@holstein/constants';
import type { PromotionDTO } from '@holstein/shared-types';
import { formatCurrency, formatDate } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';
import { DataTable } from '@/components/DataTable';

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
  popupCtaText: string;
  popupCtaLink: string;
  popupFrequency: string;
  showAfterLogin: boolean;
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
  popupCtaText: 'Shop Now & Apply Code',
  popupCtaLink: '/products',
  popupFrequency: 'ONCE_PER_SESSION',
  showAfterLogin: true,
  priority: 10,
  isActive: true,
});

export default function AdminOffersPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingOffer, setEditingOffer] = useState<PromotionDTO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PromotionDTO | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [popupFilter, setPopupFilter] = useState<'ALL' | 'POPUP' | 'COUPON'>('ALL');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [form, setForm] = useState<OfferFormState>(() => createEmptyOffer());

  const { data: offers = [] } = useQuery({
    queryKey: ['admin-promotions'],
    queryFn: async () => (await adminApiClient.catalog.getPromotions({ includeInactive: true })).data,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => (await adminApiClient.catalog.getCategories()).data,
  });

  const { data: productsRes } = useQuery({
    queryKey: ['admin-products-list-for-offers'],
    queryFn: async () => adminApiClient.catalog.getProducts({ includeInactive: true, limit: 100 }),
  });
  const products = productsRes?.data || [];

  const filteredOffers = useMemo(() => {
    return offers.filter((o) => {
      if (statusFilter === 'ACTIVE' && !o.isActive) return false;
      if (statusFilter === 'INACTIVE' && o.isActive) return false;
      if (popupFilter === 'POPUP' && !o.isPopup) return false;
      if (popupFilter === 'COUPON' && o.isPopup) return false;
      return true;
    });
  }, [offers, statusFilter, popupFilter]);

  const openCreate = () => {
    setEditingOffer(null);
    setForm(createEmptyOffer());
    setShowForm((v) => (editingOffer ? true : !v));
  };

  const openEdit = (offer: PromotionDTO) => {
    setEditingOffer(offer);
    setForm({
      code: offer.code,
      title: offer.title,
      description: offer.description || '',
      discountType: offer.discountType,
      discountValue: offer.discountValue,
      minOrderAmount: offer.minOrderAmount || 0,
      maxDiscountAmount: offer.maxDiscountAmount ? String(offer.maxDiscountAmount) : '',
      validFrom: offer.validFrom ? new Date(offer.validFrom).toISOString().slice(0, 10) : '',
      validTo: offer.validTo ? new Date(offer.validTo).toISOString().slice(0, 10) : '',
      usageLimit: offer.usageLimit ? String(offer.usageLimit) : '',
      singleUsePerCustomer: Boolean(offer.singleUsePerCustomer),
      perCustomerLimit: offer.perCustomerLimit ? String(offer.perCustomerLimit) : '',
      applicableCategoryIds: (offer.applicableCategoryIds || []).map(String),
      applicableProductIds: (offer.applicableProductIds || []).map(String),
      isPopup: Boolean(offer.isPopup),
      popupTitle: offer.popupTitle || offer.title || '',
      popupSubtitle: offer.popupSubtitle || '',
      popupDescription: offer.popupDescription || offer.description || '',
      popupImageUrl: offer.popupImageUrl || '',
      popupCtaText: offer.popupCtaText || 'Shop & Redeem Offer',
      popupCtaLink: offer.popupCtaLink || '/products',
      popupFrequency: offer.popupFrequency || 'ONCE_PER_SESSION',
      showAfterLogin: offer.showAfterLogin !== false,
      priority: offer.priority ?? 0,
      isActive: offer.isActive !== false,
    });
    setShowForm(true);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const saveOffer = useMutation({
    mutationFn: () => {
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
        popupCtaText: form.popupCtaText.trim() || 'Shop Now',
        popupCtaLink: form.popupCtaLink.trim() || '/products',
        popupFrequency: form.popupFrequency,
        showAfterLogin: form.showAfterLogin,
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
      setShowForm(false);
      setEditingOffer(null);
      setFeedback({ type: 'success', text: 'Offer & popup rules saved cleanly.' });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message || 'Failed to save offer' });
    },
  });

  const toggleActive = useMutation({
    mutationFn: (offer: PromotionDTO) =>
      adminApiClient.catalog.updatePromotion(offer._id, { isActive: !offer.isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-promotions'] }),
  });

  const deleteOffer = useMutation({
    mutationFn: (id: string) => adminApiClient.catalog.deletePromotion(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-promotions'] });
      setDeleteTarget(null);
      setFeedback({ type: 'success', text: 'Offer deleted.' });
    },
  });

  const toggleIdInList = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const columns: ColumnDef<PromotionDTO>[] = [
    {
      accessorKey: 'code',
      header: 'Coupon Code',
      cell: ({ row }) => (
        <div>
          <span className="rounded-lg bg-[#FDF3DB] px-2.5 py-1 font-mono text-xs font-extrabold text-[#8F6828]">
            {row.original.code}
          </span>
          {row.original.singleUsePerCustomer && (
            <div className="mt-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
              1x / Customer
            </div>
          )}
        </div>
      ),
    },
    {
      accessorKey: 'title',
      header: 'Offer Title',
      cell: ({ row }) => (
        <div>
          <div className="font-semibold text-gray-900 dark:text-white">{row.original.title}</div>
          {row.original.isPopup && (
            <span className="mt-0.5 inline-flex items-center gap-1 rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-bold text-purple-800 dark:bg-purple-900/40 dark:text-purple-200">
              <Sparkles className="h-2.5 w-2.5" /> Popup ({row.original.popupFrequency.replace(/_/g, ' ')})
            </span>
          )}
        </div>
      ),
    },
    {
      accessorKey: 'discountValue',
      header: 'Discount',
      cell: ({ row }) => (
        <div>
          <strong className="text-[#1E5B32] dark:text-green-400">
            {row.original.discountType === 'PERCENT'
              ? `${row.original.discountValue}% OFF`
              : `${formatCurrency(row.original.discountValue)} OFF`}
          </strong>
          <div className="text-[10px] text-gray-500">
            Min order: {formatCurrency(row.original.minOrderAmount || 0)}
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'usedCount',
      header: 'Usage',
      cell: ({ row }) =>
        `${row.original.usedCount} / ${row.original.usageLimit ? row.original.usageLimit : 'Unlimited'}`,
    },
    {
      accessorKey: 'validTo',
      header: 'Schedule',
      cell: ({ row }) => (
        <div className="text-[11px]">
          <div>From: {formatDate(row.original.validFrom)}</div>
          <div>Until: {formatDate(row.original.validTo)}</div>
        </div>
      ),
    },
    {
      accessorKey: 'isActive',
      header: 'Status',
      cell: ({ row }) => (
        <span
          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
            row.original.isActive ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600'
          }`}
        >
          {row.original.isActive ? 'Active' : 'Paused'}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            title={row.original.isActive ? 'Pause Offer' : 'Activate Offer'}
            onClick={() => toggleActive.mutate(row.original)}
            className="rounded-lg border border-[#E6DEC8] p-1.5 text-gray-600 hover:bg-[#FAF8F3] dark:border-[#2D3844] dark:text-slate-300"
          >
            {row.original.isActive ? <Eye className="h-3.5 w-3.5 text-green-600" /> : <EyeOff className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            title="Edit Offer & Popup"
            onClick={() => openEdit(row.original)}
            className="rounded-lg bg-[#FDF3DB] p-1.5 text-[#8F6828] hover:bg-[#F7E5B7]"
          >
            <Edit2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Delete Offer"
            onClick={() => setDeleteTarget(row.original)}
            className="rounded-lg bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Offers, Coupons &amp; Promotional Popups
          </h1>
          <p className="text-xs text-gray-600 dark:text-slate-400">
            Configure discount coupons, single-use rules, product/category restrictions, and interactive storefront popups.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#A57C36] px-4 py-2 text-xs font-bold text-white shadow-sm"
        >
          <Plus className="h-4 w-4" /> Create Offer / Popup
        </button>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'border-green-200 bg-green-50 text-green-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {showForm && (
        <div className="rounded-2xl border border-[#A57C36]/40 bg-white p-5 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
          <div className="mb-4 flex items-center justify-between border-b border-[#EFE9D8] pb-3 dark:border-[#242E38]">
            <div className="flex items-center gap-2">
              <Tag className="h-4 w-4 text-[#A57C36]" />
              <h2 className="text-base font-bold text-gray-900 dark:text-white">
                {editingOffer ? `Edit Offer: ${editingOffer.code}` : 'New Promotional Offer & Popup Campaign'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingOffer(null);
              }}
              className="rounded-lg border px-3 py-1 font-semibold"
            >
              Close
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block font-semibold">Coupon Code *</label>
              <input
                value={form.code}
                onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                placeholder="HOLSTEIN15"
                className="w-full rounded-xl border px-3 py-2 font-mono uppercase"
              />
            </div>
            <div className="lg:col-span-2">
              <label className="mb-1 block font-semibold">Offer Headline *</label>
              <input
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Flat 15% Off Dairy Nutrition"
                className="w-full rounded-xl border px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Discount Type</label>
              <select
                value={form.discountType}
                onChange={(e) => setForm((p) => ({ ...p, discountType: e.target.value as 'PERCENT' | 'FLAT' }))}
                className="w-full rounded-xl border px-3 py-2"
              >
                <option value="PERCENT">Percentage (%)</option>
                <option value="FLAT">Flat Amount (₹)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">
                Discount Value ({form.discountType === 'PERCENT' ? '%' : '₹'})
              </label>
              <input
                type="number"
                value={form.discountValue}
                onChange={(e) => setForm((p) => ({ ...p, discountValue: Number(e.target.value) }))}
                className="w-full rounded-xl border px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Min Order Value (₹)</label>
              <input
                type="number"
                value={form.minOrderAmount}
                onChange={(e) => setForm((p) => ({ ...p, minOrderAmount: Number(e.target.value) }))}
                className="w-full rounded-xl border px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Max Discount Cap (₹, optional)</label>
              <input
                type="number"
                value={form.maxDiscountAmount}
                onChange={(e) => setForm((p) => ({ ...p, maxDiscountAmount: e.target.value }))}
                placeholder="No cap"
                className="w-full rounded-xl border px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Global Usage Limit</label>
              <input
                type="number"
                value={form.usageLimit}
                onChange={(e) => setForm((p) => ({ ...p, usageLimit: e.target.value }))}
                placeholder="Unlimited"
                className="w-full rounded-xl border px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Valid From</label>
              <input
                type="date"
                value={form.validFrom}
                onChange={(e) => setForm((p) => ({ ...p, validFrom: e.target.value }))}
                className="w-full rounded-xl border px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Valid Until</label>
              <input
                type="date"
                value={form.validTo}
                onChange={(e) => setForm((p) => ({ ...p, validTo: e.target.value }))}
                className="w-full rounded-xl border px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Uses Per Customer (blank = unlimited)</label>
              <input
                type="number"
                disabled={form.singleUsePerCustomer}
                value={form.singleUsePerCustomer ? '1' : form.perCustomerLimit}
                onChange={(e) => setForm((p) => ({ ...p, perCustomerLimit: e.target.value }))}
                placeholder="Unlimited"
                className="w-full rounded-xl border px-3 py-2 disabled:opacity-60"
              />
            </div>
            <div className="flex flex-col justify-end gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={form.singleUsePerCustomer}
                  onChange={(e) => setForm((p) => ({ ...p, singleUsePerCustomer: e.target.checked }))}
                />
                Single-Use Per Customer Account
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                />
                Active Campaign
              </label>
            </div>
          </div>

          {/* Product / Category Eligibility */}
          <div className="mt-5 grid gap-4 rounded-xl border border-[#E6DEC8] bg-[#FAF8F3]/60 p-4 dark:border-[#242E38] dark:bg-[#192028]/60 sm:grid-cols-2">
            <div>
              <div className="mb-2 font-bold">Applicable Categories (leave unchecked for All)</div>
              <div className="flex max-h-28 flex-wrap gap-2 overflow-y-auto">
                {categories.map((cat) => (
                  <label
                    key={cat._id}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border bg-white px-2.5 py-1 text-[11px] dark:border-[#2D3844] dark:bg-[#141A20]"
                  >
                    <input
                      type="checkbox"
                      checked={form.applicableCategoryIds.includes(cat._id)}
                      onChange={() =>
                        setForm((p) => ({
                          ...p,
                          applicableCategoryIds: toggleIdInList(p.applicableCategoryIds, cat._id),
                        }))
                      }
                    />
                    {cat.name}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-2 font-bold">Applicable Specific Products (leave unchecked for All)</div>
              <div className="flex max-h-28 flex-wrap gap-2 overflow-y-auto">
                {products.map((prod) => (
                  <label
                    key={prod._id}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border bg-white px-2.5 py-1 text-[11px] dark:border-[#2D3844] dark:bg-[#141A20]"
                  >
                    <input
                      type="checkbox"
                      checked={form.applicableProductIds.includes(prod._id)}
                      onChange={() =>
                        setForm((p) => ({
                          ...p,
                          applicableProductIds: toggleIdInList(p.applicableProductIds, prod._id),
                        }))
                      }
                    />
                    {prod.name}
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Interactive Website Popup Configuration */}
          <div className="mt-5 space-y-3 rounded-xl border border-[#E6DEC8] bg-[#FAF8F3]/60 p-4 dark:border-[#242E38] dark:bg-[#192028]/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-bold">
                <input
                  type="checkbox"
                  checked={form.isPopup}
                  onChange={(e) => setForm((p) => ({ ...p, isPopup: e.target.checked }))}
                />
                Enable Interactive Website Offer Popup
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={form.showAfterLogin}
                  onChange={(e) => setForm((p) => ({ ...p, showAfterLogin: e.target.checked }))}
                />
                Trigger After Customer Login
              </label>
            </div>

            {form.isPopup && (
              <div className="grid gap-4 pt-2 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold">Popup Heading</label>
                  <input
                    value={form.popupTitle}
                    onChange={(e) => setForm((p) => ({ ...p, popupTitle: e.target.value }))}
                    placeholder="Welcome Offer: Save 10% Today"
                    className="w-full rounded-xl border px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Popup Eyebrow / Tag</label>
                  <input
                    value={form.popupSubtitle}
                    onChange={(e) => setForm((p) => ({ ...p, popupSubtitle: e.target.value }))}
                    placeholder="FESTIVE DAIRY CAMPAIGN"
                    className="w-full rounded-xl border px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Popup Frequency Rule</label>
                  <select
                    value={form.popupFrequency}
                    onChange={(e) => setForm((p) => ({ ...p, popupFrequency: e.target.value }))}
                    className="w-full rounded-xl border px-3 py-2"
                  >
                    {POPUP_FREQUENCIES.map((freq) => (
                      <option key={freq} value={freq}>
                        {freq.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="mb-1 block font-semibold">Popup Image (Upload or URL)</label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={form.popupImageUrl}
                      onChange={(e) => setForm((p) => ({ ...p, popupImageUrl: e.target.value }))}
                      placeholder="https://..."
                      className="min-w-[200px] flex-1 rounded-xl border px-3 py-2"
                    />
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#A57C36] px-3.5 py-2 font-bold text-white">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingImage ? 'Uploading...' : 'Upload Popup Image'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={uploadingImage}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setUploadingImage(true);
                          try {
                            const res = await adminApiClient.cms.uploadImage(file, 'holstein-popups');
                            setForm((p) => ({ ...p, popupImageUrl: res.data.secure_url }));
                          } finally {
                            setUploadingImage(false);
                            e.target.value = '';
                          }
                        }}
                      />
                    </label>
                    {form.popupImageUrl && (
                      <img src={form.popupImageUrl} alt="Popup" className="h-10 w-16 rounded-lg border object-cover" />
                    )}
                  </div>
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="mb-1 block font-semibold">Popup Description</label>
                  <textarea
                    rows={2}
                    value={form.popupDescription}
                    onChange={(e) => setForm((p) => ({ ...p, popupDescription: e.target.value }))}
                    placeholder="Details shown inside the promotional popup..."
                    className="w-full rounded-xl border px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">CTA Button Label</label>
                  <input
                    value={form.popupCtaText}
                    onChange={(e) => setForm((p) => ({ ...p, popupCtaText: e.target.value }))}
                    className="w-full rounded-xl border px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">CTA Destination URL</label>
                  <input
                    value={form.popupCtaLink}
                    onChange={(e) => setForm((p) => ({ ...p, popupCtaLink: e.target.value }))}
                    className="w-full rounded-xl border px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Campaign Priority</label>
                  <input
                    type="number"
                    value={form.priority}
                    onChange={(e) => setForm((p) => ({ ...p, priority: Number(e.target.value) }))}
                    className="w-full rounded-xl border px-3 py-2"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              disabled={!form.code.trim() || !form.title.trim() || saveOffer.isPending}
              onClick={() => saveOffer.mutate()}
              className="rounded-xl bg-[#1E5B32] px-6 py-2.5 font-bold text-white disabled:opacity-50"
            >
              {saveOffer.isPending ? 'Saving...' : editingOffer ? 'Update Offer & Popup' : 'Publish Offer & Popup'}
            </button>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs">
          <span className="font-bold text-red-800">
            Delete offer &ldquo;{deleteTarget.code}&rdquo; ({deleteTarget.title})?
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => deleteOffer.mutate(deleteTarget._id)}
              className="rounded-xl bg-red-700 px-4 py-1.5 font-bold text-white"
            >
              Confirm Delete
            </button>
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="rounded-xl border bg-white px-4 py-1.5 font-semibold text-gray-700"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <DataTable
        columns={columns}
        data={filteredOffers}
        searchPlaceholder="Search coupon code or title..."
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 text-xs font-semibold"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active Only</option>
              <option value="INACTIVE">Paused Only</option>
            </select>
            <select
              aria-label="Filter by Type"
              value={popupFilter}
              onChange={(e) => setPopupFilter(e.target.value as typeof popupFilter)}
              className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 text-xs font-semibold"
            >
              <option value="ALL">All Campaigns</option>
              <option value="POPUP">Popup Campaigns</option>
              <option value="COUPON">Checkout Coupons Only</option>
            </select>
          </div>
        }
      />
    </div>
  );
}

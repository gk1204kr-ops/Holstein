'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import { Edit2, Eye, EyeOff, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { PromotionDTO } from '@holstein/shared-types';
import { formatCurrency, formatDate } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';
import { DataTable } from '@/components/DataTable';
import { formatLabel } from '@/lib/formatLabel';

export default function AdminOffersPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState<PromotionDTO | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [popupFilter, setPopupFilter] = useState<'ALL' | 'POPUP' | 'COUPON'>('ALL');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const { data: offers = [] } = useQuery({
    queryKey: ['admin-promotions'],
    queryFn: async () => (await adminApiClient.catalog.getPromotions({ includeInactive: true })).data,
  });

  const filteredOffers = useMemo(() => {
    return offers.filter((o) => {
      if (statusFilter === 'ACTIVE' && !o.isActive) return false;
      if (statusFilter === 'INACTIVE' && o.isActive) return false;
      if (popupFilter === 'POPUP' && !o.isPopup) return false;
      if (popupFilter === 'COUPON' && o.isPopup) return false;
      return true;
    });
  }, [offers, statusFilter, popupFilter]);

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
      setFeedback({ type: 'success', text: 'Offer deleted successfully.' });
    },
  });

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
              1 use per customer
            </div>
          )}
        </div>
      ),
    },
    {
      accessorKey: 'title',
      header: 'Offer Name',
      cell: ({ row }) => (
        <div>
          <div className="font-semibold text-gray-900 dark:text-white">{row.original.title}</div>
          {row.original.isPopup && (
            <span className="mt-0.5 inline-flex items-center gap-1 rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-bold text-purple-800 dark:bg-purple-900/40 dark:text-purple-200">
              <Sparkles className="h-2.5 w-2.5" /> Website Popup ({formatLabel(row.original.popupFrequency)})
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
            onClick={() => router.push(`/offers/${row.original._id}`)}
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
    <div className="flex flex-1 flex-col space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Offers, Coupons &amp; Promotional Popups
          </h1>
          <p className="text-xs text-gray-600 dark:text-slate-400">
            Create discount coupons for specific product categories and configure website promotional popups.
          </p>
        </div>
        <button
          type="button"
          onClick={() => router.push('/offers/new')}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#A57C36] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#8E682B]"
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
          <button type="button" onClick={() => setFeedback(null)} className="font-bold">
            Dismiss
          </button>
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
        searchPlaceholder="Search coupon code or offer name..."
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
              <option value="ALL">All Offers</option>
              <option value="POPUP">Website Popups</option>
              <option value="COUPON">Checkout Coupons Only</option>
            </select>
          </div>
        }
      />
    </div>
  );
}

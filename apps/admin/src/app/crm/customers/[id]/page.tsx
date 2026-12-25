'use client';

import React, { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, MapPin, MessageSquarePlus, ShoppingBag, Users } from 'lucide-react';
import { formatCurrency, formatDate } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';
import { formatLabel } from '@/lib/formatLabel';

export default function CustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const customerId = params?.id || '';
  const [noteText, setNoteText] = useState('');

  const { data: customerDetail, isLoading, error } = useQuery({
    queryKey: ['crm-customer-detail', customerId],
    queryFn: async () => (await adminApiClient.crm.getCustomerById(customerId)).data,
    enabled: Boolean(customerId),
  });

  const addNoteMutation = useMutation({
    mutationFn: () => adminApiClient.crm.addCustomerNote(customerId, noteText),
    onSuccess: () => {
      setNoteText('');
      queryClient.invalidateQueries({ queryKey: ['crm-customer-detail', customerId] });
    },
  });

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center rounded-2xl border border-[#E6DEC8] bg-white p-12 text-sm text-gray-500 dark:border-[#242E38] dark:bg-[#141A20]">
        Loading customer profile...
      </div>
    );
  }

  if (error || !customerDetail) {
    return (
      <div className="space-y-4 rounded-2xl border border-[#E6DEC8] bg-white p-8 text-sm dark:border-[#242E38] dark:bg-[#141A20]">
        <button
          type="button"
          onClick={() => router.push('/crm?tab=CUSTOMERS')}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] px-3.5 py-2 text-xs font-bold"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Customers
        </button>
        <p className="text-red-600">Customer not found.</p>
      </div>
    );
  }

  const c = customerDetail.customer;

  return (
    <div className="flex flex-1 flex-col space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6DEC8] bg-white px-5 py-4 shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push('/crm?tab=CUSTOMERS')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 text-xs font-bold text-gray-700 hover:bg-[#EFE7D4] dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-200"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Customers
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">{c.name}</h1>
              <span className="rounded-full bg-[#FDF3DB] px-2.5 py-0.5 text-xs font-bold text-[#8F6828]">
                {c.customerCode || 'Customer'}
              </span>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                {formatLabel(c.customerType || 'DIRECT_FARM')}
              </span>
            </div>
            <p className="text-xs text-gray-500 dark:text-slate-400">
              {c.phone} • {c.email || 'No email'}
              {customerDetail.sourceLead ? ` • Converted from Lead ${customerDetail.sourceLead.leadNumber}` : ''}
            </p>
          </div>
        </div>
      </div>

      <div className="grid flex-1 gap-5 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-xs dark:border-[#242E38] dark:bg-[#141A20] lg:col-span-4">
          <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-white">
            <Users className="h-4 w-4 text-[#A57C36]" /> Customer Details
          </h2>
          <dl className="space-y-2.5">
            <div><dt className="text-gray-400">Company / Farm</dt><dd className="font-semibold">{c.companyName || '—'}</dd></div>
            <div><dt className="text-gray-400">Region / Territory</dt><dd className="font-semibold">{[c.region, c.area, c.territory, c.city].filter(Boolean).join(' • ') || '—'}</dd></div>
            <div><dt className="text-gray-400">Assigned Salesman</dt><dd className="font-semibold">{c.assignedSalesmanName || 'Unassigned'}</dd></div>
            <div><dt className="text-gray-400">Total Spent / Orders</dt><dd className="font-bold text-[#1E5B32]">{formatCurrency(c.totalSpent ?? 0)} ({c.totalOrders ?? 0} order(s))</dd></div>
          </dl>

          <h3 className="flex items-center gap-2 border-t border-[#EFE9D8] pt-4 text-sm font-bold dark:border-[#242E38]">
            <MapPin className="h-4 w-4 text-[#A57C36]" /> Field Visits ({customerDetail.visits.length})
          </h3>
          {customerDetail.visits.length === 0 ? (
            <p className="text-gray-400">No field visits logged.</p>
          ) : (
            customerDetail.visits.map((v) => (
              <div key={v._id} className="rounded-xl border border-[#EFE9D8] p-3 dark:border-[#242E38]">
                <div className="font-bold">{v.purpose} ({formatLabel(v.status)})</div>
                <div className="mt-0.5 text-gray-600 dark:text-slate-300">{v.outcome}</div>
              </div>
            ))
          )}
        </div>

        <div className="space-y-4 rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-xs dark:border-[#242E38] dark:bg-[#141A20] lg:col-span-4">
          <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-white">
            <MessageSquarePlus className="h-4 w-4 text-[#A57C36]" /> Interaction Notes ({c.notesList?.length || 0})
          </h2>
          <div className="flex gap-2">
            <input
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Write interaction note..."
              className="flex-1 rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
            <button
              type="button"
              disabled={!noteText.trim() || addNoteMutation.isPending}
              onClick={() => addNoteMutation.mutate()}
              className="rounded-xl bg-[#A57C36] px-4 py-2 font-bold text-white disabled:opacity-40"
            >
              Add
            </button>
          </div>
          <div className="space-y-2">
            {(c.notesList || []).map((n, i) => (
              <div key={i} className="rounded-xl bg-[#FAF8F3] p-3 dark:bg-[#192028]">
                <div>{n.text}</div>
                <div className="mt-1 text-[10px] text-gray-400">
                  {n.authorName} • {formatDate(n.createdAt, true)}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-xs dark:border-[#242E38] dark:bg-[#141A20] lg:col-span-4">
          <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-white">
            <ShoppingBag className="h-4 w-4 text-[#A57C36]" /> Orders History ({customerDetail.orders.length})
          </h2>
          {customerDetail.orders.length === 0 ? (
            <p className="text-gray-400">No orders placed yet.</p>
          ) : (
            customerDetail.orders.map((o) => (
              <div key={o._id} className="flex justify-between rounded-xl border border-[#EFE9D8] p-3 dark:border-[#242E38]">
                <div>
                  <div className="font-bold">{o.orderNumber}</div>
                  <div className="text-[10px] text-gray-500">
                    {formatLabel(o.orderStatus)} • {formatDate(o.createdAt)}
                  </div>
                </div>
                <strong className="text-[#1E5B32]">{formatCurrency(o.grandTotal)}</strong>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

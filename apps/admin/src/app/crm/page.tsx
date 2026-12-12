'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LEAD_STAGES } from '@holstein/constants';
import { formatCurrency, formatDate } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';

export default function AdminCrmPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'DEALERS' | 'CUSTOMERS' | 'LEADS' | 'ENQUIRIES'>('DEALERS');

  const { data: dealers = [] } = useQuery({
    queryKey: ['admin-dealers'],
    queryFn: async () => (await adminApiClient.erp.getDealers()).data,
  });
  const { data: customers = [] } = useQuery({
    queryKey: ['admin-customers'],
    queryFn: async () => (await adminApiClient.erp.getCustomers()).data,
  });
  const { data: leads = [] } = useQuery({
    queryKey: ['admin-leads'],
    queryFn: async () => (await adminApiClient.erp.getLeads()).data,
  });
  const { data: enquiries = [] } = useQuery({
    queryKey: ['admin-enquiries'],
    queryFn: async () => (await adminApiClient.erp.getEnquiries()).data,
  });

  const updateDealerStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      adminApiClient.erp.updateDealerStatus(id, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-dealers'] }),
  });

  const updateLeadStage = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: string }) =>
      adminApiClient.erp.updateLead(id, { stage }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-leads'] }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">CRM, Dealers, Customers & Enquiries</h1>
        <p className="text-xs text-gray-600">Manage partner dealerships, sales leads, and customer enquiries.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(['DEALERS', 'CUSTOMERS', 'LEADS', 'ENQUIRIES'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold ${
              tab === t ? 'bg-[#A57C36] text-white' : 'border border-[#E6DEC8] bg-white text-gray-700'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'DEALERS' && (
        <div className="space-y-3">
          {dealers.map((d) => (
            <div key={d._id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6DEC8] bg-white p-4 text-xs">
              <div>
                <div className="font-bold text-gray-900">{d.businessName}</div>
                <div className="text-gray-500">{d.contactPerson} • {d.city}, {d.state} • {d.phone}</div>
              </div>
              <div className="flex items-center gap-3">
                <span>Credit Limit: <strong>{formatCurrency(d.creditLimit)}</strong></span>
                <select
                  value={d.status}
                  onChange={(e) => updateDealerStatus.mutate({ id: d._id, status: e.target.value })}
                  className="rounded-lg border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-1 font-semibold"
                >
                  {['PENDING', 'APPROVED', 'SUSPENDED', 'REJECTED'].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'CUSTOMERS' && (
        <div className="space-y-3">
          {customers.map((c) => (
            <div key={c._id} className="flex flex-wrap items-center justify-between rounded-2xl border border-[#E6DEC8] bg-white p-4 text-xs">
              <div>
                <div className="font-bold text-gray-900">{c.name}</div>
                <div className="text-gray-500">{c.email} • {c.phone}</div>
              </div>
              <div className="text-right">
                <div>Orders: <strong>{c.totalOrders ?? 0}</strong></div>
                <div>Spent: <strong>{formatCurrency(c.totalSpent ?? 0)}</strong></div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'LEADS' && (
        <div className="space-y-3">
          {leads.map((l) => (
            <div key={l._id} className="flex flex-wrap items-center justify-between rounded-2xl border border-[#E6DEC8] bg-white p-4 text-xs">
              <div>
                <div className="font-bold text-gray-900">{l.name} ({l.farmOrBusinessName || 'Dairy Prospect'})</div>
                <div className="text-gray-500">{l.phone} • {l.city}, {l.state} • Source: {l.source}</div>
              </div>
              <select
                value={l.stage}
                onChange={(e) => updateLeadStage.mutate({ id: l._id, stage: e.target.value })}
                className="rounded-lg border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-1 font-semibold"
              >
                {LEAD_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
            </div>
          ))}
        </div>
      )}

      {tab === 'ENQUIRIES' && (
        <div className="space-y-3">
          {enquiries.map((eq) => (
            <div key={eq._id} className="rounded-2xl border border-[#E6DEC8] bg-white p-4 text-xs">
              <div className="flex justify-between">
                <span className="font-bold text-gray-900">{eq.name} ({eq.type})</span>
                <span className="text-gray-500">{formatDate(eq.createdAt, true)}</span>
              </div>
              <div className="text-gray-500">{eq.email} • {eq.phone} • {eq.city}</div>
              <p className="mt-2 text-gray-700">{eq.message}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

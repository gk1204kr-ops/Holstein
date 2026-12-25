'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, Save } from 'lucide-react';
import { LEAD_PRIORITIES, LEAD_SOURCES, ROLES } from '@holstein/constants';
import { adminApiClient } from '@/lib/api';
import { formatLabel } from '@/lib/formatLabel';
import { normalizeIndianPhone, validateLeadForm } from '@/lib/validation';
import { useAdminAuthStore } from '@/store/adminAuthStore';

export default function NewLeadPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const currentUser = useAdminAuthStore((s) => s.user);
  const isTelecallerUser = currentUser?.roleCode === ROLES.TELECALLER;
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [leadForm, setLeadForm] = useState({
    name: '',
    phone: '',
    alternatePhone: '',
    email: '',
    companyName: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    region: '',
    area: '',
    territory: '',
    source: 'MANUAL',
    leadCategory: 'Dairy Feed',
    productInterest: 'Xtra Milk 8000',
    businessRequirement: '',
    estimatedBusinessValue: '',
    priority: 'MEDIUM',
    stage: 'NEW',
    assignedToId: '',
    nextFollowUpDate: '',
    notes: '',
    useAutoAssign: false,
  });

  const { data: salesTeam = [] } = useQuery({
    queryKey: ['crm-sales-team'],
    queryFn: async () => (await adminApiClient.crm.getSalesTeam()).data,
  });

  const telecallers = useMemo(
    () => salesTeam.filter((s) => s.roleCode === 'TELECALLER' || s.teamCategory === 'TELECALLER'),
    [salesTeam],
  );

  const createLeadMutation = useMutation({
    mutationFn: () => {
      validateLeadForm({
        name: leadForm.name,
        phone: leadForm.phone,
        email: leadForm.email,
        city: leadForm.city,
        state: leadForm.state,
        pincode: leadForm.pincode,
        region: leadForm.region,
      });
      return adminApiClient.crm.createLead({
        name: leadForm.name.trim(),
        phone: normalizeIndianPhone(leadForm.phone),
        alternatePhone: leadForm.alternatePhone.trim() || undefined,
        email: leadForm.email.trim() || undefined,
        companyName: leadForm.companyName.trim() || undefined,
        address: leadForm.address.trim() || undefined,
        city: leadForm.city.trim(),
        state: leadForm.state.trim(),
        pincode: leadForm.pincode.trim() || undefined,
        region: leadForm.region.trim(),
        area: leadForm.area.trim() || undefined,
        territory: leadForm.territory.trim() || undefined,
        source: leadForm.source,
        medium: 'WEBSITE_MANUAL',
        leadCategory: leadForm.leadCategory,
        productInterest: leadForm.productInterest,
        businessRequirement: leadForm.businessRequirement.trim() || undefined,
        estimatedBusinessValue: Number(leadForm.estimatedBusinessValue) || 0,
        priority: leadForm.priority,
        stage: leadForm.assignedToId ? 'ASSIGNED' : 'NEW',
        assignedToId: isTelecallerUser ? currentUser?._id : leadForm.assignedToId || undefined,
        nextFollowUpDate: leadForm.nextFollowUpDate || undefined,
        notes: leadForm.notes.trim() || undefined,
        useAutoAssign: !isTelecallerUser && leadForm.useAutoAssign && !leadForm.assignedToId,
      });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin-leads'] });
      queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['crm-tasks'] });
      router.push(`/crm/leads/${res.data._id}`);
    },
    onError: (err: Error) => setErrorMsg(err.message || 'Could not create lead.'),
  });

  return (
    <div className="flex flex-1 flex-col space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6DEC8] bg-white px-5 py-4 shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push('/crm')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 text-xs font-bold text-gray-700 hover:bg-[#EFE7D4] dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-200"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Leads
          </button>
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900 dark:text-white">
              <Plus className="h-5 w-5 text-[#A57C36]" /> Add New Lead
            </h1>
            <p className="text-xs text-gray-500 dark:text-slate-400">
              Create a new prospect lead and optionally assign it to a Telecaller.
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={createLeadMutation.isPending}
          onClick={() => createLeadMutation.mutate()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#1E5B32] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#174826] disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {createLeadMutation.isPending ? 'Saving...' : 'Save Lead'}
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      <div className="rounded-2xl border border-[#E6DEC8] bg-white p-6 text-sm shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold">Full Name <span className="text-red-500">*</span></label>
            <input placeholder="e.g. Balwinder Singh" value={leadForm.name} onChange={(e) => setLeadForm({ ...leadForm, name: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Mobile Number <span className="text-red-500">*</span></label>
            <input placeholder="10-digit mobile" value={leadForm.phone} onChange={(e) => setLeadForm({ ...leadForm, phone: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Email Address</label>
            <input type="email" placeholder="Optional" value={leadForm.email} onChange={(e) => setLeadForm({ ...leadForm, email: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Farm / Company Name</label>
            <input placeholder="Optional" value={leadForm.companyName} onChange={(e) => setLeadForm({ ...leadForm, companyName: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Alternate Phone</label>
            <input placeholder="Optional" value={leadForm.alternatePhone} onChange={(e) => setLeadForm({ ...leadForm, alternatePhone: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Street Address</label>
            <input placeholder="Village / Road" value={leadForm.address} onChange={(e) => setLeadForm({ ...leadForm, address: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">City <span className="text-red-500">*</span></label>
            <input placeholder="e.g. Ludhiana" value={leadForm.city} onChange={(e) => setLeadForm({ ...leadForm, city: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">State <span className="text-red-500">*</span></label>
            <input placeholder="e.g. Punjab" value={leadForm.state} onChange={(e) => setLeadForm({ ...leadForm, state: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Pincode</label>
            <input placeholder="6 digits" value={leadForm.pincode} onChange={(e) => setLeadForm({ ...leadForm, pincode: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Region <span className="text-red-500">*</span></label>
            <input placeholder="e.g. North" value={leadForm.region} onChange={(e) => setLeadForm({ ...leadForm, region: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Area</label>
            <input placeholder="e.g. Malwa" value={leadForm.area} onChange={(e) => setLeadForm({ ...leadForm, area: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Territory</label>
            <input placeholder="e.g. Ludhiana" value={leadForm.territory} onChange={(e) => setLeadForm({ ...leadForm, territory: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Lead Source</label>
            <select value={leadForm.source} onChange={(e) => setLeadForm({ ...leadForm, source: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2">
              {LEAD_SOURCES.map((s) => <option key={s} value={s}>{formatLabel(s)}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Priority</label>
            <select value={leadForm.priority} onChange={(e) => setLeadForm({ ...leadForm, priority: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2">
              {LEAD_PRIORITIES.map((p) => <option key={p} value={p}>{formatLabel(p)}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Estimated Order Value (₹)</label>
            <input type="number" placeholder="0" value={leadForm.estimatedBusinessValue} onChange={(e) => setLeadForm({ ...leadForm, estimatedBusinessValue: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Product Interest</label>
            <input placeholder="e.g. Xtra Milk 8000" value={leadForm.productInterest} onChange={(e) => setLeadForm({ ...leadForm, productInterest: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2" />
          </div>
          {!isTelecallerUser && (
            <div>
              <label className="mb-1 block text-xs font-bold">Assign Telecaller</label>
              <select value={leadForm.assignedToId} onChange={(e) => setLeadForm({ ...leadForm, assignedToId: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2">
                <option value="">Keep in New Stage (Assign Later)</option>
                {telecallers.map((t) => <option key={t.userId} value={t.userId}>{t.name}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-bold">Next Follow-Up Date</label>
            <input type="date" value={leadForm.nextFollowUpDate} onChange={(e) => setLeadForm({ ...leadForm, nextFollowUpDate: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2" />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="mb-1 block text-xs font-bold">Notes &amp; Requirement Details</label>
            <textarea rows={3} placeholder="Enter requirements or notes..." value={leadForm.notes} onChange={(e) => setLeadForm({ ...leadForm, notes: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2" />
          </div>
        </div>

        {!isTelecallerUser && (
          <label className="mt-4 inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={leadForm.useAutoAssign}
              onChange={(e) => setLeadForm({ ...leadForm, useAutoAssign: e.target.checked })}
            />
            Automatically assign to next eligible Telecaller if left unassigned
          </label>
        )}
      </div>
    </div>
  );
}

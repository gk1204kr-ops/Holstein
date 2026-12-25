'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import type { FarmDTO } from '@holstein/shared-types';
import { adminApiClient } from '@/lib/api';
import { DataTable } from '@/components/DataTable';
import { formatCodeLabel } from '@/lib/formatLabel';
import { normalizeIndianPhone, validateFarmForm } from '@/lib/validation';

export default function FarmsPage() {
  const queryClient = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [form, setForm] = useState({
    code: '',
    name: '',
    ownerName: '',
    phone: '',
    village: '',
    district: '',
    state: 'Punjab',
    capacity: 100,
  });

  const { data: farms = [] } = useQuery({
    queryKey: ['admin-farms'],
    queryFn: async () => (await adminApiClient.erp.getFarms()).data,
  });

  const createMutation = useMutation({
    mutationFn: () => {
      validateFarmForm(form);
      return adminApiClient.erp.createFarm({
        ...form,
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        ownerName: form.ownerName.trim(),
        phone: normalizeIndianPhone(form.phone),
        village: form.village.trim(),
        district: form.district.trim(),
        state: form.state.trim(),
        capacity: Number(form.capacity),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-farms'] });
      setShowAdd(false);
      setForm({
        code: '',
        name: '',
        ownerName: '',
        phone: '',
        village: '',
        district: '',
        state: 'Punjab',
        capacity: 100,
      });
      setFeedback({ type: 'success', text: 'Partner dairy farm created successfully.' });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message || 'Failed to save partner farm.' });
    },
  });

  const columns: ColumnDef<FarmDTO>[] = [
    {
      accessorKey: 'code',
      header: 'Farm ID',
      cell: ({ row }) => (
        <span className="font-bold text-[#8F6828] dark:text-[#E5C17B]">
          {formatCodeLabel(row.original.code)}
        </span>
      ),
    },
    { accessorKey: 'name', header: 'Farm Name' },
    { accessorKey: 'ownerName', header: 'Owner' },
    { accessorKey: 'district', header: 'District' },
    { accessorKey: 'state', header: 'State' },
    { accessorKey: 'totalAnimals', header: 'Animals' },
    { accessorKey: 'capacity', header: 'Capacity' },
  ];

  return (
    <div className="flex flex-1 flex-col space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Farm Management</h1>
          <p className="text-xs text-gray-600 dark:text-slate-400">
            Registered partner dairy farms &amp; regional assignments.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFeedback(null);
            setShowAdd((v) => !v);
          }}
          className="rounded-xl bg-[#A57C36] px-4 py-2 text-xs font-bold text-white"
        >
          + Add Partner Farm
        </button>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'border-green-200 bg-green-50 text-green-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {showAdd && (
        <div className="grid gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs dark:border-[#242E38] dark:bg-[#141A20] sm:grid-cols-4">
          <div>
            <label className="mb-1 block font-semibold">
              Farm ID <span className="text-red-500">*</span>
            </label>
            <input
              placeholder="e.g. F003"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase() })}
              className="w-full rounded-xl border px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              Farm Name <span className="text-red-500">*</span>
            </label>
            <input placeholder="Farm Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              Owner Name <span className="text-red-500">*</span>
            </label>
            <input placeholder="Owner Name" value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} className="w-full rounded-xl border px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              10-Digit Mobile <span className="text-red-500">*</span>
            </label>
            <input placeholder="9815012345" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-xl border px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              Village <span className="text-red-500">*</span>
            </label>
            <input placeholder="Village" value={form.village} onChange={(e) => setForm({ ...form, village: e.target.value })} className="w-full rounded-xl border px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              District <span className="text-red-500">*</span>
            </label>
            <input placeholder="District" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="w-full rounded-xl border px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              State <span className="text-red-500">*</span>
            </label>
            <input placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="w-full rounded-xl border px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              Herd Capacity <span className="text-red-500">*</span>
            </label>
            <input type="number" min={1} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} className="w-full rounded-xl border px-3 py-2" />
          </div>
          <div className="sm:col-span-4 flex justify-end">
            <button
              type="button"
              disabled={createMutation.isPending}
              onClick={() => createMutation.mutate()}
              className="rounded-xl bg-[#1E5B32] px-5 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {createMutation.isPending ? 'Saving...' : 'Save Farm'}
            </button>
          </div>
        </div>
      )}

      <DataTable columns={columns} data={farms} />
    </div>
  );
}

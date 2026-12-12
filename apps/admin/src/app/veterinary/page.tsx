'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import type { VeterinaryRecordDTO } from '@holstein/shared-types';
import { CASE_SEVERITIES } from '@holstein/constants';
import { formatDate } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';
import { DataTable } from '@/components/DataTable';

export default function VeterinaryPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    animalId: '',
    farmId: '',
    caseType: 'TREATMENT',
    issue: '',
    severity: 'MEDIUM',
    treatmentGiven: '',
    status: 'UNDER_TREATMENT',
  });

  const { data: animals = [] } = useQuery({
    queryKey: ['admin-animals-list'],
    queryFn: async () => (await adminApiClient.erp.getAnimals({ limit: 100 })).data,
  });

  const { data: farms = [] } = useQuery({
    queryKey: ['admin-farms'],
    queryFn: async () => (await adminApiClient.erp.getFarms()).data,
  });

  const { data: records = [] } = useQuery({
    queryKey: ['admin-vet-records'],
    queryFn: async () => (await adminApiClient.erp.getVeterinaryRecords({ limit: 50 })).data,
  });

  const { data: medicines = [] } = useQuery({
    queryKey: ['admin-medicines'],
    queryFn: async () => (await adminApiClient.erp.getMedicines()).data,
  });

  const createVet = useMutation({
    mutationFn: () =>
      adminApiClient.erp.createVeterinaryRecord({
        ...form,
        animalId: form.animalId || animals[0]?._id,
        farmId: form.farmId || farms[0]?._id,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-vet-records'] });
      setShowForm(false);
    },
  });

  const columns: ColumnDef<VeterinaryRecordDTO>[] = [
    { accessorKey: 'animalCode', header: 'Animal ID' },
    { accessorKey: 'issue', header: 'Issue / Case' },
    { accessorKey: 'severity', header: 'Severity' },
    { accessorKey: 'visitDate', header: 'Visit Date', cell: ({ row }) => formatDate(row.original.visitDate) },
    { accessorKey: 'status', header: 'Status' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Veterinary & Medicine Management</h1>
          <p className="text-xs text-gray-600">Monitor animal health cases, log treatments, and track medicine stock.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="rounded-xl bg-[#A57C36] px-4 py-2 text-xs font-bold text-white"
        >
          + Log Treatment / Case
        </button>
      </div>

      {showForm && (
        <div className="grid gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-5 sm:grid-cols-3 text-xs">
          <select value={form.animalId || animals[0]?._id || ''} onChange={(e) => setForm({ ...form, animalId: e.target.value })} className="rounded-xl border px-3 py-2">
            {animals.map((a) => <option key={a._id} value={a._id}>{a.animalCode} — {a.name}</option>)}
          </select>
          <select value={form.farmId || farms[0]?._id || ''} onChange={(e) => setForm({ ...form, farmId: e.target.value })} className="rounded-xl border px-3 py-2">
            {farms.map((f) => <option key={f._id} value={f._id}>{f.name}</option>)}
          </select>
          <select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })} className="rounded-xl border px-3 py-2">
            {CASE_SEVERITIES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <input placeholder="Health Issue (e.g. Mastitis)" value={form.issue} onChange={(e) => setForm({ ...form, issue: e.target.value })} className="rounded-xl border px-3 py-2" />
          <input placeholder="Treatment Given" value={form.treatmentGiven} onChange={(e) => setForm({ ...form, treatmentGiven: e.target.value })} className="rounded-xl border px-3 py-2" />
          <button type="button" onClick={() => createVet.mutate()} className="rounded-xl bg-[#1E5B32] px-4 py-2 font-bold text-white">
            Save Veterinary Record
          </button>
        </div>
      )}

      <DataTable columns={columns} data={records} />

      <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5">
        <h2 className="mb-3 text-base font-bold">Veterinary Medicines Inventory</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {medicines.map((m) => (
            <div key={m._id} className="rounded-xl border border-[#EFE9D8] p-3 text-xs">
              <div className="font-bold text-gray-900">{m.name}</div>
              <div className="text-gray-500">Code: {m.code} • Category: {m.category}</div>
              <div className="mt-1 font-semibold text-[#1E5B32]">Stock: {m.stockQuantity} {m.unit}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

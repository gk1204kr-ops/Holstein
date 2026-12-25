'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import type { VeterinaryRecordDTO } from '@holstein/shared-types';
import { CASE_SEVERITIES } from '@holstein/constants';
import { formatDate } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';
import { DataTable } from '@/components/DataTable';
import { validateVeterinaryForm } from '@/lib/validation';
import { formatCodeLabel, formatLabel } from '@/lib/formatLabel';

export default function VeterinaryPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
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
    mutationFn: () => {
      const resolvedAnimalId = form.animalId || animals[0]?._id || '';
      const resolvedFarmId = form.farmId || farms[0]?._id || '';
      validateVeterinaryForm({
        animalId: resolvedAnimalId,
        farmId: resolvedFarmId,
        issue: form.issue,
        treatmentGiven: form.treatmentGiven,
      });
      return adminApiClient.erp.createVeterinaryRecord({
        ...form,
        animalId: resolvedAnimalId,
        farmId: resolvedFarmId,
        issue: form.issue.trim(),
        treatmentGiven: form.treatmentGiven.trim(),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-vet-records'] });
      setShowForm(false);
      setForm({ ...form, issue: '', treatmentGiven: '' });
      setFeedback({ type: 'success', text: 'Veterinary treatment record logged cleanly.' });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message || 'Failed to log veterinary record.' });
    },
  });

  const columns: ColumnDef<VeterinaryRecordDTO>[] = [
    {
      id: 'caseCode',
      header: 'Case ID',
      cell: ({ row }) => (
        <span className="font-bold text-[#8F6828] dark:text-[#E5C17B]">
          {`V${String(row.index + 1).padStart(3, '0')}`}
        </span>
      ),
    },
    {
      accessorKey: 'animalCode',
      header: 'Animal ID',
      cell: ({ row }) => (
        <span className="font-semibold text-gray-900 dark:text-white">
          {formatCodeLabel(row.original.animalCode)}
        </span>
      ),
    },
    { accessorKey: 'issue', header: 'Issue / Case' },
    {
      accessorKey: 'severity',
      header: 'Severity',
      cell: ({ row }) => <span>{formatLabel(row.original.severity)}</span>,
    },
    { accessorKey: 'visitDate', header: 'Visit Date', cell: ({ row }) => formatDate(row.original.visitDate) },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <span className="rounded-full bg-[#FDF3DB] px-2.5 py-0.5 text-[10px] font-bold text-[#8F6828]">
          {formatLabel(row.original.status)}
        </span>
      ),
    },
  ];

  return (
    <div className="flex flex-1 flex-col space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Veterinary &amp; Medicine Management
          </h1>
          <p className="text-xs text-gray-600 dark:text-slate-400">
            Monitor animal health cases, log treatments, and track medicine stock.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFeedback(null);
            setShowForm((v) => !v);
          }}
          className="rounded-xl bg-[#A57C36] px-4 py-2 text-xs font-bold text-white"
        >
          + Log Treatment / Case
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

      {showForm && (
        <div className="grid gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs dark:border-[#242E38] dark:bg-[#141A20] sm:grid-cols-3">
          <div>
            <label className="mb-1 block font-semibold">
              Animal <span className="text-red-500">*</span>
            </label>
            <select
              value={form.animalId || animals[0]?._id || ''}
              onChange={(e) => setForm({ ...form, animalId: e.target.value })}
              className="w-full rounded-xl border px-3 py-2"
            >
              {animals.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.animalCode} — {a.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              Farm <span className="text-red-500">*</span>
            </label>
            <select
              value={form.farmId || farms[0]?._id || ''}
              onChange={(e) => setForm({ ...form, farmId: e.target.value })}
              className="w-full rounded-xl border px-3 py-2"
            >
              {farms.map((f) => (
                <option key={f._id} value={f._id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              Severity <span className="text-red-500">*</span>
            </label>
            <select
              value={form.severity}
              onChange={(e) => setForm({ ...form, severity: e.target.value })}
              className="w-full rounded-xl border px-3 py-2"
            >
              {CASE_SEVERITIES.map((s) => (
                <option key={s} value={s}>
                  {formatLabel(s)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              Health Issue <span className="text-red-500">*</span>
            </label>
            <input
              placeholder="e.g. Sub-clinical Mastitis"
              value={form.issue}
              onChange={(e) => setForm({ ...form, issue: e.target.value })}
              className="w-full rounded-xl border px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              Treatment Given <span className="text-red-500">*</span>
            </label>
            <input
              placeholder="Antibiotic course + topical ointment"
              value={form.treatmentGiven}
              onChange={(e) => setForm({ ...form, treatmentGiven: e.target.value })}
              className="w-full rounded-xl border px-3 py-2"
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              disabled={createVet.isPending}
              onClick={() => createVet.mutate()}
              className="w-full rounded-xl bg-[#1E5B32] px-4 py-2 font-bold text-white disabled:opacity-50"
            >
              {createVet.isPending ? 'Saving...' : 'Save Veterinary Record'}
            </button>
          </div>
        </div>
      )}

      <DataTable columns={columns} data={records} />

      <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 dark:border-[#242E38] dark:bg-[#141A20]">
        <h2 className="mb-3 text-base font-bold">Veterinary Medicines Inventory</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {medicines.map((m) => (
            <div key={m._id} className="rounded-xl border border-[#EFE9D8] p-3 text-xs dark:border-[#242E38]">
              <div className="font-bold text-gray-900 dark:text-white">{m.name}</div>
              <div className="text-gray-500">
                Code: {m.code} • Category: {m.category}
              </div>
              <div className="mt-1 font-semibold text-[#1E5B32]">
                Stock: {m.stockQuantity} {m.unit}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

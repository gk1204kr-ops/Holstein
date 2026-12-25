'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import type { MilkCollectionDTO } from '@holstein/shared-types';
import { formatDate, generateIdempotencyKey } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';
import { DataTable } from '@/components/DataTable';
import { validateMilkCollectionForm } from '@/lib/validation';

export default function MilkCollectionPage() {
  const queryClient = useQueryClient();
  const [shift, setShift] = useState<'MORNING' | 'EVENING'>('MORNING');
  const [farmId, setFarmId] = useState('');
  const [quantityLitres, setQuantityLitres] = useState('');
  const [fatPercent, setFatPercent] = useState('4.2');
  const [snfPercent, setSnfPercent] = useState('8.7');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const { data: farms = [] } = useQuery({
    queryKey: ['admin-farms'],
    queryFn: async () => (await adminApiClient.erp.getFarms()).data,
  });

  const { data: collections = [] } = useQuery({
    queryKey: ['admin-milk-collections'],
    queryFn: async () => (await adminApiClient.erp.getMilkCollections({ limit: 50 })).data,
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const resolvedFarmId = farmId || farms[0]?._id || '';
      validateMilkCollectionForm({
        farmId: resolvedFarmId,
        quantityLitres,
        fatPercent,
        snfPercent,
      });
      return adminApiClient.erp.createMilkCollection({
        farmId: resolvedFarmId,
        sourceType: 'FARM',
        shift,
        quantityLitres: Number(quantityLitres),
        fatPercent: Number(fatPercent),
        snfPercent: Number(snfPercent),
        clientRequestId: generateIdempotencyKey('admin_milk'),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-milk-collections'] });
      setQuantityLitres('');
      setFeedback({ type: 'success', text: 'Milk collection entry saved cleanly.' });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message || 'Failed to save milk collection.' });
    },
  });

  const columns: ColumnDef<MilkCollectionDTO>[] = [
    {
      accessorKey: 'collectionDate',
      header: 'Date & Time',
      cell: ({ row }) => formatDate(row.original.collectionDate, true),
    },
    { accessorKey: 'farmName', header: 'Farm / Center' },
    {
      accessorKey: 'shift',
      header: 'Type',
      cell: ({ row }) => (
        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-semibold text-blue-700">
          {row.original.shift}
        </span>
      ),
    },
    {
      accessorKey: 'quantityLitres',
      header: 'Quantity (Ltr)',
      cell: ({ row }) => <strong>{row.original.quantityLitres} L</strong>,
    },
    { accessorKey: 'collectorName', header: 'Collector' },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <span className="rounded-full bg-green-50 px-2.5 py-0.5 text-[10px] font-semibold text-green-700">
          {row.original.status}
        </span>
      ),
    },
  ];

  return (
    <div className="flex flex-1 flex-col space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Milk Collection Platform</h1>
        <p className="text-xs text-gray-600">Track, manage & record morning and evening milk collection from farms & centers.</p>
      </div>

      <div className="grid flex-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col lg:col-span-2">
          <DataTable columns={columns} data={collections} searchPlaceholder="Search milk entries..." />
        </div>

        {/* Quick Quantity Entry matching Screenshot 2 */}
        <div className="h-fit rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-gray-900">Quick Quantity Entry</h2>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setShift('MORNING')}
              className={`rounded-xl p-2.5 text-xs font-bold ${
                shift === 'MORNING' ? 'bg-[#A57C36] text-white' : 'border border-[#E6DEC8] text-gray-700'
              }`}
            >
              Morning Collection
            </button>
            <button
              type="button"
              onClick={() => setShift('EVENING')}
              className={`rounded-xl p-2.5 text-xs font-bold ${
                shift === 'EVENING' ? 'bg-[#A57C36] text-white' : 'border border-[#E6DEC8] text-gray-700'
              }`}
            >
              Evening Collection
            </button>
          </div>

          <div className="mt-4 space-y-3 text-xs">
            {feedback && (
              <div
                className={`rounded-xl border px-3 py-2 text-[11px] font-medium ${
                  feedback.type === 'success'
                    ? 'border-green-200 bg-green-50 text-green-800'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {feedback.text}
              </div>
            )}
            <div>
              <label className="font-semibold text-gray-600">
                Farm / Center <span className="text-red-500">*</span>
              </label>
              <select
                value={farmId || farms[0]?._id || ''}
                onChange={(e) => setFarmId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
              >
                {farms.map((f) => (
                  <option key={f._id} value={f._id}>{f.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-semibold text-gray-600">
                Quantity (Ltr) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                value={quantityLitres}
                onChange={(e) => setQuantityLitres(e.target.value)}
                placeholder="Enter Quantity"
                className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="font-semibold text-gray-600">
                  FAT % <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={fatPercent}
                  onChange={(e) => setFatPercent(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold text-gray-600">
                  SNF % <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={snfPercent}
                  onChange={(e) => setSnfPercent(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
              </div>
            </div>
            <button
              type="button"
              disabled={saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
              className="w-full rounded-xl bg-[#5B8F29] py-2.5 text-xs font-bold text-white hover:bg-[#4b7821] disabled:opacity-50"
            >
              {saveMutation.isPending ? 'Saving...' : 'Save Collection'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

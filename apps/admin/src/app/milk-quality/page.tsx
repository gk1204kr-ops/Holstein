'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts';
import type { MilkQualityRecordDTO } from '@holstein/shared-types';
import { formatDate } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';
import { DataTable } from '@/components/DataTable';
import { validateMilkQualityForm } from '@/lib/validation';

export default function MilkQualityPage() {
  const queryClient = useQueryClient();
  const [farmId, setFarmId] = useState('');
  const [fatPercent, setFatPercent] = useState('4.3');
  const [snfPercent, setSnfPercent] = useState('8.8');
  const [proteinPercent, setProteinPercent] = useState('3.4');
  const [result, setResult] = useState<'PASSED' | 'RETEST_REQUIRED' | 'FAILED'>('PASSED');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const { data: farms = [] } = useQuery({
    queryKey: ['admin-farms'],
    queryFn: async () => (await adminApiClient.erp.getFarms()).data,
  });

  const { data: records = [] } = useQuery({
    queryKey: ['admin-milk-quality'],
    queryFn: async () => (await adminApiClient.erp.getMilkQualityRecords({ limit: 50 })).data,
  });

  const createTest = useMutation({
    mutationFn: () => {
      const resolvedFarmId = farmId || farms[0]?._id || '';
      validateMilkQualityForm({
        farmId: resolvedFarmId,
        fatPercent,
        snfPercent,
        proteinPercent,
      });
      return adminApiClient.erp.createMilkQualityRecord({
        farmId: resolvedFarmId,
        fatPercent: Number(fatPercent),
        snfPercent: Number(snfPercent),
        proteinPercent: Number(proteinPercent),
        result,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-milk-quality'] });
      setFeedback({ type: 'success', text: 'Milk quality lab result recorded cleanly.' });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message || 'Failed to record lab result.' });
    },
  });

  const avgs = useMemo(() => {
    if (records.length === 0) return { fat: 0, snf: 0, protein: 0, passRate: 0 };
    const fat = records.reduce((s, r) => s + r.fatPercent, 0) / records.length;
    const snf = records.reduce((s, r) => s + r.snfPercent, 0) / records.length;
    const protein = records.reduce((s, r) => s + r.proteinPercent, 0) / records.length;
    const passed = records.filter((r) => r.result === 'PASSED').length;
    return {
      fat: fat.toFixed(1),
      snf: snf.toFixed(1),
      protein: protein.toFixed(1),
      passRate: Math.round((passed / records.length) * 100),
    };
  }, [records]);

  const columns: ColumnDef<MilkQualityRecordDTO>[] = [
    { accessorKey: 'testedAt', header: 'Date & Time', cell: ({ row }) => formatDate(row.original.testedAt, true) },
    { accessorKey: 'animalCode', header: 'Animal ID', cell: ({ row }) => row.original.animalCode || 'Herd Bulk' },
    { accessorKey: 'fatPercent', header: 'FAT %' },
    { accessorKey: 'snfPercent', header: 'SNF %' },
    { accessorKey: 'proteinPercent', header: 'Protein %' },
    { accessorKey: 'result', header: 'Result' },
    { accessorKey: 'testedBy', header: 'Tested By' },
  ];

  const chartData = [...records].reverse().map((r) => ({
    date: formatDate(r.testedAt),
    FAT: r.fatPercent,
    SNF: r.snfPercent,
    Protein: r.proteinPercent,
  }));

  return (
    <div className="flex flex-1 flex-col space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Quality Management</h1>
        <p className="text-xs text-gray-600">Monitor milk quality parameters (FAT, SNF, Protein) & lab test outcomes.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4">
          <div className="text-xs text-gray-500">Average FAT</div>
          <div className="mt-1 text-2xl font-extrabold text-[#8D682B]">{avgs.fat}%</div>
        </div>
        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4">
          <div className="text-xs text-gray-500">Average SNF</div>
          <div className="mt-1 text-2xl font-extrabold text-[#8D682B]">{avgs.snf}%</div>
        </div>
        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4">
          <div className="text-xs text-gray-500">Average Protein</div>
          <div className="mt-1 text-2xl font-extrabold text-[#8D682B]">{avgs.protein}%</div>
        </div>
        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4">
          <div className="text-xs text-gray-500">Quality Tests Passed</div>
          <div className="mt-1 text-2xl font-extrabold text-[#1E5B32]">{avgs.passRate}%</div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 lg:col-span-2">
          <h2 className="mb-3 text-base font-bold">FAT, SNF & Protein Trends</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE9D8" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="SNF" stroke="#10B981" strokeWidth={2} />
                <Line type="monotone" dataKey="FAT" stroke="#2563EB" strokeWidth={2} />
                <Line type="monotone" dataKey="Protein" stroke="#8B5CF6" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs">
          <h2 className="mb-3 text-base font-bold">Log Quality Lab Test</h2>
          <div className="space-y-3">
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
              <label className="mb-1 block font-semibold">Farm <span className="text-red-500">*</span></label>
              <select
                value={farmId || farms[0]?._id || ''}
                onChange={(e) => setFarmId(e.target.value)}
                className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
              >
                {farms.map((f) => (
                  <option key={f._id} value={f._id}>{f.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">FAT % <span className="text-red-500">*</span></label>
              <input type="number" step="0.1" placeholder="FAT %" value={fatPercent} onChange={(e) => setFatPercent(e.target.value)} className="w-full rounded-xl border px-3 py-2" />
            </div>
            <div>
              <label className="mb-1 block font-semibold">SNF % <span className="text-red-500">*</span></label>
              <input type="number" step="0.1" placeholder="SNF %" value={snfPercent} onChange={(e) => setSnfPercent(e.target.value)} className="w-full rounded-xl border px-3 py-2" />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Protein % <span className="text-red-500">*</span></label>
              <input type="number" step="0.1" placeholder="Protein %" value={proteinPercent} onChange={(e) => setProteinPercent(e.target.value)} className="w-full rounded-xl border px-3 py-2" />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Result <span className="text-red-500">*</span></label>
              <select value={result} onChange={(e) => setResult(e.target.value as typeof result)} className="w-full rounded-xl border px-3 py-2">
                <option value="PASSED">PASSED</option>
                <option value="RETEST_REQUIRED">RETEST_REQUIRED</option>
                <option value="FAILED">FAILED</option>
              </select>
            </div>
            <button
              type="button"
              disabled={createTest.isPending}
              onClick={() => createTest.mutate()}
              className="w-full rounded-xl bg-[#A57C36] py-2.5 font-bold text-white disabled:opacity-50"
            >
              {createTest.isPending ? 'Recording...' : 'Record Lab Result'}
            </button>
          </div>
        </div>
      </div>

      <DataTable columns={columns} data={records} />
    </div>
  );
}

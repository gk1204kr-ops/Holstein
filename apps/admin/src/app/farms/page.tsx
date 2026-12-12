'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import type { FarmDTO } from '@holstein/shared-types';
import { adminApiClient } from '@/lib/api';
import { DataTable } from '@/components/DataTable';

export default function FarmsPage() {
  const queryClient = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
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
    mutationFn: () => adminApiClient.erp.createFarm({ ...form, capacity: Number(form.capacity) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-farms'] });
      setShowAdd(false);
    },
  });

  const columns: ColumnDef<FarmDTO>[] = [
    { accessorKey: 'code', header: 'Farm Code' },
    { accessorKey: 'name', header: 'Farm Name' },
    { accessorKey: 'ownerName', header: 'Owner' },
    { accessorKey: 'district', header: 'District' },
    { accessorKey: 'state', header: 'State' },
    { accessorKey: 'totalAnimals', header: 'Animals' },
    { accessorKey: 'capacity', header: 'Capacity' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Farm Management</h1>
          <p className="text-xs text-gray-600">Registered partner dairy farms & regional assignments.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="rounded-xl bg-[#A57C36] px-4 py-2 text-xs font-bold text-white"
        >
          + Add Partner Farm
        </button>
      </div>

      {showAdd && (
        <div className="grid gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-5 sm:grid-cols-4">
          <input placeholder="Code (GV-03)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="rounded-xl border px-3 py-2 text-xs" />
          <input placeholder="Farm Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl border px-3 py-2 text-xs" />
          <input placeholder="Owner Name" value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} className="rounded-xl border px-3 py-2 text-xs" />
          <input placeholder="10-digit Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-xl border px-3 py-2 text-xs" />
          <input placeholder="Village" value={form.village} onChange={(e) => setForm({ ...form, village: e.target.value })} className="rounded-xl border px-3 py-2 text-xs" />
          <input placeholder="District" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="rounded-xl border px-3 py-2 text-xs" />
          <input placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="rounded-xl border px-3 py-2 text-xs" />
          <button type="button" onClick={() => createMutation.mutate()} className="rounded-xl bg-[#1E5B32] px-4 py-2 text-xs font-bold text-white">
            Save Farm
          </button>
        </div>
      )}

      <DataTable columns={columns} data={farms} />
    </div>
  );
}

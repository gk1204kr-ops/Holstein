'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import { Plus, QrCode, Search } from 'lucide-react';
import type { AnimalDTO } from '@holstein/shared-types';
import { ANIMAL_CATEGORIES } from '@holstein/constants';
import { formatDate } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';
import { DataTable } from '@/components/DataTable';
import { validateAnimalForm } from '@/lib/validation';
import { formatCodeLabel, formatLabel } from '@/lib/formatLabel';

export default function AnimalsRegistryPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [selectedAnimal, setSelectedAnimal] = useState<AnimalDTO | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [newAnimal, setNewAnimal] = useState({
    farmId: '',
    animalCode: '',
    earTag: '',
    rfidTag: '',
    name: '',
    breed: 'Holstein Friesian',
    category: 'LACTATING_COW',
    gender: 'FEMALE',
    dateOfBirth: '2022-01-15',
    weightKg: 480,
  });

  const { data: farms } = useQuery({
    queryKey: ['admin-farms'],
    queryFn: async () => (await adminApiClient.erp.getFarms()).data,
  });

  const { data: animals = [] } = useQuery({
    queryKey: ['admin-animals', search, categoryFilter],
    queryFn: async () =>
      (
        await adminApiClient.erp.getAnimals({
          search: search || undefined,
          category: categoryFilter || undefined,
          limit: 100,
        })
      ).data,
  });

  const createMutation = useMutation({
    mutationFn: () => {
      const resolvedFarmId = newAnimal.farmId || farms?.[0]?._id || '';
      validateAnimalForm({ ...newAnimal, farmId: resolvedFarmId });
      return adminApiClient.erp.createAnimal({
        ...newAnimal,
        farmId: resolvedFarmId,
        animalCode: newAnimal.animalCode.trim().toUpperCase(),
        earTag: newAnimal.earTag.trim(),
        name: newAnimal.name.trim(),
        breed: newAnimal.breed.trim(),
        weightKg: Number(newAnimal.weightKg),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-animals'] });
      setShowCreate(false);
      setNewAnimal({
        farmId: '',
        animalCode: '',
        earTag: '',
        rfidTag: '',
        name: '',
        breed: 'Holstein Friesian',
        category: 'LACTATING_COW',
        gender: 'FEMALE',
        dateOfBirth: '2022-01-15',
        weightKg: 480,
      });
      setFeedback({ type: 'success', text: 'Animal registered cleanly.' });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message || 'Failed to register animal.' });
    },
  });

  const activeAnimal = selectedAnimal || animals[0] || null;

  const counts = useMemo(() => {
    return {
      total: animals.length,
      lactating: animals.filter((a) => a.category === 'LACTATING_COW').length,
      dry: animals.filter((a) => a.category === 'DRY_COW').length,
      heifers: animals.filter((a) => a.category === 'HEIFER').length,
      calves: animals.filter((a) => a.category === 'CALF').length,
    };
  }, [animals]);

  const columns: ColumnDef<AnimalDTO>[] = [
    {
      accessorKey: 'animalCode',
      header: 'Animal ID / Ear Tag',
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => setSelectedAnimal(row.original)}
          className="text-left"
        >
          <div className="font-bold text-gray-900">{formatCodeLabel(row.original.animalCode)}</div>
          <div className="text-[10px] text-gray-500">Ear Tag: {row.original.earTag}</div>
        </button>
      ),
    },
    {
      accessorKey: 'name',
      header: 'Name',
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => setSelectedAnimal(row.original)}
          className="flex items-center gap-2 font-semibold text-[#1E5B32]"
        >
          {row.original.photoUrl && (
            <img src={row.original.photoUrl} alt={row.original.name} className="h-7 w-7 rounded-md object-cover" />
          )}
          {row.original.name}
        </button>
      ),
    },
    { accessorKey: 'breed', header: 'Breed' },
    {
      accessorKey: 'gender',
      header: 'Gender',
      cell: ({ row }) => (
        <span className="rounded-full bg-pink-50 px-2 py-0.5 text-[10px] font-semibold text-pink-700">
          {row.original.gender}
        </span>
      ),
    },
    {
      accessorKey: 'weightKg',
      header: 'Weight',
      cell: ({ row }) => `${row.original.weightKg} kg`,
    },
    {
      accessorKey: 'healthStatus',
      header: 'Status',
      cell: ({ row }) => (
        <span className="rounded-full bg-[#E8F3EC] px-2.5 py-0.5 text-[10px] font-semibold text-[#1E5B32]">
          {formatLabel(row.original.category)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Farm Management &amp; Animal Registry</h1>
          <p className="text-xs text-gray-600 dark:text-slate-400">
            Manage and track all registered animals across farms with complete RFID, lifecycle & transfer history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by ear tag, RFID, name, or ID..."
              className="w-64 rounded-xl border border-[#E6DEC8] bg-white py-2 pl-9 pr-3 text-xs outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#A57C36] px-4 py-2 text-xs font-bold text-white hover:bg-[#8D682B]"
          >
            <Plus className="h-4 w-4" /> Register Animal
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: 'Total Animals', val: counts.total },
          { label: 'Lactating Cows', val: counts.lactating },
          { label: 'Dry Cows', val: counts.dry },
          { label: 'Heifers', val: counts.heifers },
          { label: 'Calves', val: counts.calves },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border border-[#E6DEC8] bg-white p-4">
            <div className="text-xs text-gray-500">{k.label}</div>
            <div className="mt-1 text-2xl font-extrabold text-[#8D682B]">{k.val}</div>
          </div>
        ))}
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

      {showCreate && (
        <div className="grid gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs dark:border-[#242E38] dark:bg-[#141A20] sm:grid-cols-4">
          <div>
            <label className="mb-1 block font-semibold">
              Farm <span className="text-red-500">*</span>
            </label>
            <select
              value={newAnimal.farmId || farms?.[0]?._id || ''}
              onChange={(e) => setNewAnimal({ ...newAnimal, farmId: e.target.value })}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            >
              {(farms || []).map((f) => (
                <option key={f._id} value={f._id}>{f.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              Animal ID <span className="text-red-500">*</span>
            </label>
            <input
              placeholder="e.g. A008"
              value={newAnimal.animalCode}
              onChange={(e) => setNewAnimal({ ...newAnimal, animalCode: e.target.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase() })}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              Ear Tag <span className="text-red-500">*</span>
            </label>
            <input
              placeholder="e.g. 1009"
              value={newAnimal.earTag}
              onChange={(e) => setNewAnimal({ ...newAnimal, earTag: e.target.value })}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              Animal Name <span className="text-red-500">*</span>
            </label>
            <input
              placeholder="Animal Name"
              value={newAnimal.name}
              onChange={(e) => setNewAnimal({ ...newAnimal, name: e.target.value })}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              Breed <span className="text-red-500">*</span>
            </label>
            <input
              placeholder="Breed"
              value={newAnimal.breed}
              onChange={(e) => setNewAnimal({ ...newAnimal, breed: e.target.value })}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              Category <span className="text-red-500">*</span>
            </label>
            <select
              value={newAnimal.category}
              onChange={(e) => setNewAnimal({ ...newAnimal, category: e.target.value })}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            >
              {ANIMAL_CATEGORIES.map((c) => (
                <option key={c} value={c}>{formatLabel(c)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              Date of Birth <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={newAnimal.dateOfBirth}
              onChange={(e) => setNewAnimal({ ...newAnimal, dateOfBirth: e.target.value })}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">
              Weight (kg) <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              placeholder="Weight (kg)"
              value={newAnimal.weightKg}
              onChange={(e) => setNewAnimal({ ...newAnimal, weightKg: Number(e.target.value) })}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
          </div>
          <div className="sm:col-span-4 flex justify-end">
            <button
              type="button"
              disabled={createMutation.isPending}
              onClick={() => createMutation.mutate()}
              className="rounded-xl bg-[#1E5B32] px-5 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {createMutation.isPending ? 'Saving...' : 'Save Animal Record'}
            </button>
          </div>
        </div>
      )}

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { code: '', label: 'All Animals' },
          { code: 'LACTATING_COW', label: 'Lactating Cows' },
          { code: 'HEIFER', label: 'Heifers' },
          { code: 'CALF', label: 'Calves' },
          { code: 'DRY_COW', label: 'Dry Cows' },
        ].map((tab) => (
          <button
            key={tab.code}
            type="button"
            onClick={() => setCategoryFilter(tab.code)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
              categoryFilter === tab.code
                ? 'bg-[#A57C36] text-white'
                : 'border border-[#E6DEC8] bg-white text-gray-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Split View: DataTable + Right Animal Inspector (matching Screenshot 5) */}
      <div className="grid flex-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col lg:col-span-2">
          <DataTable columns={columns} data={animals} searchPlaceholder="Filter rows..." />
        </div>

        <div className="h-fit rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-sm">
          {!activeAnimal ? (
            <p className="text-xs text-gray-500">Select an animal row to view full profile.</p>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-[#EFE9D8] pb-4">
                <div className="flex items-center gap-3">
                  {activeAnimal.photoUrl && (
                    <img
                      src={activeAnimal.photoUrl}
                      alt={activeAnimal.name}
                      className="h-16 w-16 rounded-xl object-cover"
                    />
                  )}
                  <div>
                    <h3 className="text-lg font-bold text-gray-900">{activeAnimal.name}</h3>
                    <div className="text-xs text-gray-500">ID: {activeAnimal.animalCode}</div>
                    <div className="text-xs text-gray-500">Ear Tag: {activeAnimal.earTag}</div>
                  </div>
                </div>
                <div className="rounded-lg bg-[#FAF8F3] p-2 text-center">
                  <QrCode className="mx-auto h-7 w-7 text-gray-700" />
                  <div className="mt-1 text-[9px] font-mono text-gray-500">
                    {activeAnimal.rfidTag || activeAnimal.earTag}
                  </div>
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <div className="font-bold text-[#A57C36]">Basic Information</div>
                  <div className="mt-1 grid grid-cols-3 gap-2">
                    <div><span className="text-gray-500 block">Breed</span>{activeAnimal.breed}</div>
                    <div><span className="text-gray-500 block">Gender</span>{activeAnimal.gender}</div>
                    <div><span className="text-gray-500 block">DOB</span>{formatDate(activeAnimal.dateOfBirth)}</div>
                  </div>
                </div>

                <div>
                  <div className="font-bold text-[#A57C36]">Weight & Physical</div>
                  <div className="mt-1 grid grid-cols-3 gap-2">
                    <div><span className="text-gray-500 block">Weight</span>{activeAnimal.weightKg} kg</div>
                    <div><span className="text-gray-500 block">Height</span>{activeAnimal.heightCm || 140} cm</div>
                    <div><span className="text-gray-500 block">BCS</span>{activeAnimal.bodyConditionScore || 3.5}/5</div>
                  </div>
                </div>

                <div>
                  <div className="font-bold text-[#A57C36]">Ownership & Lifecycle</div>
                  <div className="mt-1 grid grid-cols-2 gap-2">
                    <div><span className="text-gray-500 block">Assigned Farm</span>{activeAnimal.farmName || 'Green Valley Dairy Farm'}</div>
                    <div><span className="text-gray-500 block">Health Status</span>{activeAnimal.healthStatus}</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

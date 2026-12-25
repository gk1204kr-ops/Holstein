'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import {
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  Download,
  MapPin,
  Route,
  Target,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ROLES } from '@holstein/constants';
import type { LeadDTO } from '@holstein/shared-types';
import { formatCurrency, formatDate } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';
import { DataTable } from '@/components/DataTable';
import { downloadCsvExport } from '@/lib/exportCsv';
import { formatCodeLabel, formatLabel } from '@/lib/formatLabel';
import {
  PlansAndVisitsTab,
  SalesTeamTab,
  TargetsAndSettingsTab,
} from '@/components/crm/CrmOperationsTabs';

type SalesTabId = 'OVERVIEW' | 'CONFIRMED_LEADS' | 'FIELD_TEAM' | 'PLANS' | 'TARGETS';

export default function SalesManagementPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<SalesTabId>('CONFIRMED_LEADS');
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [bulkSalesmanId, setBulkSalesmanId] = useState('');
  const [showBulkAssign, setShowBulkAssign] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const { data: confirmedLeads = [] } = useQuery({
    queryKey: ['sales-confirmed-leads'],
    queryFn: async () => (await adminApiClient.crm.getLeads({ salesQueue: true, limit: 400 })).data,
  });

  const { data: salesTeam = [] } = useQuery({
    queryKey: ['crm-sales-team'],
    queryFn: async () => (await adminApiClient.crm.getSalesTeam()).data,
  });

  const { data: crmSettings } = useQuery({
    queryKey: ['crm-settings'],
    queryFn: async () => (await adminApiClient.crm.getCrmSettings()).data,
  });

  const { data: dashboard } = useQuery({
    queryKey: ['crm-dashboard', 'ALL'],
    queryFn: async () => (await adminApiClient.crm.getDashboard({})).data,
  });

  const fieldTeam = useMemo(
    () =>
      salesTeam.filter(
        (m) => m.roleCode !== ROLES.TELECALLER && m.teamCategory !== 'TELECALLER',
      ),
    [salesTeam],
  );

  const fieldExecutives = useMemo(
    () =>
      fieldTeam.filter((m) =>
        [
          ROLES.SALESMAN,
          ROLES.SALES_OFFICER,
          ROLES.TERRITORY_MANAGER,
          ROLES.AREA_MANAGER,
          ROLES.SALES_MANAGER,
        ].includes(m.roleCode as any),
      ),
    [fieldTeam],
  );

  const assignFieldSalesman = useMutation({
    mutationFn: ({ leadId, fieldSalesId }: { leadId: string; fieldSalesId: string }) =>
      adminApiClient.crm.transferLeadToSales(leadId, { fieldSalesId }),
    onSuccess: (res) => {
      setFeedback({
        type: 'success',
        text: `Lead ${res.data.leadNumber || res.data.name} assigned to Field Salesman ${res.data.fieldSalesName || ''}.`,
      });
      queryClient.invalidateQueries({ queryKey: ['sales-confirmed-leads'] });
      queryClient.invalidateQueries({ queryKey: ['admin-leads'] });
      queryClient.invalidateQueries({ queryKey: ['crm-sales-team'] });
      queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
    },
    onError: (err: Error) => setFeedback({ type: 'error', text: err.message }),
  });

  const bulkAssignSales = useMutation({
    mutationFn: () =>
      adminApiClient.crm.bulkAssignLeads({
        leadIds: selectedLeadIds,
        mode: 'MANUAL',
        assignedToId: bulkSalesmanId,
        stage: 'TRANSFERRED_TO_SALES',
        teamScope: 'FIELD_SALES',
      }),
    onSuccess: (res) => {
      setShowBulkAssign(false);
      setSelectedLeadIds([]);
      setFeedback({ type: 'success', text: res.message });
      queryClient.invalidateQueries({ queryKey: ['sales-confirmed-leads'] });
      queryClient.invalidateQueries({ queryKey: ['admin-leads'] });
      queryClient.invalidateQueries({ queryKey: ['crm-sales-team'] });
    },
    onError: (err: Error) => setFeedback({ type: 'error', text: err.message }),
  });

  const pendingFieldAssignCount = confirmedLeads.filter((l) => !l.fieldSalesId).length;
  const assignedToFieldCount = confirmedLeads.filter((l) => Boolean(l.fieldSalesId)).length;
  const wonCount = confirmedLeads.filter((l) => l.stage === 'WON').length;

  const salesmanChartData = useMemo(
    () =>
      fieldExecutives.map((s) => ({
        name: s.name.split(' ')[0] || s.name,
        assigned: s.assignedLeadsCount || 0,
        won: s.convertedLeadsCount || 0,
      })),
    [fieldExecutives],
  );

  const cols: ColumnDef<LeadDTO>[] = [
    {
      id: 'select',
      enableColumnFilter: false,
      enableSorting: false,
      header: () => (
        <input
          type="checkbox"
          checked={confirmedLeads.length > 0 && selectedLeadIds.length === confirmedLeads.length}
          onChange={(e) =>
            setSelectedLeadIds(e.target.checked ? confirmedLeads.map((l) => l._id) : [])
          }
        />
      ),
      cell: ({ row }) => (
        <input
          type="checkbox"
          checked={selectedLeadIds.includes(row.original._id)}
          onChange={(e) =>
            setSelectedLeadIds((prev) =>
              e.target.checked
                ? [...prev, row.original._id]
                : prev.filter((id) => id !== row.original._id),
            )
          }
        />
      ),
    },
    {
      accessorKey: 'leadNumber',
      header: 'Lead ID',
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => router.push(`/crm/leads/${row.original._id}`)}
          className="font-bold text-[#1D4ED8] hover:underline dark:text-blue-400"
        >
          {formatCodeLabel(row.original.leadNumber, `L${String(row.index + 1).padStart(3, '0')}`)}
        </button>
      ),
    },
    {
      accessorKey: 'name',
      header: 'Customer / Farm',
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => router.push(`/crm/leads/${row.original._id}`)}
          className="text-left font-semibold text-gray-900 hover:underline dark:text-white"
        >
          {row.original.name}
          {row.original.companyName ? (
            <div className="text-[10px] font-normal text-gray-500">{row.original.companyName}</div>
          ) : null}
        </button>
      ),
    },
    { accessorKey: 'phone', header: 'Mobile' },
    {
      id: 'telecallerName',
      accessorFn: (row) => row.telecallerName || 'Telecaller',
      header: 'Confirmed By',
      cell: ({ row }) => (
        <span className="font-semibold text-[#A57C36]">
          {row.original.telecallerName || 'Telecaller'}
        </span>
      ),
    },
    {
      id: 'productInterest',
      accessorFn: (row) => row.productInterest || '—',
      header: 'Product',
    },
    {
      id: 'location',
      accessorFn: (row) => [row.city, row.state].filter(Boolean).join(', ') || '—',
      header: 'City / State',
    },
    {
      id: 'confirmedAt',
      accessorFn: (row) =>
        row.confirmedAt || row.successDate
          ? formatDate(row.confirmedAt || row.successDate!)
          : formatDate(row.createdAt),
      header: 'Confirmed Date',
    },
    {
      id: 'fieldSalesName',
      accessorFn: (row) => row.fieldSalesName || 'Pending Assignment',
      header: 'Field Salesman',
      cell: ({ row }) => (
        <select
          aria-label={`Assign field salesman for ${row.original.name}`}
          value={row.original.fieldSalesId || ''}
          onChange={(e) => {
            if (!e.target.value) return;
            assignFieldSalesman.mutate({ leadId: row.original._id, fieldSalesId: e.target.value });
          }}
          className="rounded-lg border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-1 text-[11px] font-bold text-gray-900 dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-100"
        >
          <option value="">Assign Field Salesman...</option>
          {(fieldExecutives.length > 0 ? fieldExecutives : fieldTeam).map((s) => (
            <option key={s.userId} value={s.userId}>
              {s.name} ({s.territory || s.region || formatLabel(s.roleCode)})
            </option>
          ))}
        </select>
      ),
    },
    {
      id: 'stage',
      accessorFn: (row) => formatLabel(row.stage),
      header: 'Sales Stage',
      cell: ({ row }) => (
        <span
          className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
            row.original.stage === 'WON'
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
              : row.original.fieldSalesId
                ? 'bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-200'
                : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200'
          }`}
        >
          {formatLabel(row.original.stage)}
        </span>
      ),
    },
  ];

  const pipelineStages = useMemo(() => {
    if (crmSettings?.pipelineStages?.length) {
      return crmSettings.pipelineStages
        .filter((s) => s.isActive !== false)
        .map((s) => ({ ...s, label: formatLabel(s.label || s.key) }));
    }
    return [];
  }, [crmSettings]);

  const TABS: Array<{ id: SalesTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'CONFIRMED_LEADS', label: `Confirmed Leads (${confirmedLeads.length})`, icon: ClipboardCheck },
    { id: 'OVERVIEW', label: 'Sales Dashboard', icon: TrendingUp },
    { id: 'FIELD_TEAM', label: `Field Sales Team (${fieldTeam.length})`, icon: Users },
    { id: 'PLANS', label: 'Beat Plans & Visits', icon: Route },
    { id: 'TARGETS', label: 'Targets & Reports', icon: Target },
  ];

  return (
    <div className="flex flex-1 flex-col space-y-4">
      {/* Unified Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">
            Sales Management &amp; Field Operations
          </h1>
          <p className="text-xs text-gray-600 dark:text-slate-400">
            Dedicated Field Sales Module: Sales Manager assigns Telecaller-confirmed leads to on-field Salesmen, tracks Beat Plans, Visits &amp; Revenue Targets.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {selectedLeadIds.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setBulkSalesmanId(fieldExecutives[0]?.userId || '');
                setShowBulkAssign(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5B32] px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#174826]"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Assign Selected ({selectedLeadIds.length})
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              downloadCsvExport(
                'holstein-field-sales-leads.csv',
                [
                  { header: 'Lead ID', accessor: (l) => l.leadNumber || '' },
                  { header: 'Name', accessor: (l) => l.name },
                  { header: 'Mobile', accessor: (l) => l.phone },
                  { header: 'Confirmed By Telecaller', accessor: (l) => l.telecallerName || '' },
                  { header: 'Field Salesman', accessor: (l) => l.fieldSalesName || 'Pending' },
                  { header: 'Stage', accessor: (l) => formatLabel(l.stage) },
                  { header: 'Product', accessor: (l) => l.productInterest || '' },
                  { header: 'City', accessor: (l) => l.city || '' },
                  { header: 'State', accessor: (l) => l.state || '' },
                ],
                confirmedLeads,
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2 text-xs font-bold text-gray-800 hover:bg-[#FAF8F3] dark:border-[#242E38] dark:bg-[#141A20] dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" /> Export Sales Queue
          </button>
        </div>
      </div>

      {/* Single Clean Navigation Bar */}
      <div className="flex flex-wrap gap-2 border-b border-[#E6DEC8] pb-3 dark:border-[#242E38]">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                active
                  ? 'bg-gradient-to-r from-[#C89F4E] to-[#A67C36] text-white shadow-xs'
                  : 'border border-[#E6DEC8] bg-white text-gray-700 hover:bg-[#FAF8F3] dark:border-[#242E38] dark:bg-[#141A20] dark:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2 text-xs font-semibold ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)}><X className="h-4 w-4" /></button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
          <div className="text-[11px] font-semibold text-gray-500">Confirmed Leads Queue</div>
          <div className="mt-1 text-2xl font-extrabold text-gray-900 dark:text-white">{confirmedLeads.length}</div>
          <div className="mt-0.5 text-[11px] font-medium text-[#A57C36]">Transferred from Telecallers</div>
        </div>
        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
          <div className="text-[11px] font-semibold text-gray-500">Awaiting Field Assignment</div>
          <div className="mt-1 text-2xl font-extrabold text-amber-600">{pendingFieldAssignCount}</div>
          <div className="mt-0.5 text-[11px] font-medium text-gray-500">Needs Sales Manager assignment</div>
        </div>
        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
          <div className="text-[11px] font-semibold text-gray-500">Assigned to Field Salesmen</div>
          <div className="mt-1 text-2xl font-extrabold text-[#1D4ED8]">{assignedToFieldCount}</div>
          <div className="mt-0.5 text-[11px] font-medium text-gray-500">{wonCount} Closed / Won orders</div>
        </div>
        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
          <div className="text-[11px] font-semibold text-gray-500">Field Target vs Achieved</div>
          <div className="mt-1 text-2xl font-extrabold text-[#1E5B32]">
            {formatCurrency(dashboard?.summary.salesAchievement || 0)}
          </div>
          <div className="mt-0.5 text-[11px] font-medium text-gray-500">
            Goal: {formatCurrency(dashboard?.summary.salesTarget || 0)}
          </div>
        </div>
      </div>

      {tab === 'CONFIRMED_LEADS' && (
        <DataTable
          columns={cols}
          data={confirmedLeads}
          enableColumnFilters
          initialPageSize={20}
          searchPlaceholder="Search confirmed leads, telecaller, field salesman, product, city..."
        />
      )}

      {tab === 'OVERVIEW' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
            <h3 className="mb-1 text-sm font-bold text-gray-900 dark:text-white">
              Field Salesman Workload &amp; Conversions
            </h3>
            <p className="mb-3 text-[11px] text-gray-500 dark:text-slate-400">
              Assigned vs Closed/Won field leads per on-field salesman
            </p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={salesmanChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE9D8" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="assigned" name="Assigned Leads" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="won" name="Won Leads" fill="#10B981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-white">
              <Briefcase className="h-4 w-4 text-[#A57C36]" /> Field Sales Executives ({fieldExecutives.length})
            </h3>
            <div className="space-y-2.5">
              {fieldExecutives.map((s) => (
                <div
                  key={s.userId}
                  className="flex items-center justify-between rounded-xl border border-[#EFE9D8] bg-[#FAF8F3] p-3 dark:border-[#242E38] dark:bg-[#192028]"
                >
                  <div>
                    <div className="font-bold text-gray-900 dark:text-white">{s.name}</div>
                    <div className="text-[11px] text-gray-500 dark:text-slate-400">
                      <MapPin className="mr-1 inline h-3 w-3" />
                      {[s.region, s.area, s.territory].filter(Boolean).join(' • ') || 'All Regions'} •{' '}
                      {formatLabel(s.roleCode)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-[#1D4ED8]">{s.assignedLeadsCount} Leads</div>
                    <div className="text-[10px] font-semibold text-[#1E5B32]">
                      {s.convertedLeadsCount} Won • {s.completedTasksCount} Tasks
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'FIELD_TEAM' && <SalesTeamTab salesTeam={salesTeam} mode="FIELD_SALES" />}
      {tab === 'PLANS' && <PlansAndVisitsTab salesTeam={fieldTeam} />}
      {tab === 'TARGETS' && <TargetsAndSettingsTab leads={confirmedLeads} salesTeam={fieldTeam} />}

      {/* Bulk Assign Field Salesman Modal */}
      {showBulkAssign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E6DEC8] bg-white text-xs shadow-2xl dark:border-[#242E38] dark:bg-[#141A20]">
            <div className="flex items-center justify-between bg-[#1E5B32] px-5 py-3.5 text-white">
              <h3 className="text-sm font-bold">
                Assign {selectedLeadIds.length} Confirmed Lead(s) to Field Sales
              </h3>
              <button type="button" onClick={() => setShowBulkAssign(false)}><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-4 p-5">
              <div>
                <label className="mb-1 block font-bold">Field Salesman *</label>
                <select
                  value={bulkSalesmanId}
                  onChange={(e) => setBulkSalesmanId(e.target.value)}
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                >
                  <option value="">Select Field Salesman...</option>
                  {(fieldExecutives.length > 0 ? fieldExecutives : fieldTeam).map((s) => (
                    <option key={s.userId} value={s.userId}>
                      {s.name} ({s.territory || s.region || formatLabel(s.roleCode)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowBulkAssign(false)} className="rounded-xl border border-[#E6DEC8] px-4 py-2 font-semibold">
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!bulkSalesmanId || bulkAssignSales.isPending}
                  onClick={() => bulkAssignSales.mutate()}
                  className="rounded-xl bg-[#1E5B32] px-5 py-2 font-bold text-white disabled:opacity-40"
                >
                  {bulkAssignSales.isPending ? 'Assigning...' : 'Assign to Field Sales'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

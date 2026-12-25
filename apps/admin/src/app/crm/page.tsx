'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import {
  Activity,
  BarChart3,
  CheckSquare,
  ClipboardList,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  Filter,
  Flame,
  Globe,
  Headphones,
  Kanban,
  ListFilter,
  Phone,
  Plug,
  Plus,
  RefreshCw,
  Settings,
  Shuffle,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LEAD_MEDIUMS, LEAD_PRIORITIES, LEAD_SOURCES, LEAD_STAGES, ROLES } from '@holstein/constants';
import type { CrmPipelineStageDTO, LeadDTO } from '@holstein/shared-types';
import { formatDate } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';
import { DataTable } from '@/components/DataTable';
import { downloadCsvExport } from '@/lib/exportCsv';
import { formatLabel } from '@/lib/formatLabel';
import { useAdminAuthStore } from '@/store/adminAuthStore';
import { LeadAssignmentEngineTab } from '@/components/crm/LeadAssignmentEngineTab';
import {
  BulkImportMediumTab,
  ThirdPartyIntegrationsTab,
  WebsiteAndManualMediumTab,
} from '@/components/crm/LeadGenerationMediumTabs';
import {
  CustomersTab,
  SalesTeamTab,
  TargetsAndSettingsTab,
  TasksTab,
} from '@/components/crm/CrmOperationsTabs';
import { CrmReportsTab } from '@/components/crm/CrmReportsTab';

type CrmTabId =
  | 'LEADS'
  | 'DASHBOARD'
  | 'SOURCES'
  | 'TELECALLERS'
  | 'ROUND_ROBIN'
  | 'TASKS'
  | 'CUSTOMERS'
  | 'REPORTS'
  | 'SETTINGS';

export default function AdvancedAdminCrmPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const currentUser = useAdminAuthStore((s) => s.user);
  const isTelecallerUser = currentUser?.roleCode === ROLES.TELECALLER;

  const [tab, setTab] = useState<CrmTabId>('LEADS');
  const [sourceSubTab, setSourceSubTab] = useState<'MANUAL_WEB' | 'BULK_IMPORT' | 'INTEGRATIONS'>('MANUAL_WEB');

  // Dashboard filters
  const [dashRange, setDashRange] = useState<'ALL' | 'TODAY' | 'WEEK' | 'MONTH'>('ALL');
  const [dashEmpFilter, setDashEmpFilter] = useState('');
  const [dashStageFilter, setDashStageFilter] = useState('');
  const [dashStateFilter, setDashStateFilter] = useState('');

  // Leads view & filters
  const [leadViewMode, setLeadViewMode] = useState<'KANBAN' | 'TABLE'>('TABLE');
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [leadMediumFilter, setLeadMediumFilter] = useState('');
  const [leadStageFilter, setLeadStageFilter] = useState('');
  const [leadSourceFilter, setLeadSourceFilter] = useState('');
  const [leadPriorityFilter, setLeadPriorityFilter] = useState('');
  const [leadOwnerFilter, setLeadOwnerFilter] = useState('');
  const [leadStartDate, setLeadStartDate] = useState('');
  const [leadEndDate, setLeadEndDate] = useState('');

  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [focusedTaskLeadId, setFocusedTaskLeadId] = useState<string | null>(null);
  const [showBulkUpdateModal, setShowBulkUpdateModal] = useState(false);
  const [bulkAssigneeIds, setBulkAssigneeIds] = useState<string[]>([]);
  const [bulkStage, setBulkStage] = useState('ASSIGNED');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    const qTab = sp.get('tab')?.toUpperCase();
    const qLeadId = sp.get('leadId');
    if (qTab === 'TASKS') setTab('TASKS');
    else if (qTab === 'DASHBOARD') setTab('DASHBOARD');
    else if (qTab === 'CUSTOMERS' || qTab === 'ENQUIRIES') setTab('CUSTOMERS');
    else if (qTab === 'REPORTS') setTab('REPORTS');
    if (qLeadId) {
      setFocusedTaskLeadId(qLeadId);
      setTab('TASKS');
    }
  }, []);

  const { data: dashboard } = useQuery({
    queryKey: ['crm-dashboard', dashRange],
    queryFn: async () =>
      (await adminApiClient.crm.getDashboard(dashRange === 'ALL' ? {} : { range: dashRange })).data,
  });

  const {
    data: leads = [],
    refetch: refetchLeads,
    isFetching: leadsFetching,
  } = useQuery({
    queryKey: [
      'admin-leads',
      leadMediumFilter,
      leadStageFilter,
      leadSourceFilter,
      leadPriorityFilter,
      leadOwnerFilter,
      leadStartDate,
      leadEndDate,
    ],
    queryFn: async () =>
      (
        await adminApiClient.crm.getLeads({
          limit: 500,
          medium: leadMediumFilter || undefined,
          stage: leadStageFilter || undefined,
          source: leadSourceFilter || undefined,
          priority: leadPriorityFilter || undefined,
          assignedToId: leadOwnerFilter || undefined,
          startDate: leadStartDate || undefined,
          endDate: leadEndDate || undefined,
        })
      ).data,
  });

  const { data: salesTeam = [] } = useQuery({
    queryKey: ['crm-sales-team'],
    queryFn: async () => (await adminApiClient.crm.getSalesTeam()).data,
  });

  const { data: crmSettings } = useQuery({
    queryKey: ['crm-settings'],
    queryFn: async () => (await adminApiClient.crm.getCrmSettings()).data,
  });

  const telecallers = useMemo(
    () => salesTeam.filter((s) => s.roleCode === 'TELECALLER' || s.teamCategory === 'TELECALLER'),
    [salesTeam],
  );

  const pipelineStages: CrmPipelineStageDTO[] = useMemo(() => {
    if (crmSettings?.pipelineStages?.length) {
      return crmSettings.pipelineStages
        .filter((s) => s.isActive !== false)
        .map((s) => ({ ...s, label: formatLabel(s.label || s.key) }));
    }
    return LEAD_STAGES.map((st, idx) => ({
      key: st,
      label: formatLabel(st),
      color: st === 'WON' || st === 'CONFIRMED' ? '#15803d' : st === 'LOST' ? '#dc2626' : '#1d4ed8',
      order: idx + 1,
      isActive: true,
    }));
  }, [crmSettings]);

  // Dashboard interactive filtered calculations
  const filteredDashLeads = useMemo(() => {
    return leads.filter((l) => {
      if (dashEmpFilter && l.telecallerId !== dashEmpFilter && l.assignedToId !== dashEmpFilter) {
        return false;
      }
      if (dashStageFilter && l.stage !== dashStageFilter) return false;
      if (dashStateFilter && (l.state || l.region || 'Unspecified') !== dashStateFilter) return false;
      return true;
    });
  }, [leads, dashEmpFilter, dashStageFilter, dashStateFilter]);

  const dashSummaryStats = useMemo(() => {
    const total = filteredDashLeads.length;
    const newCount = filteredDashLeads.filter((l) => l.stage === 'NEW' || !l.assignedToId).length;
    const inFollowUp = filteredDashLeads.filter(
      (l) => !['NEW', 'CONFIRMED', 'TRANSFERRED_TO_SALES', 'WON', 'LOST', 'NOT_MATURED'].includes(String(l.stage)),
    ).length;
    const confirmed = filteredDashLeads.filter((l) =>
      ['CONFIRMED', 'TRANSFERRED_TO_SALES'].includes(String(l.stage)),
    ).length;
    const won = filteredDashLeads.filter((l) => l.stage === 'WON').length;
    const lost = filteredDashLeads.filter((l) => ['LOST', 'NOT_MATURED'].includes(String(l.stage))).length;
    return { total, newCount, inFollowUp, confirmed, won, lost };
  }, [filteredDashLeads]);

  const stageChartData = useMemo(() => {
    if (!dashEmpFilter && !dashStageFilter && !dashStateFilter && dashboard?.leadStatusBreakdown) {
      return dashboard.leadStatusBreakdown.map((item) => ({
        label: formatLabel(item.label || item.stage),
        count: Number(item.count || 0),
      }));
    }
    return pipelineStages.map((st) => ({
      label: st.label,
      count: filteredDashLeads.filter((l) => l.stage === st.key).length,
    }));
  }, [dashboard, filteredDashLeads, pipelineStages, dashEmpFilter, dashStageFilter, dashStateFilter]);

  const sourceBreakdownList = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of filteredDashLeads) {
      const key = String(l.source || 'MANUAL');
      map.set(key, (map.get(key) || 0) + 1);
    }
    const total = filteredDashLeads.length || 1;
    return Array.from(map.entries())
      .map(([source, count]) => ({
        source: formatLabel(source),
        count,
        pct: Math.round((count / total) * 100),
      }))
      .sort((a, b) => b.count - a.count);
  }, [filteredDashLeads]);

  const stateBreakdownList = useMemo(() => {
    const map = new Map<string, { state: string; count: number; confirmed: number }>();
    for (const l of filteredDashLeads) {
      const st = (l.state || l.region || 'Unspecified').trim();
      const cur = map.get(st) || { state: st, count: 0, confirmed: 0 };
      cur.count += 1;
      if (['CONFIRMED', 'TRANSFERRED_TO_SALES', 'WON'].includes(String(l.stage))) cur.confirmed += 1;
      map.set(st, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [filteredDashLeads]);

  const availableStates = useMemo(() => {
    const s = new Set<string>();
    for (const l of leads) {
      const val = (l.state || l.region || '').trim();
      if (val) s.add(val);
    }
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [leads]);

  const openUniqueTaskForLead = (leadId: string) => {
    setFocusedTaskLeadId(leadId);
    setTab('TASKS');
  };

  const openLeadProfileById = (leadId: string) => {
    router.push(`/crm/leads/${leadId}`);
  };

  const updateLeadStageMutation = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: string }) =>
      adminApiClient.crm.updateLead(id, { stage }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-leads'] });
      queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['crm-tasks'] });
    },
  });

  const assignTelecallerMutation = useMutation({
    mutationFn: ({ leadId, assignedToId }: { leadId: string; assignedToId: string }) =>
      adminApiClient.crm.assignLead(leadId, {
        assignedToId,
        reason: isTelecallerUser ? 'Self-claimed by Telecaller' : 'Assigned to Telecaller by CRM Manager',
      }),
    onSuccess: (res) => {
      setFeedback({
        type: 'success',
        text: `Lead ${res.data.leadNumber || res.data.name} assigned to ${res.data.telecallerName || res.data.assignedToName || 'Telecaller'}.`,
      });
      queryClient.invalidateQueries({ queryKey: ['admin-leads'] });
      queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['crm-tasks'] });
    },
    onError: (err: Error) => setFeedback({ type: 'error', text: err.message }),
  });

  const bulkUpdateLeadsMutation = useMutation({
    mutationFn: () =>
      adminApiClient.crm.bulkAssignLeads({
        leadIds: selectedLeadIds,
        mode: 'MANUAL',
        assignedToIds: bulkAssigneeIds,
        assignedToId: bulkAssigneeIds[0],
        stage: bulkStage,
        teamScope: 'TELECALLER',
      }),
    onSuccess: (res) => {
      setShowBulkUpdateModal(false);
      setSelectedLeadIds([]);
      setBulkAssigneeIds([]);
      setFeedback({ type: 'success', text: res.message });
      queryClient.invalidateQueries({ queryKey: ['admin-leads'] });
      queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['crm-tasks'] });
    },
    onError: (err: Error) => setFeedback({ type: 'error', text: err.message }),
  });

  const archiveLeadMutation = useMutation({
    mutationFn: (id: string) => adminApiClient.crm.deleteLead(id, true),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-leads'] });
      queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
    },
  });

  const leadColumns: ColumnDef<LeadDTO>[] = [
    ...(!isTelecallerUser
      ? [
          {
            id: 'select',
            enableColumnFilter: false,
            enableSorting: false,
            header: () => (
              <input
                type="checkbox"
                checked={leads.length > 0 && selectedLeadIds.length === leads.length}
                onChange={(e) => setSelectedLeadIds(e.target.checked ? leads.map((l) => l._id) : [])}
              />
            ),
            cell: ({ row }: { row: { original: LeadDTO } }) => (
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
          } as ColumnDef<LeadDTO>,
        ]
      : []),
    {
      accessorKey: 'leadNumber',
      header: 'Lead ID',
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => openUniqueTaskForLead(row.original._id)}
          className="whitespace-nowrap font-bold text-[#1D4ED8] hover:underline dark:text-blue-400"
          title="Click to open this Lead's Unique Task & Follow-up Notes"
        >
          {row.original.leadNumber || row.original._id.slice(-6).toUpperCase()}
        </button>
      ),
    },
    {
      accessorKey: 'name',
      header: 'Name',
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => router.push(`/crm/leads/${row.original._id}`)}
          className="whitespace-nowrap text-left font-bold text-gray-900 hover:underline dark:text-white"
        >
          {row.original.name}
        </button>
      ),
    },
    {
      accessorKey: 'phone',
      header: 'Mobile',
      cell: ({ row }) => <span className="whitespace-nowrap">{row.original.phone}</span>,
    },
    {
      id: 'ownerName',
      accessorFn: (row) => row.ownerName || row.createdByName || 'CRM Manager',
      header: 'Owner',
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-gray-700 dark:text-slate-300">
          {row.original.ownerName || row.original.createdByName || 'CRM Manager'}
        </span>
      ),
    },
    {
      id: 'source',
      accessorFn: (row) => formatLabel(row.source),
      header: 'Source',
      cell: ({ row }) => (
        <span className="whitespace-nowrap font-medium">{formatLabel(row.original.source)}</span>
      ),
    },
    {
      id: 'telecallerName',
      accessorFn: (row) => row.telecallerName || row.assignedToName || 'Unassigned',
      header: 'Assignee',
      cell: ({ row }) => {
        const isUnassigned = !row.original.telecallerId && !row.original.assignedToId;
        if (isTelecallerUser) {
          return isUnassigned && currentUser?._id ? (
            <button
              type="button"
              onClick={() =>
                assignTelecallerMutation.mutate({
                  leadId: row.original._id,
                  assignedToId: currentUser._id,
                })
              }
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-[#1E5B32] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-[#174826]"
            >
              <UserPlus className="h-3 w-3" /> Assign to Me
            </button>
          ) : (
            <span className="whitespace-nowrap font-semibold">
              {row.original.telecallerName || row.original.assignedToName || 'Unassigned'}
            </span>
          );
        }
        return (
          <select
            aria-label={`Assign telecaller for ${row.original.name}`}
            value={row.original.telecallerId || row.original.assignedToId || ''}
            onChange={(e) => {
              if (!e.target.value) return;
              assignTelecallerMutation.mutate({
                leadId: row.original._id,
                assignedToId: e.target.value,
              });
            }}
            className="rounded-lg border border-[#E6DEC8] bg-[#FAF8F3] px-2 py-1 text-[11px] font-semibold dark:border-[#2D3844] dark:bg-[#192028]"
          >
            <option value="">Unassigned</option>
            {(telecallers.length > 0 ? telecallers : salesTeam).map((t) => (
              <option key={t.userId} value={t.userId}>
                {t.name}
              </option>
            ))}
          </select>
        );
      },
    },
    {
      id: 'stage',
      accessorFn: (row) => formatLabel(row.stage),
      header: 'Stage',
      cell: ({ row }) => (
        <select
          aria-label={`Lead stage for ${row.original.name}`}
          value={row.original.stage}
          onChange={(e) => updateLeadStageMutation.mutate({ id: row.original._id, stage: e.target.value })}
          className="rounded-lg border border-[#E6DEC8] bg-[#FAF8F3] px-2 py-1 text-[11px] font-semibold dark:border-[#2D3844] dark:bg-[#192028]"
        >
          {pipelineStages.map((st) => (
            <option key={st.key} value={st.key}>
              {st.label}
            </option>
          ))}
        </select>
      ),
    },
    {
      id: 'fieldSalesName',
      accessorFn: (row) => row.fieldSalesName || (row.transferredToSales ? 'Pending Salesman' : '—'),
      header: 'Sales Team Assignee',
      cell: ({ row }) =>
        row.original.fieldSalesName ? (
          <span className="inline-block whitespace-nowrap rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200">
            {row.original.fieldSalesName}
          </span>
        ) : row.original.transferredToSales ? (
          <span className="whitespace-nowrap text-[11px] font-semibold text-amber-600">
            In Sales Queue
          </span>
        ) : (
          <span className="text-gray-400">—</span>
        ),
    },
    {
      accessorKey: 'productInterest',
      header: 'Product Name',
      cell: ({ row }) => (
        <span className="block max-w-[180px] truncate">{row.original.productInterest || '—'}</span>
      ),
    },
    {
      id: 'createdAt',
      accessorFn: (row) => formatDate(row.createdAt, true),
      header: 'Created',
      cell: ({ row }) => (
        <span className="whitespace-nowrap">{formatDate(row.original.createdAt, true)}</span>
      ),
    },
    {
      id: 'successDate',
      accessorFn: (row) => (row.successDate || row.confirmedAt ? formatDate(row.successDate || row.confirmedAt!) : 'NA'),
      header: 'Success Date',
      cell: ({ row }) => (
        <span className="whitespace-nowrap">
          {row.original.successDate || row.original.confirmedAt
            ? formatDate(row.original.successDate || row.original.confirmedAt!)
            : 'NA'}
        </span>
      ),
    },
    {
      id: 'failureDate',
      accessorFn: (row) => (row.failureDate ? formatDate(row.failureDate) : 'NA'),
      header: 'Failure Date',
      cell: ({ row }) => (
        <span className="whitespace-nowrap">
          {row.original.failureDate ? formatDate(row.original.failureDate) : 'NA'}
        </span>
      ),
    },
    {
      accessorKey: 'address',
      header: 'Lead Address',
      cell: ({ row }) => (
        <span className="block max-w-[180px] truncate">{row.original.address || 'NA'}</span>
      ),
    },
    {
      accessorKey: 'city',
      header: 'City',
      cell: ({ row }) => <span className="whitespace-nowrap">{row.original.city || 'NA'}</span>,
    },
    {
      accessorKey: 'state',
      header: 'State',
      cell: ({ row }) => <span className="whitespace-nowrap">{row.original.state || 'NA'}</span>,
    },
    {
      accessorKey: '_id',
      header: 'DB ID',
      cell: ({ row }) => (
        <span className="whitespace-nowrap font-mono text-[10px] text-gray-500">
          {row.original._id.slice(-10)}
        </span>
      ),
    },
    {
      id: 'actions',
      enableColumnFilter: false,
      enableSorting: false,
      header: 'Actions',
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            title="Open Unique Task"
            onClick={() => openUniqueTaskForLead(row.original._id)}
            className="whitespace-nowrap rounded-lg bg-blue-50 px-2 py-1 text-[10px] font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-500/15 dark:text-blue-300"
          >
            Task
          </button>
          <button
            type="button"
            title="View Lead Profile"
            onClick={() => router.push(`/crm/leads/${row.original._id}`)}
            className="rounded-lg bg-[#FDF3DB] p-1.5 text-[#8F6828] dark:bg-[#2A2213] dark:text-[#E5C17B]"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          {!isTelecallerUser && (
            <button
              type="button"
              title="Archive Lead"
              onClick={() => archiveLeadMutation.mutate(row.original._id)}
              className="rounded-lg bg-red-50 p-1.5 text-red-600 dark:bg-red-500/15 dark:text-red-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  // Clean Single-Row CRM Header Navigation matching Reference Screenshots
  const NAV_TABS: Array<{ id: CrmTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'LEADS', label: `All Leads (${leads.length})`, icon: ClipboardList },
    { id: 'DASHBOARD', label: 'Dashboard', icon: BarChart3 },
    { id: 'SOURCES', label: 'Lead Sources (3)', icon: Globe },
    { id: 'TELECALLERS', label: `Telecallers (${telecallers.length})`, icon: Headphones },
    { id: 'ROUND_ROBIN', label: 'Round-Robin', icon: Shuffle },
    { id: 'TASKS', label: 'Lead Tasks', icon: CheckSquare },
    { id: 'CUSTOMERS', label: 'Customers & Enquiries', icon: Users },
    { id: 'REPORTS', label: 'Reports', icon: FileText },
    { id: 'SETTINGS', label: 'Settings', icon: Settings },
  ];

  const activeToolbarFilterCount = [
    leadMediumFilter,
    leadStageFilter,
    leadSourceFilter,
    leadPriorityFilter,
    leadOwnerFilter,
    leadStartDate,
    leadEndDate,
  ].filter(Boolean).length;

  return (
    <div className="flex flex-1 flex-col space-y-4">
      {/* Unified Header + Single-Row Navigation Strip */}
      <div className="rounded-2xl border border-[#E6DEC8] bg-white px-4 py-3 shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">
              CRM &amp; Telecalling Operations
            </h1>
            <p className="text-xs text-gray-500 dark:text-slate-400">
              Capture leads across 3 channels → Assign to Telecallers → Confirm &amp; hand over to Field Sales
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => router.push('/crm/leads/new')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#C89F4E] to-[#A67C36] px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:opacity-95"
            >
              <Plus className="h-4 w-4" /> New Lead
            </button>
          </div>
        </div>

        {/* Single Horizontal Nav Row */}
        <div className="mt-3 flex flex-wrap items-center gap-1 border-t border-[#EFE9D8] pt-2.5 dark:border-[#242E38]">
          {NAV_TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'bg-[#1D4ED8] text-white shadow-xs'
                    : 'text-gray-700 hover:bg-[#FAF8F3] dark:text-slate-300 dark:hover:bg-[#192028]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {t.label}
              </button>
            );
          })}
        </div>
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

      {/* =================================================================== */}
      {/* TAB 1: ALL LEADS (TRACKWICK TOOLBAR + FUNNEL COLUMN FILTERS)        */}
      {/* =================================================================== */}
      {tab === 'LEADS' && (
        <div className="flex flex-1 flex-col space-y-3">
          <div className="relative flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-xs shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-[#E6DEC8] p-0.5 dark:border-[#2D3844]">
                <button
                  type="button"
                  onClick={() => setLeadViewMode('TABLE')}
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1 font-bold ${
                    leadViewMode === 'TABLE' ? 'bg-[#1D4ED8] text-white' : 'text-gray-600 dark:text-slate-300'
                  }`}
                >
                  <ListFilter className="h-3.5 w-3.5" /> List
                </button>
                <button
                  type="button"
                  onClick={() => setLeadViewMode('KANBAN')}
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1 font-bold ${
                    leadViewMode === 'KANBAN' ? 'bg-[#1D4ED8] text-white' : 'text-gray-600 dark:text-slate-300'
                  }`}
                >
                  <Kanban className="h-3.5 w-3.5" /> Kanban
                </button>
              </div>

              <select
                aria-label="Filter by Lead Medium"
                value={leadMediumFilter}
                onChange={(e) => setLeadMediumFilter(e.target.value)}
                className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-1.5 font-semibold"
              >
                <option value="">All 3 Mediums</option>
                {LEAD_MEDIUMS.map((m) => (
                  <option key={m} value={m}>{formatLabel(m)}</option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowMoreFilters((v) => !v)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 font-bold ${
                  showMoreFilters || activeToolbarFilterCount > 0
                    ? 'border-[#1D4ED8] bg-blue-50 text-[#1D4ED8] dark:bg-blue-500/15 dark:text-blue-300'
                    : 'border-[#E6DEC8] bg-[#FAF8F3] text-gray-700 dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-200'
                }`}
              >
                <Filter className="h-3.5 w-3.5" />
                Filters {activeToolbarFilterCount > 0 ? `(${activeToolbarFilterCount})` : ''}
              </button>

              {activeToolbarFilterCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setLeadMediumFilter('');
                    setLeadStageFilter('');
                    setLeadSourceFilter('');
                    setLeadPriorityFilter('');
                    setLeadOwnerFilter('');
                    setLeadStartDate('');
                    setLeadEndDate('');
                  }}
                  className="text-[11px] font-bold text-red-600 hover:underline"
                >
                  Reset
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isTelecallerUser && selectedLeadIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setBulkAssigneeIds(telecallers[0]?.userId ? [telecallers[0].userId] : []);
                    setBulkStage('ASSIGNED');
                    setShowBulkUpdateModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#1D4ED8] px-3 py-1.5 font-bold text-white hover:bg-blue-700"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Assign / Update ({selectedLeadIds.length})
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  downloadCsvExport(
                    'holstein-leads.csv',
                    [
                      { header: 'Id', accessor: (l) => l.leadNumber || '' },
                      { header: 'Name', accessor: (l) => l.name },
                      { header: 'Mobile', accessor: (l) => l.phone },
                      { header: 'Owner', accessor: (l) => l.ownerName || l.createdByName || 'CRM Manager' },
                      { header: 'Source', accessor: (l) => formatLabel(l.source) },
                      { header: 'Assignee', accessor: (l) => l.telecallerName || l.assignedToName || 'Unassigned' },
                      { header: 'Stage', accessor: (l) => formatLabel(l.stage) },
                      { header: 'Sales Team Assignee', accessor: (l) => l.fieldSalesName || 'NA' },
                      { header: 'Product Name', accessor: (l) => l.productInterest || 'NA' },
                      { header: 'Created', accessor: (l) => formatDate(l.createdAt, true) },
                      { header: 'Success Date', accessor: (l) => (l.successDate || l.confirmedAt ? formatDate(l.successDate || l.confirmedAt!) : 'NA') },
                      { header: 'Failure Date', accessor: (l) => (l.failureDate ? formatDate(l.failureDate) : 'NA') },
                      { header: 'Lead Address', accessor: (l) => l.address || 'NA' },
                      { header: 'City', accessor: (l) => l.city || 'NA' },
                      { header: 'State', accessor: (l) => l.state || 'NA' },
                      { header: 'DBID', accessor: (l) => l._id },
                    ],
                    leads,
                  )
                }
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-1.5 font-bold dark:border-[#2D3844] dark:bg-[#192028]"
              >
                <Download className="h-3.5 w-3.5" /> Export
              </button>
              <button
                type="button"
                onClick={() => refetchLeads()}
                title="Refresh Leads"
                className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] p-1.5 text-gray-700 hover:bg-[#EFE7D4] dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-200"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${leadsFetching ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {showMoreFilters && (
            <div className="grid gap-2.5 rounded-2xl border border-[#E6DEC8] bg-white p-3.5 text-xs shadow-xs dark:border-[#242E38] dark:bg-[#141A20] sm:grid-cols-3 lg:grid-cols-6">
              <select value={leadSourceFilter} onChange={(e) => setLeadSourceFilter(e.target.value)} className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-2 font-semibold">
                <option value="">All Sources</option>
                {LEAD_SOURCES.map((s) => <option key={s} value={s}>{formatLabel(s)}</option>)}
              </select>
              <select value={leadStageFilter} onChange={(e) => setLeadStageFilter(e.target.value)} className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-2 font-semibold">
                <option value="">All Stages</option>
                {pipelineStages.map((st) => <option key={st.key} value={st.key}>{st.label}</option>)}
              </select>
              <select value={leadOwnerFilter} onChange={(e) => setLeadOwnerFilter(e.target.value)} className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-2 font-semibold">
                <option value="">All Assignees</option>
                {salesTeam.map((s) => <option key={s.userId} value={s.userId}>{s.name} ({formatLabel(s.roleCode)})</option>)}
              </select>
              <select value={leadPriorityFilter} onChange={(e) => setLeadPriorityFilter(e.target.value)} className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-2 font-semibold">
                <option value="">All Priorities</option>
                {LEAD_PRIORITIES.map((p) => <option key={p} value={p}>{formatLabel(p)}</option>)}
              </select>
              <input type="date" aria-label="From Date" value={leadStartDate} onChange={(e) => setLeadStartDate(e.target.value)} className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-1.5" />
              <input type="date" aria-label="To Date" value={leadEndDate} onChange={(e) => setLeadEndDate(e.target.value)} className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-1.5" />
            </div>
          )}

          {leadViewMode === 'KANBAN' ? (
            <div className="flex gap-3 overflow-x-auto pb-3">
              {pipelineStages.map((st) => {
                const colLeads = leads.filter((l) => l.stage === st.key);
                return (
                  <div
                    key={st.key}
                    className="flex w-80 shrink-0 flex-col rounded-2xl border border-[#E6DEC8] bg-[#FAF8F3] dark:border-[#242E38] dark:bg-[#141A20]"
                  >
                    <div
                      className="flex items-center justify-between rounded-t-2xl px-3.5 py-2.5 text-xs font-bold text-white"
                      style={{ backgroundColor: st.color || '#1d4ed8' }}
                    >
                      <div className="min-w-0">
                        <div className="truncate">{st.label}</div>
                        <div className="text-[10px] font-normal opacity-85">
                          Pending Task: {colLeads.filter((l) => !['WON', 'LOST', 'NOT_MATURED'].includes(String(l.stage))).length}
                        </div>
                      </div>
                      <span className="rounded-full bg-white/25 px-2.5 py-0.5 text-[11px] font-extrabold">
                        {colLeads.length}
                      </span>
                    </div>
                    <div className="max-h-[640px] flex-1 space-y-2.5 overflow-y-auto p-2.5">
                      {colLeads.length === 0 ? (
                        <div className="py-10 text-center text-[11px] text-gray-400">No leads in this stage</div>
                      ) : (
                        colLeads.map((l) => (
                          <div
                            key={l._id}
                            className="rounded-xl border border-[#E6DEC8] bg-white p-3 text-xs shadow-xs transition hover:border-[#1D4ED8] dark:border-[#2D3844] dark:bg-[#192028]"
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <button
                                type="button"
                                onClick={() => openUniqueTaskForLead(l._id)}
                                className="truncate text-left font-bold text-[#1D4ED8] hover:underline dark:text-blue-400"
                                title="Click Lead ID to open its Unique Task"
                              >
                                {l.leadNumber ? `(${l.leadNumber}) ` : ''}{l.name}
                              </button>
                              <button
                                type="button"
                                onClick={() => router.push(`/crm/leads/${l._id}`)}
                                className="shrink-0 rounded-md p-1 text-gray-400 hover:bg-[#FAF8F3] hover:text-[#A57C36]"
                                title="Open Full Lead Profile"
                              >
                                <Flame className={`h-3.5 w-3.5 ${l.priority === 'HOT' || l.priority === 'HIGH' ? 'text-amber-500' : 'opacity-40'}`} />
                              </button>
                            </div>
                            <div className="mt-1.5 grid grid-cols-2 gap-1 text-[11px] text-gray-700 dark:text-slate-300">
                              <div className="truncate">👤 {l.telecallerName || l.assignedToName || 'Unassigned'}</div>
                              <div className="truncate">📦 {l.productInterest || l.companyName || 'Dairy Feed'}</div>
                              <div className="truncate">📍 {[l.city, l.state].filter(Boolean).join(', ') || 'NA'}</div>
                              <div className="truncate">🕒 {formatDate(l.createdAt)}</div>
                            </div>
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-[#EFE9D8] pt-1.5 text-[10px] dark:border-[#242E38]">
                              <span className="inline-flex items-center gap-1 font-semibold text-[#1E5B32] dark:text-emerald-300">
                                <Phone className="h-3 w-3" /> {l.phone}
                              </span>
                              <span className="whitespace-nowrap rounded-full bg-blue-100 px-2 py-0.5 font-bold text-blue-800 dark:bg-blue-500/20 dark:text-blue-200">
                                {formatLabel(l.source)}
                              </span>
                            </div>
                            {l.fieldSalesName && (
                              <div className="mt-1.5 rounded-lg bg-emerald-100/80 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200">
                                Field Sales: {l.fieldSalesName}
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <DataTable
              columns={leadColumns}
              data={leads}
              enableColumnFilters
              initialPageSize={20}
              searchPlaceholder="Search lead ID, name, phone, source, product, city..."
            />
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: INTERACTIVE CRM DASHBOARD                                    */}
      {/* =================================================================== */}
      {tab === 'DASHBOARD' && dashboard && (
        <div className="space-y-5">
          {/* Top Interactive Filter Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-4 text-xs shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
            <div>
              <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                CRM Lead Distribution &amp; Monthly Analytics
              </h2>
              <p className="text-[11px] text-gray-500 dark:text-slate-400">
                Track leads generated per month, telecaller assignments, stage movement &amp; state breakdown
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter dashboard by Telecaller"
                value={dashEmpFilter}
                onChange={(e) => setDashEmpFilter(e.target.value)}
                className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-1.5 font-semibold"
              >
                <option value="">All Telecallers / Team</option>
                {(telecallers.length > 0 ? telecallers : salesTeam).map((t) => (
                  <option key={t.userId} value={t.userId}>{t.name}</option>
                ))}
              </select>
              <select
                aria-label="Filter dashboard by Stage"
                value={dashStageFilter}
                onChange={(e) => setDashStageFilter(e.target.value)}
                className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-1.5 font-semibold"
              >
                <option value="">All Lead Stages</option>
                {pipelineStages.map((st) => (
                  <option key={st.key} value={st.key}>{st.label}</option>
                ))}
              </select>
              <select
                aria-label="Filter dashboard by State"
                value={dashStateFilter}
                onChange={(e) => setDashStateFilter(e.target.value)}
                className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-1.5 font-semibold"
              >
                <option value="">All States</option>
                {availableStates.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
              <div className="inline-flex rounded-xl border border-[#E6DEC8] p-0.5 dark:border-[#2D3844]">
                {(['ALL', 'TODAY', 'WEEK', 'MONTH'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setDashRange(r)}
                    className={`rounded-lg px-2.5 py-1 font-bold ${
                      dashRange === r ? 'bg-[#1E5B32] text-white' : 'text-gray-600 dark:text-slate-300'
                    }`}
                  >
                    {r === 'ALL' ? 'All' : r === 'TODAY' ? 'Today' : r === 'WEEK' ? '7D' : 'Month'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Clear KPI Strip */}
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Total Leads', value: dashSummaryStats.total, hint: 'Matching filters' },
              { label: 'New / Unassigned', value: dashSummaryStats.newCount, hint: 'Ready for telecallers' },
              { label: 'In Follow-Up', value: dashSummaryStats.inFollowUp, hint: 'Active telecalling' },
              { label: 'Confirmed (For Sales)', value: dashSummaryStats.confirmed, hint: 'Sent to Sales Module' },
              { label: 'Won / Converted', value: dashSummaryStats.won, hint: 'Closed deals' },
              { label: 'Lost / Not Matured', value: dashSummaryStats.lost, hint: 'Dropped leads' },
            ].map((card) => (
              <div key={card.label} className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
                <div className="text-[11px] font-semibold text-gray-500">{card.label}</div>
                <div className="mt-1.5 text-2xl font-extrabold text-gray-900 dark:text-white">{card.value}</div>
                <div className="mt-1 text-[10px] font-medium text-[#A57C36]">{card.hint}</div>
              </div>
            ))}
          </div>

          {/* Row 1: Leads Generated Per Month Line Graph + Pipeline Stages Bar Graph */}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
              <div className="mb-3">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">Leads Generated Per Month (12-Month Trend)</h3>
                <p className="text-[11px] text-gray-500 dark:text-slate-400">
                  Monthly incoming leads vs confirmed leads handed over to Field Sales
                </p>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={dashboard.monthlyLeadStats || []} margin={{ top: 10, right: 16, left: -12, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EFE9D8" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Line
                      type="linear"
                      dataKey="total"
                      name="Leads Generated"
                      stroke="#1D4ED8"
                      strokeWidth={3}
                      dot={{ r: 4, fill: '#1D4ED8', strokeWidth: 1.5, stroke: '#FFFFFF' }}
                      activeDot={{ r: 6 }}
                    />
                    <Line
                      type="linear"
                      dataKey="confirmed"
                      name="Confirmed for Sales"
                      stroke="#10B981"
                      strokeWidth={3}
                      dot={{ r: 4, fill: '#10B981', strokeWidth: 1.5, stroke: '#FFFFFF' }}
                      activeDot={{ r: 6 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
              <div className="mb-3">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">Leads Distribution by Stage</h3>
                <p className="text-[11px] text-gray-500 dark:text-slate-400">
                  Current lead volume across every pipeline stage
                </p>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stageChartData} margin={{ top: 10, right: 16, left: -12, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EFE9D8" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Leads" fill="#C89F4E" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Row 2: Lead Task Performed Table (Matching Screenshot 2) + Source & State Breakdown */}
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-sm dark:border-[#242E38] dark:bg-[#141A20] lg:col-span-7">
              <h3 className="mb-1 text-sm font-bold text-gray-900 dark:text-white">
                Lead Tasks &amp; Stage Breakdown by Employee
              </h3>
              <p className="mb-3 text-[11px] text-gray-500 dark:text-slate-400">
                Pending, Overdue, In Progress, and Completed tasks per telecaller &amp; stage
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#EFE9D8] bg-[#FDF3DB]/50 text-sm font-bold text-gray-900 dark:border-[#242E38] dark:bg-[#1A222A] dark:text-white">
                    <tr>
                      <th className="px-3 py-2.5">Employee</th>
                      <th className="px-3 py-2.5">Lead Stage</th>
                      <th className="px-3 py-2.5">Pending</th>
                      <th className="px-3 py-2.5">Overdue</th>
                      <th className="px-3 py-2.5">In Progress</th>
                      <th className="px-3 py-2.5">Completed</th>
                      <th className="px-3 py-2.5">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE9D8] dark:divide-[#242E38]">
                    {(dashboard.telecallerTaskBreakdown || []).length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-3 py-6 text-center text-gray-400">
                          No lead task activity recorded in this window yet.
                        </td>
                      </tr>
                    ) : (
                      (dashboard.telecallerTaskBreakdown || []).map((row, idx) => (
                        <tr key={`${row.userId}-${row.stage}-${idx}`}>
                          <td className="px-3 py-2.5 font-semibold">{row.name}</td>
                          <td className="px-3 py-2.5">{formatLabel(row.stage)}</td>
                          <td className="px-3 py-2.5 font-bold text-amber-600">{row.pending}</td>
                          <td className="px-3 py-2.5 font-bold text-red-600">{row.overdue}</td>
                          <td className="px-3 py-2.5 text-blue-600">{row.inProgress}</td>
                          <td className="px-3 py-2.5 font-bold text-[#1E5B32]">{row.completed}</td>
                          <td className="px-3 py-2.5 font-extrabold">{row.total}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-5 lg:col-span-5">
              {/* Source Distribution with clear visual percentage bars */}
              <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
                <h3 className="mb-3 text-sm font-bold text-gray-900 dark:text-white">
                  Leads by Source &amp; Medium
                </h3>
                {sourceBreakdownList.length === 0 ? (
                  <p className="py-4 text-center text-gray-400">No leads yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {sourceBreakdownList.map((src) => (
                      <div key={src.source}>
                        <div className="mb-1 flex justify-between font-semibold">
                          <span>{src.source}</span>
                          <span>{src.count} ({src.pct}%)</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-[#242E38]">
                          <div className="h-full rounded-full bg-[#1D4ED8]" style={{ width: `${src.pct}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* State Distribution */}
              <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
                <h3 className="mb-3 text-sm font-bold text-gray-900 dark:text-white">
                  State-Wise Lead Distribution
                </h3>
                {stateBreakdownList.length === 0 ? (
                  <p className="py-4 text-center text-gray-400">No state data yet.</p>
                ) : (
                  <div className="space-y-2">
                    {stateBreakdownList.slice(0, 6).map((st) => (
                      <div key={st.state} className="flex items-center justify-between rounded-xl bg-[#FAF8F3] px-3 py-2 dark:bg-[#192028]">
                        <span className="font-semibold">{st.state}</span>
                        <span className="text-[11px] font-bold text-[#1E5B32]">
                          {st.count} Leads • {st.confirmed} Confirmed
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Upcoming Follow-Ups */}
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
            <h3 className="mb-3 text-sm font-bold">Upcoming Follow-Ups &amp; Recent Activity</h3>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-2">
                {dashboard.upcomingFollowUpsList.length === 0 ? (
                  <p className="text-gray-400">No follow-ups scheduled for the next 7 days.</p>
                ) : (
                  dashboard.upcomingFollowUpsList.map((f) => (
                    <div key={f._id} className="flex items-center justify-between rounded-xl bg-[#FAF8F3] px-3 py-2 dark:bg-[#192028]">
                      <div>
                        <button
                          type="button"
                          onClick={() => openUniqueTaskForLead(f._id)}
                          className="font-bold text-[#1D4ED8] hover:underline dark:text-blue-400"
                        >
                          {f.leadNumber || ''} {f.name} ({f.phone})
                        </button>
                        <div className="text-[10px] text-gray-500">Assignee: {f.assignedToName || 'Unassigned'}</div>
                      </div>
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                        {f.nextFollowUpDate ? formatDate(f.nextFollowUpDate) : 'Due'}
                      </span>
                    </div>
                  ))
                )}
              </div>
              <div className="space-y-2">
                {dashboard.recentActivities.slice(0, 5).map((act) => (
                  <div key={act.id} className="flex items-center gap-2 rounded-xl border border-[#EFE9D8] px-3 py-2 text-[11px] dark:border-[#242E38]">
                    <Activity className="h-3.5 w-3.5 shrink-0 text-[#A57C36]" />
                    <span className="flex-1 truncate">{act.title}</span>
                    <span className="text-[10px] text-gray-400">{formatDate(act.createdAt)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: LEAD SOURCES (3 SEPARATE MEDIUMS CLEANLY GROUPED)            */}
      {/* =================================================================== */}
      {tab === 'SOURCES' && (
        <div className="flex flex-1 flex-col space-y-4">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'MANUAL_WEB', label: '1. Website & Manual Leads', icon: Globe },
              { id: 'BULK_IMPORT', label: '2. Bulk CSV / Excel Import', icon: FileSpreadsheet },
              { id: 'INTEGRATIONS', label: '3. Third-Party Integrations', icon: Plug },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSourceSubTab(m.id as typeof sourceSubTab)}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                    sourceSubTab === m.id
                      ? 'bg-[#1E5B32] text-white shadow-xs'
                      : 'border border-[#E6DEC8] bg-white text-gray-700 hover:bg-[#FAF8F3] dark:border-[#242E38] dark:bg-[#141A20] dark:text-slate-200'
                  }`}
                >
                  <Icon className="h-4 w-4" /> {m.label}
                </button>
              );
            })}
          </div>

          {sourceSubTab === 'MANUAL_WEB' && (
            <WebsiteAndManualMediumTab
              leads={leads}
              salesTeam={salesTeam}
              onOpenTask={openUniqueTaskForLead}
              onOpenLead={(l) => router.push(`/crm/leads/${l._id}`)}
            />
          )}
          {sourceSubTab === 'BULK_IMPORT' && (
            <BulkImportMediumTab
              leads={leads}
              salesTeam={salesTeam}
              onOpenTask={openUniqueTaskForLead}
              onOpenLead={(l) => router.push(`/crm/leads/${l._id}`)}
            />
          )}
          {sourceSubTab === 'INTEGRATIONS' && (
            <ThirdPartyIntegrationsTab
              leads={leads}
              salesTeam={salesTeam}
              onOpenTask={openUniqueTaskForLead}
              onOpenLead={(l) => router.push(`/crm/leads/${l._id}`)}
            />
          )}
        </div>
      )}

      {/* TAB 4: TELECALLERS TEAM */}
      {tab === 'TELECALLERS' && (
        <div className="flex flex-1 flex-col space-y-6">
          <SalesTeamTab salesTeam={salesTeam} mode="TELECALLER" />
        </div>
      )}

      {/* TAB 4B: DEDICATED ROUND-ROBIN LEAD DISTRIBUTION */}
      {tab === 'ROUND_ROBIN' && (
        <div className="flex flex-1 flex-col space-y-6">
          <LeadAssignmentEngineTab
            leads={leads}
            salesTeam={salesTeam}
            teamLabel="Telecallers"
            teamScope="TELECALLER"
          />
        </div>
      )}

      {/* TAB 5: UNIQUE LEAD TASKS (1 UNIQUE TASK PER LEAD ID) */}
      {tab === 'TASKS' && (
        <div className="flex flex-1 flex-col">
          <TasksTab
            leads={leads}
            salesTeam={salesTeam}
            stages={pipelineStages}
            focusedLeadId={focusedTaskLeadId}
            onClearFocus={() => setFocusedTaskLeadId(null)}
            onSelectLeadTask={(leadId) => setFocusedTaskLeadId(leadId)}
            onOpenLeadProfile={openLeadProfileById}
          />
        </div>
      )}

      {/* TAB 6: CUSTOMERS, DEALERS & WEBSITE/APP ENQUIRIES */}
      {tab === 'CUSTOMERS' && (
        <div className="flex flex-1 flex-col">
          <CustomersTab salesTeam={salesTeam} />
        </div>
      )}

      {/* TAB 7: CRM REPORTS GENERATOR */}
      {tab === 'REPORTS' && (
        <div className="flex flex-1 flex-col">
          <CrmReportsTab leads={leads} salesTeam={salesTeam} stages={pipelineStages} />
        </div>
      )}

      {/* TAB 8: SETTINGS & TARGETS */}
      {tab === 'SETTINGS' && <TargetsAndSettingsTab leads={leads} salesTeam={salesTeam} />}

      {/* Bulk Assign Multiple Leads to Single or Multiple Telecallers Modal */}
      {showBulkUpdateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#E6DEC8] bg-white text-xs shadow-2xl dark:border-[#242E38] dark:bg-[#141A20]">
            <div className="flex items-center justify-between bg-[#1D4ED8] px-5 py-3.5 text-white">
              <h3 className="text-sm font-bold">Assign &amp; Update {selectedLeadIds.length} Lead(s)</h3>
              <button type="button" onClick={() => setShowBulkUpdateModal(false)}><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-4 p-5">
              <div>
                <label className="mb-1.5 block font-bold">
                  Select Telecaller Assignee(s) * (pick 1 or multiple to distribute evenly)
                </label>
                <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] p-2.5 dark:border-[#2D3844] dark:bg-[#192028]">
                  {(telecallers.length > 0 ? telecallers : salesTeam).map((t) => {
                    const checked = bulkAssigneeIds.includes(t.userId);
                    return (
                      <label
                        key={t.userId}
                        className="flex cursor-pointer items-center justify-between rounded-lg bg-white px-3 py-2 font-semibold dark:bg-[#141A20]"
                      >
                        <span className="inline-flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setBulkAssigneeIds((prev) =>
                                e.target.checked
                                  ? [...prev, t.userId]
                                  : prev.filter((id) => id !== t.userId),
                              )
                            }
                          />
                          {t.name}
                        </span>
                        <span className="text-[10px] text-gray-500">{formatLabel(t.roleCode)}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="mb-1 block font-bold">Stage *</label>
                <select
                  value={bulkStage}
                  onChange={(e) => setBulkStage(e.target.value)}
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                >
                  {pipelineStages.map((st) => (
                    <option key={st.key} value={st.key}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowBulkUpdateModal(false)} className="rounded-xl border border-[#E6DEC8] px-4 py-2 font-semibold">
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={bulkAssigneeIds.length === 0 || bulkUpdateLeadsMutation.isPending}
                  onClick={() => bulkUpdateLeadsMutation.mutate()}
                  className="rounded-xl bg-[#1D4ED8] px-5 py-2 font-bold text-white disabled:opacity-40"
                >
                  {bulkUpdateLeadsMutation.isPending ? 'Updating...' : 'Assign & Update'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

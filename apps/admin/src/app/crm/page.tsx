'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import {
  Activity,
  BarChart3,
  Briefcase,
  CheckSquare,
  ClipboardList,
  Download,
  Eye,
  Flame,
  Kanban,
  ListFilter,
  Mail,
  Phone,
  Plus,
  Route,
  Settings,
  Shuffle,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LEAD_PRIORITIES, LEAD_SOURCES, LEAD_STAGES } from '@holstein/constants';
import type { CrmPipelineStageDTO, LeadDTO } from '@holstein/shared-types';
import { formatCurrency, formatDate } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';
import { DataTable } from '@/components/DataTable';
import { downloadCsvExport } from '@/lib/exportCsv';
import { LeadDetailModal } from '@/components/crm/LeadDetailModal';
import { LeadAssignmentEngineTab } from '@/components/crm/LeadAssignmentEngineTab';
import {
  CustomersTab,
  PlansAndVisitsTab,
  SalesTeamTab,
  TargetsAndSettingsTab,
  TasksTab,
} from '@/components/crm/CrmOperationsTabs';
import { normalizeIndianPhone, validateLeadForm } from '@/lib/validation';

const PIE_COLORS = ['#A57C36', '#1E5B32', '#1D4ED8', '#7C3AED', '#DC2626', '#0D9488'];

type CrmTabId =
  | 'DASHBOARD'
  | 'LEADS'
  | 'ASSIGNMENT'
  | 'CUSTOMERS'
  | 'SALES_TEAM'
  | 'TASKS'
  | 'PLANS'
  | 'TARGETS';

export default function AdvancedAdminCrmPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<CrmTabId>('DASHBOARD');
  const [dashRange, setDashRange] = useState<'ALL' | 'TODAY' | 'WEEK' | 'MONTH'>('ALL');
  const [leadViewMode, setLeadViewMode] = useState<'TABLE' | 'KANBAN'>('KANBAN');
  const [leadStageFilter, setLeadStageFilter] = useState('');
  const [leadPriorityFilter, setLeadPriorityFilter] = useState('');
  const [leadRegionFilter, setLeadRegionFilter] = useState('');
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [detailLead, setDetailLead] = useState<LeadDTO | null>(null);
  const [showCreateLead, setShowCreateLead] = useState(false);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [bulkCsvText, setBulkCsvText] = useState('Name,Phone,Email,City,State,Region,Territory\nGurpreet Dairy Farm,9814001122,gurpreet@dairy.in,Ludhiana,Punjab,Punjab,Ludhiana');
  const [bulkAutoAssign, setBulkAutoAssign] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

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
    source: 'FIELD_VISIT',
    leadCategory: 'Dairy Feed',
    productInterest: 'Xtra Milk 8000',
    businessRequirement: '',
    estimatedBusinessValue: '',
    priority: 'MEDIUM',
    stage: 'NEW',
    assignedToId: '',
    nextFollowUpDate: '',
    notes: '',
    useAutoAssign: true,
  });

  const { data: dashboard } = useQuery({
    queryKey: ['crm-dashboard', dashRange],
    queryFn: async () =>
      (await adminApiClient.crm.getDashboard(dashRange === 'ALL' ? {} : { range: dashRange })).data,
  });

  const { data: leads = [] } = useQuery({
    queryKey: ['admin-leads', leadStageFilter, leadPriorityFilter, leadRegionFilter],
    queryFn: async () =>
      (
        await adminApiClient.crm.getLeads({
          limit: 250,
          stage: leadStageFilter || undefined,
          priority: leadPriorityFilter || undefined,
          region: leadRegionFilter || undefined,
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

  const pipelineStages: CrmPipelineStageDTO[] = useMemo(() => {
    if (crmSettings?.pipelineStages?.length) {
      return crmSettings.pipelineStages.filter((s) => s.isActive !== false);
    }
    return LEAD_STAGES.map((st, idx) => ({
      key: st,
      label: st.replace(/_/g, ' '),
      color: st === 'WON' ? '#15803d' : st === 'LOST' ? '#dc2626' : '#a57c36',
      order: idx + 1,
      isActive: true,
    }));
  }, [crmSettings]);

  const createLeadMutation = useMutation({
    mutationFn: () => {
      validateLeadForm({
        name: leadForm.name,
        phone: leadForm.phone,
        alternatePhone: leadForm.alternatePhone,
        email: leadForm.email,
        pincode: leadForm.pincode,
        city: leadForm.city,
        state: leadForm.state,
        region: leadForm.region,
        estimatedBusinessValue: leadForm.estimatedBusinessValue,
      });
      return adminApiClient.crm.createLead({
        ...leadForm,
        name: leadForm.name.trim(),
        phone: normalizeIndianPhone(leadForm.phone),
        alternatePhone: leadForm.alternatePhone.trim()
          ? normalizeIndianPhone(leadForm.alternatePhone)
          : '',
        email: leadForm.email.trim(),
        estimatedBusinessValue: leadForm.estimatedBusinessValue
          ? Number(leadForm.estimatedBusinessValue)
          : undefined,
        nextFollowUpDate: leadForm.nextFollowUpDate || undefined,
        assignedToId: leadForm.assignedToId || undefined,
      });
    },
    onSuccess: (res) => {
      setShowCreateLead(false);
      setLeadForm({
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
        source: 'FIELD_VISIT',
        leadCategory: 'Dairy Feed',
        productInterest: 'Xtra Milk 8000',
        businessRequirement: '',
        estimatedBusinessValue: '',
        priority: 'MEDIUM',
        stage: 'NEW',
        assignedToId: '',
        nextFollowUpDate: '',
        notes: '',
        useAutoAssign: true,
      });
      setFeedback({
        type: 'success',
        text: `Lead ${res.data.leadNumber || res.data.name} created${
          res.data.assignedToName ? ` & assigned to ${res.data.assignedToName}` : ''
        }.`,
      });
      queryClient.invalidateQueries({ queryKey: ['admin-leads'] });
      queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['crm-rr-logs'] });
    },
    onError: (err: Error) => setFeedback({ type: 'error', text: err.message }),
  });

  const bulkImportMutation = useMutation({
    mutationFn: () => {
      const lines = bulkCsvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const dataLines = lines[0]?.toLowerCase().startsWith('name') ? lines.slice(1) : lines;
      const rows = dataLines.map((line) => {
        const [name, phone, email, city, state, region, territory] = line.split(',').map((c) => c.trim());
        return { name, phone, email, city, state, region, territory };
      });
      return adminApiClient.crm.bulkImportLeads(rows, bulkAutoAssign);
    },
    onSuccess: (res) => {
      setShowBulkImport(false);
      setFeedback({
        type: 'success',
        text: `Imported ${res.data.createdCount} leads (${res.data.assignedCount} auto-assigned, ${res.data.skippedCount} skipped).`,
      });
      queryClient.invalidateQueries({ queryKey: ['admin-leads'] });
      queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
    },
    onError: (err: Error) => setFeedback({ type: 'error', text: err.message }),
  });

  const updateLeadStageMutation = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: string }) =>
      adminApiClient.crm.updateLead(id, { stage }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-leads'] });
      queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
    },
  });

  const bulkDistributeSelected = useMutation({
    mutationFn: () =>
      adminApiClient.crm.bulkAssignLeads({ leadIds: selectedLeadIds, mode: 'ROUND_ROBIN' }),
    onSuccess: (res) => {
      setSelectedLeadIds([]);
      setFeedback({ type: 'success', text: res.message });
      queryClient.invalidateQueries({ queryKey: ['admin-leads'] });
      queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['crm-rr-logs'] });
    },
  });

  const archiveLeadMutation = useMutation({
    mutationFn: (id: string) => adminApiClient.crm.deleteLead(id, true),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-leads'] });
      queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
    },
  });

  const leadColumns: ColumnDef<LeadDTO>[] = [
    {
      id: 'select',
      header: () => (
        <input
          type="checkbox"
          checked={leads.length > 0 && selectedLeadIds.length === leads.length}
          onChange={(e) => setSelectedLeadIds(e.target.checked ? leads.map((l) => l._id) : [])}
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
      accessorKey: 'name',
      header: 'Lead / Prospect',
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => setDetailLead(row.original)}
          className="text-left"
        >
          <div className="font-bold text-[#1D4ED8] hover:underline">
            {row.original.leadNumber ? `(${row.original.leadNumber}) ` : ''}
            {row.original.name}
          </div>
          <div className="text-[10px] text-gray-500">
            {row.original.companyName || row.original.farmOrBusinessName || 'Dairy Lead'}
          </div>
        </button>
      ),
    },
    {
      accessorKey: 'phone',
      header: 'Contact',
      cell: ({ row }) => (
        <div className="text-[11px]">
          <div>{row.original.phone}</div>
          {row.original.email && <div className="text-gray-400">{row.original.email}</div>}
        </div>
      ),
    },
    {
      accessorKey: 'region',
      header: 'Region / Territory',
      cell: ({ row }) =>
        [row.original.region, row.original.territory || row.original.city].filter(Boolean).join(' • ') || '—',
    },
    {
      accessorKey: 'priority',
      header: 'Priority',
      cell: ({ row }) => (
        <span
          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
            row.original.priority === 'HOT' || row.original.priority === 'HIGH'
              ? 'bg-amber-100 text-amber-800'
              : 'bg-gray-100 text-gray-700'
          }`}
        >
          {row.original.priority || 'MEDIUM'}
        </span>
      ),
    },
    {
      accessorKey: 'assignedToName',
      header: 'Owner',
      cell: ({ row }) => row.original.assignedToName || <span className="text-red-600 font-semibold">Unassigned</span>,
    },
    {
      accessorKey: 'stage',
      header: 'Pipeline Stage',
      cell: ({ row }) => (
        <select
          aria-label={`Lead stage for ${row.original.name}`}
          value={row.original.stage}
          onChange={(e) => updateLeadStageMutation.mutate({ id: row.original._id, stage: e.target.value })}
          className="rounded-lg border border-[#E6DEC8] bg-[#FAF8F3] px-2 py-1 text-[11px] font-semibold"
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
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            title="View Lead 360°"
            onClick={() => setDetailLead(row.original)}
            className="rounded-lg bg-[#FDF3DB] p-1.5 text-[#8F6828]"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Archive Lead"
            onClick={() => archiveLeadMutation.mutate(row.original._id)}
            className="rounded-lg bg-red-50 p-1.5 text-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  const NAV_TABS: Array<{ id: CrmTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'DASHBOARD', label: 'CRM Dashboard', icon: BarChart3 },
    { id: 'LEADS', label: `Leads & Pipeline (${leads.length})`, icon: ClipboardList },
    { id: 'ASSIGNMENT', label: 'Round-Robin Distribution', icon: Shuffle },
    { id: 'CUSTOMERS', label: 'Customers & Dealers', icon: Users },
    { id: 'SALES_TEAM', label: `Sales Team (${salesTeam.length})`, icon: Briefcase },
    { id: 'TASKS', label: 'Tasks (Lead & Customer)', icon: CheckSquare },
    { id: 'PLANS', label: 'Beat Plans & Visits', icon: Route },
    { id: 'TARGETS', label: 'Targets, Reports & Settings', icon: Settings },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Enterprise Sales CRM &amp; Lead Distribution
          </h1>
          <p className="text-xs text-gray-600 dark:text-slate-400">
            Unified lead pipeline, concurrency-safe round-robin assignment, tasks, beat plans, customers 360°, and HRM-linked sales team.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowBulkImport(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2 text-xs font-bold text-gray-800 dark:border-[#242E38] dark:bg-[#141A20] dark:text-slate-200"
          >
            <Upload className="h-3.5 w-3.5" /> Bulk Import
          </button>
          <button
            type="button"
            onClick={() => setShowCreateLead(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#A57C36] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#8E682B]"
          >
            <Plus className="h-4 w-4" /> New Lead
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)}><X className="h-4 w-4" /></button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E6DEC8] pb-3 dark:border-[#242E38]">
        {NAV_TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                active
                  ? 'bg-gradient-to-r from-[#C89F4E] to-[#A67C36] text-white shadow-sm'
                  : 'border border-[#E6DEC8] bg-white text-gray-700 hover:bg-[#FAF8F3] dark:border-[#242E38] dark:bg-[#141A20] dark:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* =================================================================== */}
      {/* TAB 1: CRM DASHBOARD                                                 */}
      {/* =================================================================== */}
      {tab === 'DASHBOARD' && dashboard && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-gray-700 dark:text-slate-300">
              Live Sales &amp; Pipeline Analytics
            </h2>
            <div className="flex gap-1.5">
              {(['ALL', 'TODAY', 'WEEK', 'MONTH'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setDashRange(r)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                    dashRange === r ? 'bg-[#1E5B32] text-white' : 'border border-[#E6DEC8] bg-white text-gray-700'
                  }`}
                >
                  {r === 'ALL' ? 'All Time' : r === 'TODAY' ? 'Today' : r === 'WEEK' ? 'This Week' : 'This Month'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6">
            {[
              { label: 'Total Leads', value: dashboard.summary.totalLeads, sub: `${dashboard.summary.newLeads} New • ${dashboard.summary.unassignedLeads} Unassigned` },
              { label: 'Active / Won Leads', value: `${dashboard.summary.activeLeads} / ${dashboard.summary.convertedLeads}`, sub: `${dashboard.summary.lostLeads} Lost • ${dashboard.summary.assignedLeads} Assigned` },
              { label: 'Customers', value: dashboard.summary.totalCustomers, sub: `${dashboard.summary.activeCustomers} Active accounts` },
              { label: 'Tasks (Pending / Overdue)', value: `${dashboard.summary.pendingTasks} / ${dashboard.summary.overdueTasks}`, sub: `${dashboard.summary.completedTasks} Completed • ${dashboard.summary.todaysTasks} Today` },
              { label: "Today's Visits & Follow-ups", value: `${dashboard.summary.todaysVisits} / ${dashboard.summary.upcomingFollowUps}`, sub: 'Field activity' },
              { label: 'Target vs Achievement', value: formatCurrency(dashboard.summary.salesAchievement), sub: `Goal: ${formatCurrency(dashboard.summary.salesTarget)}` },
            ].map((card) => (
              <div key={card.label} className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
                <div className="text-[11px] font-semibold text-gray-500">{card.label}</div>
                <div className="mt-1.5 text-xl font-extrabold text-gray-900 dark:text-white">{card.value}</div>
                <div className="mt-1 text-[10px] font-medium text-[#A57C36]">{card.sub}</div>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-sm dark:border-[#242E38] dark:bg-[#141A20] lg:col-span-2">
              <h3 className="mb-3 text-sm font-bold">Sales Pipeline Stage Distribution</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dashboard.leadStatusBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EFE9D8" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Leads" fill="#A57C36" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
              <h3 className="mb-3 text-sm font-bold">Lead Sources</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={dashboard.leadSourceBreakdown} dataKey="count" nameKey="source" outerRadius={80} label>
                      {dashboard.leadSourceBreakdown.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Salesman Performance & Follow-ups */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
              <h3 className="mb-3 text-sm font-bold">Salesman Performance</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="border-b border-[#EFE9D8] text-[10px] uppercase text-gray-500">
                    <tr>
                      <th className="py-2">Salesman</th>
                      <th className="py-2">Leads</th>
                      <th className="py-2">Won (%)</th>
                      <th className="py-2">Tasks Done</th>
                      <th className="py-2">Visits</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE9D8]">
                    {dashboard.salesmanPerformance.map((sp) => (
                      <tr key={sp.userId}>
                        <td className="py-2 font-bold">{sp.name}</td>
                        <td className="py-2">{sp.totalLeads}</td>
                        <td className="py-2 text-[#1E5B32] font-bold">{sp.convertedLeads} ({sp.conversionRate}%)</td>
                        <td className="py-2">{sp.completedTasks}</td>
                        <td className="py-2">{sp.visitsCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
              <h3 className="mb-3 text-sm font-bold">Upcoming Follow-Ups &amp; Recent Activities</h3>
              <div className="space-y-2">
                {dashboard.upcomingFollowUpsList.map((f) => (
                  <div key={f._id} className="flex items-center justify-between rounded-xl bg-[#FAF8F3] px-3 py-2 dark:bg-[#192028]">
                    <div>
                      <div className="font-bold">{f.name} ({f.phone})</div>
                      <div className="text-[10px] text-gray-500">Owner: {f.assignedToName || 'Unassigned'}</div>
                    </div>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                      {f.nextFollowUpDate ? formatDate(f.nextFollowUpDate) : 'Due'}
                    </span>
                  </div>
                ))}
                {dashboard.recentActivities.slice(0, 4).map((act) => (
                  <div key={act.id} className="flex items-center gap-2 border-t border-[#EFE9D8] pt-2 text-[11px]">
                    <Activity className="h-3.5 w-3.5 text-[#A57C36]" />
                    <span className="flex-1 truncate">{act.title}</span>
                    <span className="text-[10px] text-gray-400">{formatDate(act.createdAt)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: LEADS (KANBAN PIPELINE VIEW + TABLE VIEW)                     */}
      {/* =================================================================== */}
      {tab === 'LEADS' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-3.5 text-xs dark:border-[#242E38] dark:bg-[#141A20]">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-[#E6DEC8] p-0.5">
                <button
                  type="button"
                  onClick={() => setLeadViewMode('KANBAN')}
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-bold ${
                    leadViewMode === 'KANBAN' ? 'bg-[#A57C36] text-white' : 'text-gray-600'
                  }`}
                >
                  <Kanban className="h-3.5 w-3.5" /> Kanban Pipeline
                </button>
                <button
                  type="button"
                  onClick={() => setLeadViewMode('TABLE')}
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-bold ${
                    leadViewMode === 'TABLE' ? 'bg-[#A57C36] text-white' : 'text-gray-600'
                  }`}
                >
                  <ListFilter className="h-3.5 w-3.5" /> List Table
                </button>
              </div>

              <select value={leadStageFilter} onChange={(e) => setLeadStageFilter(e.target.value)} className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-2 font-semibold">
                <option value="">All Stages</option>
                {pipelineStages.map((st) => <option key={st.key} value={st.key}>{st.label}</option>)}
              </select>

              <select value={leadPriorityFilter} onChange={(e) => setLeadPriorityFilter(e.target.value)} className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-2 font-semibold">
                <option value="">All Priorities</option>
                {LEAD_PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>

              <input value={leadRegionFilter} onChange={(e) => setLeadRegionFilter(e.target.value)} placeholder="Filter region..." className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2" />
            </div>

            <div className="flex flex-wrap gap-2">
              {selectedLeadIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => bulkDistributeSelected.mutate()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5B32] px-3.5 py-2 font-bold text-white"
                >
                  <Shuffle className="h-3.5 w-3.5" /> Round-Robin Selected ({selectedLeadIds.length})
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  downloadCsvExport(
                    'holstein-leads.csv',
                    [
                      { header: 'Lead ID', accessor: (l) => l.leadNumber || '' },
                      { header: 'Name', accessor: (l) => l.name },
                      { header: 'Phone', accessor: (l) => l.phone },
                      { header: 'Email', accessor: (l) => l.email || '' },
                      { header: 'Stage', accessor: (l) => l.stage },
                      { header: 'Priority', accessor: (l) => l.priority || '' },
                      { header: 'Region', accessor: (l) => l.region || '' },
                      { header: 'Owner', accessor: (l) => l.assignedToName || 'Unassigned' },
                    ],
                    leads,
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] px-3 py-2 font-bold"
              >
                <Download className="h-3.5 w-3.5" /> Export Leads
              </button>
            </div>
          </div>

          {leadViewMode === 'KANBAN' ? (
            <div className="flex gap-4 overflow-x-auto pb-4">
              {pipelineStages.map((st) => {
                const colLeads = leads.filter((l) => l.stage === st.key);
                return (
                  <div
                    key={st.key}
                    className="w-72 shrink-0 rounded-2xl border border-[#E6DEC8] bg-[#FAF8F3] dark:border-[#242E38] dark:bg-[#141A20]"
                  >
                    <div
                      className="flex items-center justify-between rounded-t-2xl px-3.5 py-2.5 text-xs font-bold text-white"
                      style={{ backgroundColor: st.color || '#A57C36' }}
                    >
                      <span className="truncate">{st.label}</span>
                      <span className="rounded-full bg-white/25 px-2 py-0.5 text-[11px]">{colLeads.length}</span>
                    </div>
                    <div className="max-h-[560px] space-y-2.5 overflow-y-auto p-3">
                      {colLeads.length === 0 ? (
                        <div className="py-10 text-center text-[11px] text-gray-400">No leads found</div>
                      ) : (
                        colLeads.map((l) => (
                          <div
                            key={l._id}
                            onClick={() => setDetailLead(l)}
                            className="cursor-pointer rounded-xl border border-[#E6DEC8] bg-white p-3 text-xs shadow-xs transition hover:border-[#A57C36] dark:border-[#2D3844] dark:bg-[#192028]"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="truncate font-bold text-[#1D4ED8]">
                                {l.leadNumber ? `(${l.leadNumber}) ` : ''}{l.name}
                              </span>
                              {(l.priority === 'HOT' || l.priority === 'HIGH') && (
                                <Flame className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                              )}
                            </div>
                            <div className="mt-1.5 space-y-1 text-[11px] text-gray-600 dark:text-slate-300">
                              <div className="flex items-center justify-between">
                                <span className="truncate font-semibold">{l.assignedToName || 'Unassigned'}</span>
                                <span className="truncate text-gray-400">{l.companyName || l.city || 'NA'}</span>
                              </div>
                              <div className="flex items-center gap-1.5 text-[10px]">
                                <Phone className="h-3 w-3 text-[#1E5B32]" /> {l.phone}
                              </div>
                              {l.email && (
                                <div className="flex items-center gap-1.5 truncate text-[10px]">
                                  <Mail className="h-3 w-3 text-[#A57C36]" /> {l.email}
                                </div>
                              )}
                              <div className="flex items-center justify-between pt-1 text-[10px] text-gray-400">
                                <span>{l.source}</span>
                                <span>{formatDate(l.createdAt)}</span>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <DataTable columns={leadColumns} data={leads} searchPlaceholder="Search lead ID, name, phone, email, city..." />
          )}
        </div>
      )}

      {tab === 'ASSIGNMENT' && <LeadAssignmentEngineTab leads={leads} salesTeam={salesTeam} />}
      {tab === 'CUSTOMERS' && <CustomersTab salesTeam={salesTeam} />}
      {tab === 'SALES_TEAM' && <SalesTeamTab salesTeam={salesTeam} />}
      {tab === 'TASKS' && <TasksTab leads={leads} salesTeam={salesTeam} />}
      {tab === 'PLANS' && <PlansAndVisitsTab salesTeam={salesTeam} />}
      {tab === 'TARGETS' && <TargetsAndSettingsTab leads={leads} salesTeam={salesTeam} />}

      {/* Create Lead Modal */}
      {showCreateLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#E6DEC8] bg-white shadow-2xl dark:border-[#242E38] dark:bg-[#141A20]">
            <div className="flex items-center justify-between border-b border-[#EFE9D8] px-5 py-3.5">
              <h3 className="text-base font-bold">Create New Lead</h3>
              <button type="button" onClick={() => setShowCreateLead(false)}><X className="h-4 w-4" /></button>
            </div>
            <div className="grid gap-3 overflow-y-auto p-5 text-xs sm:grid-cols-3">
              <input placeholder="Lead Name *" value={leadForm.name} onChange={(e) => setLeadForm({ ...leadForm, name: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <input placeholder="Mobile Number (10 digits) *" value={leadForm.phone} onChange={(e) => setLeadForm({ ...leadForm, phone: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <input placeholder="Email (optional)" value={leadForm.email} onChange={(e) => setLeadForm({ ...leadForm, email: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <input placeholder="Company / Dairy Farm Name" value={leadForm.companyName} onChange={(e) => setLeadForm({ ...leadForm, companyName: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <input placeholder="Alternate Number" value={leadForm.alternatePhone} onChange={(e) => setLeadForm({ ...leadForm, alternatePhone: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <input placeholder="Address" value={leadForm.address} onChange={(e) => setLeadForm({ ...leadForm, address: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <input placeholder="City *" value={leadForm.city} onChange={(e) => setLeadForm({ ...leadForm, city: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <input placeholder="State *" value={leadForm.state} onChange={(e) => setLeadForm({ ...leadForm, state: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <input placeholder="Pincode (6 digits)" value={leadForm.pincode} onChange={(e) => setLeadForm({ ...leadForm, pincode: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <input placeholder="Region (e.g. Punjab) *" value={leadForm.region} onChange={(e) => setLeadForm({ ...leadForm, region: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <input placeholder="Area (e.g. Malwa)" value={leadForm.area} onChange={(e) => setLeadForm({ ...leadForm, area: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <input placeholder="Territory (e.g. Ludhiana)" value={leadForm.territory} onChange={(e) => setLeadForm({ ...leadForm, territory: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <select value={leadForm.source} onChange={(e) => setLeadForm({ ...leadForm, source: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2">
                {LEAD_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select value={leadForm.priority} onChange={(e) => setLeadForm({ ...leadForm, priority: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2">
                {LEAD_PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              <input type="number" placeholder="Est. Business Value (₹)" value={leadForm.estimatedBusinessValue} onChange={(e) => setLeadForm({ ...leadForm, estimatedBusinessValue: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <input placeholder="Product / Service Interest" value={leadForm.productInterest} onChange={(e) => setLeadForm({ ...leadForm, productInterest: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <select value={leadForm.assignedToId} onChange={(e) => setLeadForm({ ...leadForm, assignedToId: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2">
                <option value="">Auto-Assign via Round-Robin</option>
                {salesTeam.map((s) => <option key={s.userId} value={s.userId}>{s.name} ({s.region || 'Sales'})</option>)}
              </select>
              <input type="date" value={leadForm.nextFollowUpDate} onChange={(e) => setLeadForm({ ...leadForm, nextFollowUpDate: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <textarea rows={2} placeholder="Business Requirement & Notes" value={leadForm.notes} onChange={(e) => setLeadForm({ ...leadForm, notes: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2 sm:col-span-3" />
            </div>
            <div className="flex items-center justify-between border-t border-[#EFE9D8] px-5 py-3.5 text-xs">
              <label className="inline-flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={leadForm.useAutoAssign}
                  onChange={(e) => setLeadForm({ ...leadForm, useAutoAssign: e.target.checked })}
                />
                Use Round-Robin Engine when no manual salesman selected
              </label>
              <div className="flex gap-2">
                <button type="button" onClick={() => setShowCreateLead(false)} className="rounded-xl border border-[#E6DEC8] px-4 py-2 font-semibold">Cancel</button>
                <button
                  type="button"
                  disabled={createLeadMutation.isPending}
                  onClick={() => createLeadMutation.mutate()}
                  className="rounded-xl bg-[#1E5B32] px-4 py-2 font-bold text-white disabled:opacity-40"
                >
                  {createLeadMutation.isPending ? 'Saving...' : 'Save Lead'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bulk CSV Import Modal */}
      {showBulkImport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-xl rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-xl dark:border-[#242E38] dark:bg-[#141A20]">
            <div className="mb-3 flex items-center justify-between border-b border-[#EFE9D8] pb-2">
              <h3 className="text-base font-bold">Bulk CSV Lead Import</h3>
              <button type="button" onClick={() => setShowBulkImport(false)}><X className="h-4 w-4" /></button>
            </div>
            <p className="mb-2 text-[11px] text-gray-500">
              Format: Name,Phone,Email,City,State,Region,Territory (duplicates are skipped automatically).
            </p>
            <textarea rows={6} value={bulkCsvText} onChange={(e) => setBulkCsvText(e.target.value)} className="w-full rounded-xl border border-[#E6DEC8] p-3 font-mono text-[11px]" />
            <label className="mt-3 inline-flex items-center gap-2 font-semibold">
              <input type="checkbox" checked={bulkAutoAssign} onChange={(e) => setBulkAutoAssign(e.target.checked)} />
              Auto-Distribute imported leads via Round-Robin
            </label>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setShowBulkImport(false)} className="rounded-xl border border-[#E6DEC8] px-4 py-2 font-semibold">Cancel</button>
              <button type="button" onClick={() => bulkImportMutation.mutate()} className="rounded-xl bg-[#1E5B32] px-4 py-2 font-bold text-white">
                Import Leads
              </button>
            </div>
          </div>
        </div>
      )}

      {detailLead && (
        <LeadDetailModal
          lead={detailLead}
          stages={pipelineStages}
          salesTeam={salesTeam}
          onClose={() => setDetailLead(null)}
        />
      )}
    </div>
  );
}

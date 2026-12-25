'use client';

import React, { useMemo, useState } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { BarChart3, Calendar, Download, FileText, Printer } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LEAD_MEDIUMS } from '@holstein/constants';
import type { CrmPipelineStageDTO, LeadDTO, SalesmanDTO } from '@holstein/shared-types';
import { formatDate } from '@holstein/shared-utils';
import { DataTable } from '@/components/DataTable';
import { downloadCsvExport } from '@/lib/exportCsv';
import { formatLabel } from '@/lib/formatLabel';

type PeriodMode = 'WEEKLY' | 'MONTHLY' | 'HALF_YEARLY' | 'YEARLY' | 'CUSTOM';
type ReportTemplate = 'LEAD_SUMMARY' | 'TELECALLER_PERF' | 'PERIODIC_TREND' | 'STATE_SOURCE';

export function CrmReportsTab({
  leads,
  salesTeam,
  stages,
}: {
  leads: LeadDTO[];
  salesTeam: SalesmanDTO[];
  stages: CrmPipelineStageDTO[];
}) {
  const now = new Date();
  const [template, setTemplate] = useState<ReportTemplate>('LEAD_SUMMARY');
  const [periodMode, setPeriodMode] = useState<PeriodMode>('MONTHLY');
  const [selectedMonth, setSelectedMonth] = useState(() => now.toISOString().slice(0, 7));
  const [selectedYear, setSelectedYear] = useState(() => String(now.getFullYear()));
  const [selectedHalf, setSelectedHalf] = useState<'H1' | 'H2'>(() =>
    now.getMonth() < 6 ? 'H1' : 'H2',
  );
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [telecallerFilter, setTelecallerFilter] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [mediumFilter, setMediumFilter] = useState('');

  const telecallers = useMemo(
    () => salesTeam.filter((m) => m.roleCode === 'TELECALLER' || m.teamCategory === 'TELECALLER'),
    [salesTeam],
  );

  const availableStates = useMemo(() => {
    const s = new Set<string>();
    for (const l of leads) {
      const val = (l.state || l.region || '').trim();
      if (val) s.add(val);
    }
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [leads]);

  const availableYears = useMemo(() => {
    const s = new Set<string>([String(now.getFullYear()), String(now.getFullYear() - 1)]);
    for (const l of leads) {
      const y = new Date(l.createdAt).getFullYear();
      if (!Number.isNaN(y)) s.add(String(y));
    }
    return Array.from(s).sort((a, b) => b.localeCompare(a));
  }, [leads, now]);

  const dateWindow = useMemo(() => {
    if (periodMode === 'WEEKLY') {
      const end = new Date();
      const start = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);
      start.setHours(0, 0, 0, 0);
      return { start, end, label: 'Last 7 Days (Weekly)' };
    }
    if (periodMode === 'MONTHLY') {
      const [yStr, mStr] = selectedMonth.split('-');
      const y = Number(yStr) || now.getFullYear();
      const m = (Number(mStr) || 1) - 1;
      const start = new Date(y, m, 1, 0, 0, 0, 0);
      const end = new Date(y, m + 1, 0, 23, 59, 59, 999);
      return { start, end, label: `Month: ${selectedMonth}` };
    }
    if (periodMode === 'HALF_YEARLY') {
      const y = Number(selectedYear) || now.getFullYear();
      const startMonth = selectedHalf === 'H1' ? 0 : 6;
      const endMonth = selectedHalf === 'H1' ? 6 : 12;
      const start = new Date(y, startMonth, 1, 0, 0, 0, 0);
      const end = new Date(y, endMonth, 0, 23, 59, 59, 999);
      return {
        start,
        end,
        label: `${selectedHalf === 'H1' ? 'H1 (Jan–Jun)' : 'H2 (Jul–Dec)'} ${y}`,
      };
    }
    if (periodMode === 'YEARLY') {
      const y = Number(selectedYear) || now.getFullYear();
      const start = new Date(y, 0, 1, 0, 0, 0, 0);
      const end = new Date(y, 11, 31, 23, 59, 59, 999);
      return { start, end, label: `Full Year ${y}` };
    }
    return {
      start: customStart ? new Date(customStart) : null,
      end: customEnd ? new Date(`${customEnd}T23:59:59`) : null,
      label: 'Custom Range',
    };
  }, [periodMode, selectedMonth, selectedYear, selectedHalf, customStart, customEnd, now]);

  const filteredLeads = useMemo(() => {
    return leads.filter((l) => {
      const created = new Date(l.createdAt);
      if (dateWindow.start && created < dateWindow.start) return false;
      if (dateWindow.end && created > dateWindow.end) return false;
      if (stateFilter && (l.state || l.region || '').trim().toLowerCase() !== stateFilter.toLowerCase()) {
        return false;
      }
      if (
        telecallerFilter &&
        l.telecallerId !== telecallerFilter &&
        l.assignedToId !== telecallerFilter
      ) {
        return false;
      }
      if (stageFilter && l.stage !== stageFilter) return false;
      if (mediumFilter && (l.medium || 'WEBSITE_MANUAL') !== mediumFilter) return false;
      return true;
    });
  }, [leads, dateWindow, stateFilter, telecallerFilter, stageFilter, mediumFilter]);

  const summary = useMemo(() => {
    const total = filteredLeads.length;
    const assigned = filteredLeads.filter((l) => Boolean(l.telecallerId || l.assignedToId)).length;
    const confirmed = filteredLeads.filter((l) =>
      ['CONFIRMED', 'TRANSFERRED_TO_SALES', 'WON'].includes(String(l.stage)),
    ).length;
    const won = filteredLeads.filter((l) => l.stage === 'WON').length;
    const lost = filteredLeads.filter((l) => ['LOST', 'NOT_MATURED'].includes(String(l.stage))).length;
    return { total, assigned, confirmed, won, lost };
  }, [filteredLeads]);

  const trendChartData = useMemo(() => {
    const map = new Map<string, { label: string; leads: number; confirmed: number }>();
    for (const l of filteredLeads) {
      const d = new Date(l.createdAt);
      const key =
        periodMode === 'WEEKLY' || periodMode === 'MONTHLY'
          ? d.toISOString().slice(0, 10)
          : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label =
        periodMode === 'WEEKLY' || periodMode === 'MONTHLY'
          ? d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
          : d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      const cur = map.get(key) || { label, leads: 0, confirmed: 0 };
      cur.leads += 1;
      if (['CONFIRMED', 'TRANSFERRED_TO_SALES', 'WON'].includes(String(l.stage))) {
        cur.confirmed += 1;
      }
      map.set(key, cur);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([, v]) => v);
  }, [filteredLeads, periodMode]);

  const telecallerSummaryRows = useMemo(() => {
    const map = new Map<
      string,
      { name: string; total: number; inFollowUp: number; confirmed: number; lost: number }
    >();
    for (const l of filteredLeads) {
      const name = l.telecallerName || l.assignedToName || 'Unassigned';
      const cur = map.get(name) || { name, total: 0, inFollowUp: 0, confirmed: 0, lost: 0 };
      cur.total += 1;
      if (['CONFIRMED', 'TRANSFERRED_TO_SALES', 'WON'].includes(String(l.stage))) cur.confirmed += 1;
      else if (['LOST', 'NOT_MATURED'].includes(String(l.stage))) cur.lost += 1;
      else cur.inFollowUp += 1;
      map.set(name, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [filteredLeads]);

  const reportCols: ColumnDef<LeadDTO>[] = [
    { accessorKey: 'leadNumber', header: 'Lead ID', cell: ({ row }) => row.original.leadNumber || '—' },
    { accessorKey: 'name', header: 'Name' },
    { accessorKey: 'phone', header: 'Mobile' },
    {
      id: 'ownerName',
      accessorFn: (r) => r.ownerName || r.createdByName || 'CRM Manager',
      header: 'Owner',
    },
    {
      id: 'telecallerName',
      accessorFn: (r) => r.telecallerName || r.assignedToName || 'Unassigned',
      header: 'Telecaller Assignee',
    },
    {
      id: 'fieldSalesName',
      accessorFn: (r) => r.fieldSalesName || '—',
      header: 'Field Salesman',
    },
    {
      id: 'medium',
      accessorFn: (r) => formatLabel(r.medium || 'WEBSITE_MANUAL'),
      header: 'Medium',
    },
    {
      id: 'source',
      accessorFn: (r) => formatLabel(r.source),
      header: 'Source',
    },
    {
      id: 'stage',
      accessorFn: (r) => formatLabel(r.stage),
      header: 'Stage',
    },
    {
      id: 'state',
      accessorFn: (r) => r.state || r.region || '—',
      header: 'State',
    },
    {
      accessorKey: 'city',
      header: 'City',
      cell: ({ row }) => row.original.city || '—',
    },
    {
      id: 'createdAt',
      accessorFn: (r) => formatDate(r.createdAt, true),
      header: 'Generated On',
    },
  ];

  const handleDownloadCsv = () => {
    downloadCsvExport(
      `crm-lead-report-${periodMode.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { header: 'Lead ID', accessor: (l) => l.leadNumber || '' },
        { header: 'Name', accessor: (l) => l.name },
        { header: 'Mobile', accessor: (l) => l.phone },
        { header: 'Owner', accessor: (l) => l.ownerName || l.createdByName || 'CRM Manager' },
        { header: 'Telecaller Assignee', accessor: (l) => l.telecallerName || l.assignedToName || 'Unassigned' },
        { header: 'Field Salesman', accessor: (l) => l.fieldSalesName || 'NA' },
        { header: 'Medium', accessor: (l) => formatLabel(l.medium || 'WEBSITE_MANUAL') },
        { header: 'Source', accessor: (l) => formatLabel(l.source) },
        { header: 'Stage', accessor: (l) => formatLabel(l.stage) },
        { header: 'Product', accessor: (l) => l.productInterest || 'NA' },
        { header: 'State', accessor: (l) => l.state || l.region || 'NA' },
        { header: 'City', accessor: (l) => l.city || 'NA' },
        { header: 'Generated On', accessor: (l) => formatDate(l.createdAt, true) },
      ],
      filteredLeads,
    );
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* Left Report Templates Rail matching Reference Screenshot 3 */}
      <div className="space-y-2 rounded-2xl border border-[#E6DEC8] bg-white p-4 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20] lg:col-span-3">
        <div className="mb-2 border-b border-[#EFE9D8] pb-2 font-bold uppercase tracking-wider text-gray-500 dark:border-[#242E38] dark:text-slate-400">
          Report Templates
        </div>
        {[
          { id: 'LEAD_SUMMARY', title: 'Lead Status & Pipeline Report', desc: 'Complete breakdown of generated leads by stage, medium, source & state.' },
          { id: 'TELECALLER_PERF', title: 'Telecaller Performance Report', desc: 'Leads assigned, follow-ups, confirmations & rejections per telecaller.' },
          { id: 'PERIODIC_TREND', title: 'Weekly / Monthly / Half-Yearly Trend', desc: 'Time-series lead generation & confirmation chart across selected period.' },
          { id: 'STATE_SOURCE', title: 'State & Source Distribution Report', desc: 'Lead density across Indian states and incoming capture mediums.' },
        ].map((tpl) => {
          const active = template === tpl.id;
          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => setTemplate(tpl.id as ReportTemplate)}
              className={`w-full rounded-xl border p-3 text-left transition ${
                active
                  ? 'border-[#C89F4E] bg-[#FDF3DB] dark:border-[#C89F4E] dark:bg-[#2A2213]'
                  : 'border-[#EFE9D8] bg-[#FAF8F3] hover:border-[#C89F4E]/50 dark:border-[#242E38] dark:bg-[#192028]'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold text-gray-900 dark:text-white">
                <FileText className="h-3.5 w-3.5 text-[#A57C36]" /> {tpl.title}
              </div>
              <p className="mt-1 text-[11px] text-gray-600 dark:text-slate-400">{tpl.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Main Report Generator Workspace */}
      <div className="space-y-4 lg:col-span-9">
        {/* Filters Card */}
        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE9D8] pb-3 dark:border-[#242E38]">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
                <BarChart3 className="h-4 w-4 text-[#A57C36]" /> CRM Lead Report Generator
              </h2>
              <p className="text-[11px] text-gray-500 dark:text-slate-400">
                Active Window: <strong>{dateWindow.label}</strong> • Filter by State, Month, Period &amp; Telecaller Assignee
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 font-bold text-gray-700 dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-200"
              >
                <Printer className="h-3.5 w-3.5" /> Print / PDF
              </button>
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5B32] px-4 py-2 font-bold text-white hover:bg-[#174826]"
              >
                <Download className="h-3.5 w-3.5" /> Export Report ({filteredLeads.length})
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-semibold">Report Period</label>
              <select
                value={periodMode}
                onChange={(e) => setPeriodMode(e.target.value as PeriodMode)}
                className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 font-semibold"
              >
                <option value="WEEKLY">Weekly (Last 7 Days)</option>
                <option value="MONTHLY">Monthly</option>
                <option value="HALF_YEARLY">Half-Yearly (H1 / H2)</option>
                <option value="YEARLY">Yearly</option>
                <option value="CUSTOM">Custom Date Range</option>
              </select>
            </div>

            {periodMode === 'MONTHLY' && (
              <div>
                <label className="mb-1 block text-[11px] font-semibold">Select Month</label>
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2"
                />
              </div>
            )}

            {periodMode === 'HALF_YEARLY' && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold">Half Year</label>
                  <select
                    value={selectedHalf}
                    onChange={(e) => setSelectedHalf(e.target.value as 'H1' | 'H2')}
                    className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-2 font-semibold"
                  >
                    <option value="H1">H1 (Jan–Jun)</option>
                    <option value="H2">H2 (Jul–Dec)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold">Year</label>
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-2 font-semibold"
                  >
                    {availableYears.map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {periodMode === 'YEARLY' && (
              <div>
                <label className="mb-1 block text-[11px] font-semibold">Select Year</label>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 font-semibold"
                >
                  {availableYears.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
            )}

            {periodMode === 'CUSTOM' && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold">From</label>
                  <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2 py-2" />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold">To</label>
                  <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2 py-2" />
                </div>
              </div>
            )}

            {periodMode === 'WEEKLY' && (
              <div className="flex items-end">
                <div className="flex w-full items-center gap-2 rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 text-gray-600 dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-300">
                  <Calendar className="h-3.5 w-3.5 text-[#A57C36]" /> Rolling 7-Day Window
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-[11px] font-semibold">Filter by State</label>
              <select
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value)}
                className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 font-semibold"
              >
                <option value="">All States</option>
                {availableStates.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold">Filter by Telecaller</label>
              <select
                value={telecallerFilter}
                onChange={(e) => setTelecallerFilter(e.target.value)}
                className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 font-semibold"
              >
                <option value="">All Telecallers</option>
                {(telecallers.length > 0 ? telecallers : salesTeam).map((t) => (
                  <option key={t.userId} value={t.userId}>{t.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold">Filter by Lead Medium</label>
              <select
                value={mediumFilter}
                onChange={(e) => setMediumFilter(e.target.value)}
                className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 font-semibold"
              >
                <option value="">All 3 Mediums</option>
                {LEAD_MEDIUMS.map((m) => (
                  <option key={m} value={m}>{formatLabel(m)}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold">Filter by Stage</label>
              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value)}
                className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 font-semibold"
              >
                <option value="">All Stages</option>
                {stages.map((st) => (
                  <option key={st.key} value={st.key}>{st.label}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid gap-3 sm:grid-cols-5">
          {[
            { label: 'Leads Generated', value: summary.total, tone: 'text-gray-900 dark:text-white' },
            { label: 'Assigned to Telecaller', value: summary.assigned, tone: 'text-[#1D4ED8]' },
            { label: 'Confirmed for Sales', value: summary.confirmed, tone: 'text-[#1E5B32]' },
            { label: 'Won / Converted', value: summary.won, tone: 'text-emerald-600' },
            { label: 'Lost / Not Matured', value: summary.lost, tone: 'text-red-600' },
          ].map((k) => (
            <div key={k.label} className="rounded-2xl border border-[#E6DEC8] bg-white p-3.5 shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
              <div className="text-[11px] font-semibold text-gray-500">{k.label}</div>
              <div className={`mt-1 text-xl font-extrabold ${k.tone}`}>{k.value}</div>
            </div>
          ))}
        </div>

        {/* Visual Preview based on Template */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
            <h3 className="mb-2 text-xs font-bold text-gray-900 dark:text-white">
              Lead Volume Trend ({dateWindow.label})
            </h3>
            <div className="h-52">
              {trendChartData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-gray-400">
                  No leads match the selected period &amp; filters.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EFE9D8" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Line type="linear" dataKey="leads" name="Total Leads" stroke="#1D4ED8" strokeWidth={2.5} dot={{ r: 4 }} />
                    <Line type="linear" dataKey="confirmed" name="Confirmed" stroke="#10B981" strokeWidth={2.5} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
            <h3 className="mb-2 text-xs font-bold text-gray-900 dark:text-white">
              Telecaller Workload &amp; Confirmations
            </h3>
            <div className="h-52">
              {telecallerSummaryRows.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-gray-400">
                  No records available.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={telecallerSummaryRows}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EFE9D8" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar dataKey="total" name="Assigned" fill="#C89F4E" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="confirmed" name="Confirmed" fill="#1E5B32" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>

        {/* Report Table */}
        {template === 'TELECALLER_PERF' ? (
          <div className="overflow-x-auto rounded-2xl border border-[#E6DEC8] bg-white shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E6DEC8] bg-[#FDF3DB]/70 text-sm font-bold text-gray-900 dark:border-[#242E38] dark:bg-[#1A222A] dark:text-white">
                <tr>
                  <th className="px-4 py-3">Telecaller</th>
                  <th className="px-4 py-3">Total Assigned</th>
                  <th className="px-4 py-3">In Follow-Up</th>
                  <th className="px-4 py-3">Confirmed (For Sales)</th>
                  <th className="px-4 py-3">Lost / Not Matured</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9D8] dark:divide-[#242E38]">
                {telecallerSummaryRows.map((row) => (
                  <tr key={row.name}>
                    <td className="px-4 py-3 font-bold">{row.name}</td>
                    <td className="px-4 py-3">{row.total}</td>
                    <td className="px-4 py-3">{row.inFollowUp}</td>
                    <td className="px-4 py-3 font-bold text-[#1E5B32]">{row.confirmed}</td>
                    <td className="px-4 py-3 text-red-600">{row.lost}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <DataTable
            columns={reportCols}
            data={filteredLeads}
            enableColumnFilters
            initialPageSize={20}
            searchPlaceholder="Search filtered report rows..."
          />
        )}
      </div>
    </div>
  );
}

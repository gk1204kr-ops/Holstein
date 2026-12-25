'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import {
  AlertTriangle,
  ArchiveRestore,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  History,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { MODULES, ROLES } from '@holstein/constants';
import type { AuditLogDTO } from '@holstein/shared-types';
import { formatDate, hasPermission } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';
import { DataTable } from '@/components/DataTable';
import { downloadCsvExport } from '@/lib/exportCsv';
import { useAdminAuthStore } from '@/store/adminAuthStore';
import { formatLabel } from '@/lib/formatLabel';

type AuditTabId = 'DELETIONS' | 'ALL' | 'REVERTED';

const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

const RECOVERABLE_SOFT_DELETE_ACTIONS = new Set<string>([
  'SOFT_DELETE_PRODUCT',
  'DELETE_PRODUCT',
  'DELETE_CATEGORY',
  'DELETE_PROMOTION',
  'DELETE_CUSTOMER',
  'DELETE_USER',
  'DELETE_LEAD',
  'ARCHIVE_LEAD',
  'ADJUST_STOCK',
]);

function isLogReversible(log: AuditLogDTO): boolean {
  if (log.action === 'REVERT_TRANSACTION') return false;
  if (Boolean(log.reversible)) return true;
  return Boolean(log.entityId) && RECOVERABLE_SOFT_DELETE_ACTIONS.has(log.action);
}

function getDaysRemaining(createdAt: string): number {
  const createdMs = new Date(createdAt).getTime();
  const expiresMs = createdMs + RETENTION_MS;
  const diffMs = expiresMs - Date.now();
  return Math.max(0, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
}

function isWithin30Days(createdAt: string): boolean {
  return Date.now() - new Date(createdAt).getTime() <= RETENTION_MS;
}

function actionBadgeClass(action: string): string {
  if (action === 'REVERT_TRANSACTION') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30';
  }
  if (isDeletionAction(action)) {
    return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/30';
  }
  if (action.startsWith('CREATE_')) {
    return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:border-blue-500/30';
  }
  return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30';
}

function isDeletionAction(action: string): boolean {
  return /(DELETE|ARCHIVE)/i.test(action);
}

export default function AuditLogsPage() {
  const queryClient = useQueryClient();
  const user = useAdminAuthStore((s) => s.user);
  const canRevert = user
    ? hasPermission(user, MODULES.AUDIT_LOGS, 'UPDATE') ||
      user.roleCode === ROLES.SUPER_ADMIN ||
      user.roleCode === ROLES.ADMIN
    : false;

  const [tab, setTab] = useState<AuditTabId>('DELETIONS');
  const [daysWindow, setDaysWindow] = useState<'7' | '30' | 'all'>('30');
  const [moduleFilter, setModuleFilter] = useState('');
  const [revertStatusFilter, setRevertStatusFilter] = useState<'ALL' | 'PENDING' | 'REVERTED'>('ALL');
  const [inspectLog, setInspectLog] = useState<AuditLogDTO | null>(null);
  const [revertTarget, setRevertTarget] = useState<AuditLogDTO | null>(null);
  const [revertReason, setRevertReason] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const queryParams = useMemo(() => {
    const params: Record<string, unknown> = {
      limit: 200,
      days: daysWindow,
    };
    if (moduleFilter) params.module = moduleFilter;
    if (tab === 'DELETIONS') {
      params.onlyDeletions = 'true';
    } else if (tab === 'REVERTED') {
      params.reverted = 'true';
    }
    if (tab !== 'REVERTED') {
      if (revertStatusFilter === 'PENDING') params.reverted = 'false';
      if (revertStatusFilter === 'REVERTED') params.reverted = 'true';
    }
    return params;
  }, [tab, daysWindow, moduleFilter, revertStatusFilter]);

  const { data: summary } = useQuery({
    queryKey: ['admin-audit-logs-summary'],
    queryFn: async () => (await adminApiClient.erp.getAuditLogSummary()).data,
  });

  const {
    data: logsRes,
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['admin-audit-logs', queryParams],
    queryFn: async () => adminApiClient.erp.getAuditLogs(queryParams),
  });

  const logs = logsRes?.data || [];

  const revertMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      adminApiClient.erp.revertAuditLog(id, reason),
    onSuccess: () => {
      const restoredName = revertTarget?.entityLabel || revertTarget?.entityType || 'Record';
      setRevertTarget(null);
      setRevertReason('');
      setFeedback({
        type: 'success',
        text: `Successfully reverted "${restoredName}". The record is now visible again in its respective section.`,
      });
      // Refresh audit logs and all potentially restored entity caches across the admin panel
      const keysToInvalidate = [
        'admin-audit-logs',
        'admin-audit-logs-summary',
        'admin-products',
        'admin-categories',
        'admin-customers',
        'admin-users',
        'admin-leads',
        'admin-promotions',
        'admin-orders',
        'admin-cms-banners',
        'admin-cms-testimonials',
        'admin-hrm-holidays',
        'admin-hrm-employees',
        'crm-sales-team',
        'crm-dashboard',
      ];
      for (const key of keysToInvalidate) {
        queryClient.invalidateQueries({ queryKey: [key] });
      }
    },
    onError: (err: Error) => {
      setFeedback({
        type: 'error',
        text: err.message || 'Unable to revert this transaction.',
      });
    },
  });

  const columns: ColumnDef<AuditLogDTO>[] = [
    {
      accessorKey: 'createdAt',
      header: 'Timestamp & Window',
      cell: ({ row }) => {
        const within = isWithin30Days(row.original.createdAt);
        const daysLeft = getDaysRemaining(row.original.createdAt);
        const reversible = isLogReversible(row.original);
        return (
          <div className="space-y-0.5">
            <div className="font-semibold text-gray-900 dark:text-slate-100">
              {formatDate(row.original.createdAt, true)}
            </div>
            {reversible && !row.original.reverted && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  within
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                    : 'bg-gray-100 text-gray-500 dark:bg-[#192028] dark:text-slate-400'
                }`}
              >
                <Clock className="h-2.5 w-2.5" />
                {within ? `${daysLeft}d left to revert` : 'Expired (>30d)'}
              </span>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: 'actorName',
      header: 'Actor',
      cell: ({ row }) => (
        <div>
          <div className="font-semibold text-gray-900 dark:text-slate-100">
            {row.original.actorName || 'System'}
          </div>
          <div className="text-[10px] text-gray-500 dark:text-slate-400">
            {formatLabel(row.original.actorRole || 'SYSTEM')}
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'action',
      header: 'Transaction / Module',
      cell: ({ row }) => (
        <div className="space-y-1">
          <span
            className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${actionBadgeClass(
              row.original.action,
            )}`}
          >
            {formatLabel(row.original.action)}
          </span>
          <div className="text-[10px] font-medium text-gray-500 dark:text-slate-400">
            {formatLabel(row.original.module)}
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'entityLabel',
      header: 'Affected Record',
      cell: ({ row }) => (
        <div className="max-w-xs">
          <div className="flex items-center gap-1.5 font-semibold text-gray-900 dark:text-slate-100">
            <span className="rounded bg-[#FDF3DB] px-1.5 py-0.5 text-[10px] font-bold text-[#8F6828] dark:bg-[#2A2213] dark:text-[#E5C17B]">
              {`AU${String(row.index + 1).padStart(3, '0')}`}
            </span>
            <span>{row.original.entityLabel || row.original.entityType}</span>
          </div>
          <div className="text-[11px] text-gray-600 dark:text-slate-300">
            {row.original.summary || `${row.original.entityType} transaction`}
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'reverted',
      header: 'Recovery Status',
      cell: ({ row }) => {
        if (row.original.reverted) {
          return (
            <div className="space-y-0.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                <CheckCircle2 className="h-3 w-3" /> Reverted
              </span>
              {row.original.revertedByName && (
                <div className="text-[10px] text-gray-500 dark:text-slate-400">
                  By {row.original.revertedByName}
                  {row.original.revertedAt ? ` • ${formatDate(row.original.revertedAt)}` : ''}
                </div>
              )}
            </div>
          );
        }
        if (row.original.action === 'REVERT_TRANSACTION') {
          return (
            <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-[#192028] dark:text-slate-300">
              Audit Entry
            </span>
          );
        }
        if (isLogReversible(row.original) && isWithin30Days(row.original.createdAt)) {
          return (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
              {isDeletionAction(row.original.action) ? 'Deleted • Recoverable' : 'Reversible'}
            </span>
          );
        }
        return (
          <span className="inline-flex rounded-full bg-gray-100 px-2.5 py-0.5 text-[10px] font-semibold text-gray-500 dark:bg-[#192028] dark:text-slate-400">
            Logged Only
          </span>
        );
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => {
        const log = row.original;
        const canRestore =
          canRevert &&
          isLogReversible(log) &&
          !log.reverted &&
          isWithin30Days(log.createdAt);

        return (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setInspectLog(log)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-1 text-[11px] font-semibold text-gray-700 hover:bg-[#EFE9D8] dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-200 dark:hover:bg-[#222B36]"
            >
              <Eye className="h-3 w-3" /> Details
            </button>
            {canRestore && (
              <button
                type="button"
                onClick={() => {
                  setRevertTarget(log);
                  setRevertReason('');
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[#1E5B32] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#174827]"
              >
                <RotateCcw className="h-3 w-3" />
                {isDeletionAction(log.action) ? 'Restore' : 'Revert'}
              </button>
            )}
          </div>
        );
      },
    },
  ];

  const moduleOptions = [
    MODULES.PRODUCTS,
    MODULES.CATEGORIES,
    MODULES.CUSTOMERS,
    MODULES.USERS,
    MODULES.LEADS,
    MODULES.PROMOTIONS,
    MODULES.ORDERS,
    MODULES.INVENTORY,
    MODULES.BANNERS,
    MODULES.TESTIMONIALS,
    MODULES.HOLIDAYS,
    MODULES.AUDIT_LOGS,
  ];

  return (
    <div className="flex flex-1 flex-col space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF3DB] px-3 py-1 text-[11px] font-bold text-[#8F6828] dark:bg-[#2A2213] dark:text-[#E5C17B]">
            <History className="h-3.5 w-3.5" /> 30-Day Transaction & Deletion Recovery
          </div>
          <h1 className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">
            Deleted Items &amp; Activity Recovery
          </h1>
          <p className="mt-1 text-xs text-gray-600 dark:text-slate-400">
            Track deletions and critical updates across the platform. Deleted products, customers,
            leads, categories, banners, promotions, and users from the last 30 days can be reverted
            and restored back into their live sections.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2 text-xs font-bold text-gray-700 hover:bg-[#FAF8F3] dark:border-[#242E38] dark:bg-[#141A20] dark:text-slate-200 dark:hover:bg-[#192028]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() =>
              downloadCsvExport(
                'holstein-audit-logs-30d.csv',
                [
                  { header: 'Timestamp', accessor: (l) => formatDate(l.createdAt, true) },
                  { header: 'Actor', accessor: (l) => l.actorName || 'System' },
                  { header: 'Role', accessor: (l) => l.actorRole || '' },
                  { header: 'Action', accessor: (l) => l.action },
                  { header: 'Module', accessor: (l) => l.module },
                  { header: 'Entity Type', accessor: (l) => l.entityType },
                  { header: 'Entity Label', accessor: (l) => l.entityLabel || '' },
                  { header: 'Entity ID', accessor: (l) => l.entityId || '' },
                  { header: 'Reverted', accessor: (l) => (l.reverted ? 'YES' : 'NO') },
                  { header: 'Reverted By', accessor: (l) => l.revertedByName || '' },
                ],
                logs,
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#C89F4E] to-[#A67C36] px-4 py-2 text-xs font-bold text-white shadow-xs"
          >
            <Download className="h-3.5 w-3.5" /> Export Audit CSV
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
          <div className="flex items-center justify-between text-xs text-gray-500 dark:text-slate-400">
            <span>Transactions (Last 30d)</span>
            <History className="h-4 w-4 text-[#A57C36]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">
            {summary?.totalLast30Days ?? 0}
          </div>
          <div className="mt-1 text-[11px] text-gray-500 dark:text-slate-400">
            Logged events in active 30-day audit window
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
          <div className="flex items-center justify-between text-xs text-gray-500 dark:text-slate-400">
            <span>Deletions (Last 30d)</span>
            <Trash2 className="h-4 w-4 text-rose-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-600 dark:text-rose-400">
            {summary?.deletionsLast30Days ?? 0}
          </div>
          <div className="mt-1 text-[11px] text-gray-500 dark:text-slate-400">
            Delete & archive actions captured
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
          <div className="flex items-center justify-between text-xs text-gray-500 dark:text-slate-400">
            <span>Recoverable Now</span>
            <ArchiveRestore className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-700 dark:text-amber-300">
            {summary?.recoverableDeletions ?? 0}
          </div>
          <div className="mt-1 text-[11px] text-gray-500 dark:text-slate-400">
            Deleted items ready to restore immediately
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
          <div className="flex items-center justify-between text-xs text-gray-500 dark:text-slate-400">
            <span>Reverted & Restored</span>
            <RotateCcw className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {summary?.revertedCount ?? 0}
          </div>
          <div className="mt-1 text-[11px] text-gray-500 dark:text-slate-400">
            Transactions rolled back in last 30 days
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'DELETIONS', label: 'Deleted Items (Last 30 Days)', icon: Trash2 },
          { id: 'ALL', label: 'All Transactions', icon: History },
          { id: 'REVERTED', label: 'Reverted History', icon: RotateCcw },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as AuditTabId)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                active
                  ? 'bg-[#1E5B32] text-white shadow-xs'
                  : 'border border-[#E6DEC8] bg-white text-gray-700 hover:bg-[#FAF8F3] dark:border-[#242E38] dark:bg-[#141A20] dark:text-slate-300 dark:hover:bg-[#192028]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-12 text-center text-xs text-gray-500 dark:border-[#242E38] dark:bg-[#141A20] dark:text-slate-400">
          Loading audit logs...
        </div>
      ) : (
        <DataTable
          columns={columns as ColumnDef<AuditLogDTO, unknown>[]}
          data={logs}
          initialPageSize={15}
          searchPlaceholder="Search actor, product/customer name, entity ID, action..."
          toolbar={
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={daysWindow}
                onChange={(e) => setDaysWindow(e.target.value as '7' | '30' | 'all')}
                className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-2 text-xs font-semibold text-gray-700 dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-200"
              >
                <option value="7">Last 7 Days</option>
                <option value="30">Last 30 Days</option>
                <option value="all">Full History</option>
              </select>

              <select
                value={moduleFilter}
                onChange={(e) => setModuleFilter(e.target.value)}
                className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-2 text-xs font-semibold text-gray-700 dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-200"
              >
                <option value="">All Modules</option>
                {moduleOptions.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              {tab !== 'REVERTED' && (
                <select
                  value={revertStatusFilter}
                  onChange={(e) =>
                    setRevertStatusFilter(e.target.value as 'ALL' | 'PENDING' | 'REVERTED')
                  }
                  className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-2 text-xs font-semibold text-gray-700 dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-200"
                >
                  <option value="ALL">All Recovery States</option>
                  <option value="PENDING">Not Yet Reverted</option>
                  <option value="REVERTED">Already Reverted</option>
                </select>
              )}
            </div>
          }
        />
      )}

      {/* Inspect Transaction Snapshot Modal */}
      {inspectLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-2xl dark:border-[#242E38] dark:bg-[#141A20]">
            <div className="mb-4 flex items-center justify-between border-b border-[#EFE9D8] pb-3 dark:border-[#242E38]">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#A57C36]">
                  Audit Record Inspection
                </div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">
                  {inspectLog.action} • {inspectLog.entityLabel || inspectLog.entityType}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectLog(null)}
                className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 dark:text-slate-400 dark:hover:bg-[#192028]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-[#FAF8F3] p-3 dark:bg-[#192028]">
                <div className="text-[10px] font-bold uppercase text-gray-400">Actor</div>
                <div className="mt-0.5 font-semibold text-gray-900 dark:text-white">
                  {inspectLog.actorName || 'System'} ({inspectLog.actorRole || 'SYSTEM'})
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF8F3] p-3 dark:bg-[#192028]">
                <div className="text-[10px] font-bold uppercase text-gray-400">Timestamp</div>
                <div className="mt-0.5 font-semibold text-gray-900 dark:text-white">
                  {formatDate(inspectLog.createdAt, true)}
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF8F3] p-3 dark:bg-[#192028]">
                <div className="text-[10px] font-bold uppercase text-gray-400">Entity & ID</div>
                <div className="mt-0.5 font-semibold text-gray-900 dark:text-white">
                  {inspectLog.entityType} ({inspectLog.entityId || 'N/A'})
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF8F3] p-3 dark:bg-[#192028]">
                <div className="text-[10px] font-bold uppercase text-gray-400">Revert Status</div>
                <div className="mt-0.5 font-semibold text-gray-900 dark:text-white">
                  {inspectLog.reverted
                    ? `Reverted by ${inspectLog.revertedByName || 'Admin'} on ${formatDate(
                        inspectLog.revertedAt || inspectLog.updatedAt,
                        true,
                      )}`
                    : isLogReversible(inspectLog)
                      ? isWithin30Days(inspectLog.createdAt)
                        ? `Reversible (${getDaysRemaining(inspectLog.createdAt)} day(s) remaining)`
                        : '30-day revert window expired'
                      : 'Non-reversible log entry'}
                </div>
              </div>
            </div>

            {inspectLog.revertReason && (
              <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
                <strong>Revert Reason:</strong> {inspectLog.revertReason}
              </div>
            )}

            {inspectLog.previousState && (
              <div className="mt-4">
                <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">
                  Captured Snapshot Before Transaction
                </div>
                <pre className="max-h-56 overflow-auto rounded-xl border border-[#E6DEC8] bg-[#0F172A] p-3 font-mono text-[11px] text-slate-100 dark:border-[#242E38]">
                  {JSON.stringify(inspectLog.previousState, null, 2)}
                </pre>
              </div>
            )}

            {inspectLog.nextState && (
              <div className="mt-4">
                <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">
                  New State / Payload
                </div>
                <pre className="max-h-40 overflow-auto rounded-xl border border-[#E6DEC8] bg-[#0F172A] p-3 font-mono text-[11px] text-slate-100 dark:border-[#242E38]">
                  {JSON.stringify(inspectLog.nextState, null, 2)}
                </pre>
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInspectLog(null)}
                className="rounded-xl border border-[#E6DEC8] px-4 py-2 font-semibold text-gray-700 dark:border-[#242E38] dark:text-slate-200"
              >
                Close
              </button>
              {canRevert &&
                isLogReversible(inspectLog) &&
                !inspectLog.reverted &&
                isWithin30Days(inspectLog.createdAt) && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = inspectLog;
                      setInspectLog(null);
                      setRevertTarget(target);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5B32] px-4 py-2 font-bold text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {isDeletionAction(inspectLog.action) ? 'Restore Record' : 'Revert Transaction'}
                  </button>
                )}
            </div>
          </div>
        </div>
      )}

      {/* Confirm Revert Modal */}
      {revertTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-2xl dark:border-[#242E38] dark:bg-[#141A20]">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-bold text-gray-900 dark:text-white">
                  {isDeletionAction(revertTarget.action)
                    ? 'Confirm Deletion Restore'
                    : 'Confirm Transaction Revert'}
                </h3>
                <p className="mt-1 text-gray-600 dark:text-slate-300">
                  You are about to revert <strong>{revertTarget.action}</strong> on{' '}
                  <strong>{revertTarget.entityLabel || revertTarget.entityType}</strong>.
                  {isDeletionAction(revertTarget.action)
                    ? ' Once restored, this record will immediately become visible again in its section.'
                    : ' Its previous state will be restored.'}
                </p>
              </div>
            </div>

            <div className="mt-4">
              <label className="mb-1 block text-[11px] font-semibold text-gray-600 dark:text-slate-300">
                Reason / Audit Note (optional)
              </label>
              <input
                value={revertReason}
                onChange={(e) => setRevertReason(e.target.value)}
                placeholder="e.g. Accidental deletion by admin — restoring record"
                className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 text-xs text-gray-900 outline-none focus:border-[#A57C36] dark:border-[#2D3844] dark:bg-[#192028] dark:text-white"
              />
            </div>

            <div className="mt-4 flex items-center gap-2 rounded-xl bg-amber-50/70 px-3 py-2 text-[11px] text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>
                This recovery action is permanently logged under Audit Logs and cannot be undone
                automatically twice.
              </span>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRevertTarget(null)}
                className="rounded-xl border border-[#E6DEC8] px-4 py-2 font-semibold text-gray-700 dark:border-[#242E38] dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={revertMutation.isPending}
                onClick={() =>
                  revertMutation.mutate({
                    id: revertTarget._id,
                    reason: revertReason.trim() || undefined,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5B32] px-4 py-2 font-bold text-white disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {revertMutation.isPending
                  ? 'Restoring...'
                  : isDeletionAction(revertTarget.action)
                    ? 'Restore Now'
                    : 'Revert Now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckSquare,
  Clock,
  Pause,
  Play,
  RefreshCw,
  Shuffle,
  Square,
  Users,
} from 'lucide-react';
import type { LeadDTO, RoundRobinRuleDTO, SalesmanDTO } from '@holstein/shared-types';
import { formatDate } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';

export function LeadAssignmentEngineTab({
  leads,
  salesTeam,
}: {
  leads: LeadDTO[];
  salesTeam: SalesmanDTO[];
}) {
  const queryClient = useQueryClient();
  const [subTab, setSubTab] = useState<'PROSPECTS' | 'EMPLOYEES' | 'HISTORY'>('PROSPECTS');
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [onlyUnassigned, setOnlyUnassigned] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [manualAssignee, setManualAssignee] = useState('');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: rules = [] } = useQuery({
    queryKey: ['crm-rr-rules'],
    queryFn: async () => (await adminApiClient.crm.getAssignmentRules()).data,
  });

  const { data: logs = [] } = useQuery({
    queryKey: ['crm-rr-logs'],
    queryFn: async () => (await adminApiClient.crm.getAssignmentLogs({ limit: 50 })).data,
  });

  const activeRule: RoundRobinRuleDTO | undefined = rules[0];

  const updateRuleMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      adminApiClient.crm.updateAssignmentRule(activeRule!._id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm-rr-rules'] });
      setFeedback('Round-robin rule updated.');
    },
  });

  const distributeMutation = useMutation({
    mutationFn: (mode: 'ROUND_ROBIN' | 'MANUAL') =>
      adminApiClient.crm.bulkAssignLeads({
        leadIds: selectedLeadIds,
        mode,
        assignedToId: mode === 'MANUAL' ? manualAssignee : undefined,
        ruleId: activeRule?._id,
      }),
    onSuccess: (res) => {
      setSelectedLeadIds([]);
      queryClient.invalidateQueries({ queryKey: ['admin-leads'] });
      queryClient.invalidateQueries({ queryKey: ['crm-rr-logs'] });
      queryClient.invalidateQueries({ queryKey: ['crm-rr-rules'] });
      queryClient.invalidateQueries({ queryKey: ['crm-sales-team'] });
      queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
      setFeedback(res.message || 'Leads distributed cleanly.');
    },
  });

  const filteredLeads = leads.filter((l) => {
    if (onlyUnassigned && l.assignedToId && l.stage !== 'UNASSIGNED') return false;
    if (searchText.trim()) {
      const q = searchText.toLowerCase();
      return (
        l.name.toLowerCase().includes(q) ||
        l.phone.toLowerCase().includes(q) ||
        (l.email || '').toLowerCase().includes(q) ||
        (l.region || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const toggleAllVisible = () => {
    if (selectedLeadIds.length === filteredLeads.length) {
      setSelectedLeadIds([]);
    } else {
      setSelectedLeadIds(filteredLeads.map((l) => l._id));
    }
  };

  const toggleEligibleMember = (userId: string) => {
    if (!activeRule) return;
    const current = activeRule.eligibleUserIds || [];
    const exists = current.includes(userId);
    const next = exists ? current.filter((id) => id !== userId) : [...current, userId];
    updateRuleMutation.mutate({ eligibleUserIds: next });
  };

  return (
    <div className="space-y-5">
      {/* Top Rule Summary & Controls */}
      {activeRule && (
        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE9D8] pb-3.5 dark:border-[#242E38]">
            <div>
              <h2 className="text-base font-bold text-gray-900 dark:text-white">
                {activeRule.name}
              </h2>
              <p className="text-[11px] text-gray-500">
                Cursor Position: <strong>#{activeRule.currentCursorIndex}</strong> • Total Auto-Assigned:{' '}
                <strong>{activeRule.totalAssignedCount}</strong> • Unassigned Queue:{' '}
                <strong className="text-amber-700">
                  {leads.filter((l) => !l.assignedToId || l.stage === 'UNASSIGNED').length}
                </strong>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => updateRuleMutation.mutate({ isPaused: !activeRule.isPaused })}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold text-white ${
                  activeRule.isPaused ? 'bg-[#1E5B32]' : 'bg-amber-600'
                }`}
              >
                {activeRule.isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                {activeRule.isPaused ? 'Resume Round-Robin' : 'Pause Round-Robin'}
              </button>
              <button
                type="button"
                onClick={() => updateRuleMutation.mutate({ currentCursorIndex: 0 })}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] px-3 py-2 font-semibold"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Reset Cursor
              </button>
            </div>
          </div>

          <div className="mt-3.5 flex flex-wrap gap-4">
            {[
              { key: 'autoAssignOnLeadCreate', label: 'Auto-Assign New Leads' },
              { key: 'onlyPresentEmployees', label: 'Only Present Employees Today' },
              { key: 'respectRegion', label: 'Match Lead Region' },
              { key: 'respectArea', label: 'Match Lead Area' },
              { key: 'respectTerritory', label: 'Match Lead Territory' },
              { key: 'preventDuplicateByPhone', label: 'Duplicate Check (Phone)' },
              { key: 'preventDuplicateByEmail', label: 'Duplicate Check (Email)' },
            ].map((opt) => (
              <label key={opt.key} className="inline-flex cursor-pointer items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={Boolean((activeRule as unknown as Record<string, unknown>)[opt.key])}
                  onChange={(e) => updateRuleMutation.mutate({ [opt.key]: e.target.checked })}
                />
                {opt.label}
              </label>
            ))}
          </div>
        </div>
      )}

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          {feedback}
        </div>
      )}

      {/* Reference-style Sub Tabs: Prospects | Employees | Distribution History */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'PROSPECTS', label: `Prospects (${filteredLeads.length})`, icon: CheckSquare },
          { id: 'EMPLOYEES', label: `Eligible Salesmen (${salesTeam.length})`, icon: Users },
          { id: 'HISTORY', label: `Distribution History (${logs.length})`, icon: Clock },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as typeof subTab)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                subTab === t.id
                  ? 'bg-[#A57C36] text-white shadow-sm'
                  : 'border border-[#E6DEC8] bg-white text-gray-700 hover:bg-[#FAF8F3] dark:border-[#242E38] dark:bg-[#141A20] dark:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* PROSPECTS MULTI-SELECT & DISTRIBUTE */}
      {subTab === 'PROSPECTS' && (
        <div className="space-y-4 rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs dark:border-[#242E38] dark:bg-[#141A20]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold">Select Prospects ({filteredLeads.length} available • {selectedLeadIds.length} selected)</h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-1.5 font-semibold">
                <input
                  type="checkbox"
                  checked={onlyUnassigned}
                  onChange={(e) => setOnlyUnassigned(e.target.checked)}
                />
                Unassigned Only
              </label>
              <button
                type="button"
                onClick={toggleAllVisible}
                className="rounded-xl bg-[#1E5B32] px-3.5 py-2 font-bold text-white"
              >
                {selectedLeadIds.length === filteredLeads.length && filteredLeads.length > 0 ? 'Clear All' : 'Select All'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search prospects by name, email, phone or region..."
              className="min-w-[240px] flex-1 rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2"
            />
            <button
              type="button"
              disabled={selectedLeadIds.length === 0 || distributeMutation.isPending}
              onClick={() => distributeMutation.mutate('ROUND_ROBIN')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#A57C36] px-4 py-2 font-bold text-white disabled:opacity-40"
            >
              <Shuffle className="h-3.5 w-3.5" /> Distribute Round-Robin ({selectedLeadIds.length})
            </button>
            <select
              value={manualAssignee}
              onChange={(e) => setManualAssignee(e.target.value)}
              className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2"
            >
              <option value="">Manual Salesman...</option>
              {salesTeam.filter((s) => s.isActive).map((s) => (
                <option key={s.userId} value={s.userId}>
                  {s.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={selectedLeadIds.length === 0 || !manualAssignee || distributeMutation.isPending}
              onClick={() => distributeMutation.mutate('MANUAL')}
              className="rounded-xl border border-[#A57C36] px-3.5 py-2 font-bold text-[#A57C36] disabled:opacity-40"
            >
              Manual Assign
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {filteredLeads.length === 0 ? (
              <p className="py-8 text-center text-gray-400 md:col-span-2">
                No matching prospects in queue.
              </p>
            ) : (
              filteredLeads.map((l) => {
                const checked = selectedLeadIds.includes(l._id);
                return (
                  <button
                    key={l._id}
                    type="button"
                    onClick={() =>
                      setSelectedLeadIds((prev) =>
                        checked ? prev.filter((id) => id !== l._id) : [...prev, l._id],
                      )
                    }
                    className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition ${
                      checked
                        ? 'border-[#A57C36] bg-[#FDF3DB]/50'
                        : 'border-[#E6DEC8] bg-[#FAF8F3]/40 hover:bg-[#FAF8F3]'
                    }`}
                  >
                    <div className="mt-0.5 text-[#A57C36]">
                      {checked ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-bold text-gray-900 dark:text-white">{l.name}</span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-gray-600">
                          {l.leadNumber || 'Lead'}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-gray-600">
                        Email: {l.email || '—'} • Phone: {l.phone}
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                          {l.stage}
                        </span>
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          {l.priority || 'MEDIUM'}
                        </span>
                        <span className="rounded-full bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-700">
                          Assigned: {l.assignedToName || 'Unassigned'}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* SALESMEN ELIGIBILITY & WORKLOAD */}
      {subTab === 'EMPLOYEES' && (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {salesTeam.map((s) => {
            const explicitPool = activeRule?.eligibleUserIds || [];
            const inPool = explicitPool.length === 0 || explicitPool.includes(s.userId);
            return (
              <div key={s.userId} className="rounded-2xl border border-[#E6DEC8] bg-white p-4 text-xs dark:border-[#242E38] dark:bg-[#141A20]">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-gray-900 dark:text-white">{s.name}</div>
                    <div className="text-[11px] text-gray-500">{s.email}</div>
                    <div className="mt-0.5 text-[10px] text-[#A57C36]">
                      {s.employeeCode || 'USER'} • {s.region || 'All Regions'} {s.territory ? `/ ${s.territory}` : ''}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      s.crmAssignmentEligible && s.isActive
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {s.crmAssignmentEligible && s.isActive ? 'Eligible' : 'Excluded'}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-[#FAF8F3] p-2.5 text-center dark:bg-[#192028]">
                  <div>
                    <div className="font-black text-gray-900 dark:text-white">{s.assignedLeadsCount}</div>
                    <div className="text-[10px] text-gray-500">Leads</div>
                  </div>
                  <div>
                    <div className="font-black text-[#1E5B32]">{s.convertedLeadsCount}</div>
                    <div className="text-[10px] text-gray-500">Converted</div>
                  </div>
                  <div>
                    <div className="font-black text-[#A57C36]">{s.pendingTasksCount}</div>
                    <div className="text-[10px] text-gray-500">Pending Tasks</div>
                  </div>
                </div>
                {activeRule && (
                  <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-[11px] font-semibold">
                    <input
                      type="checkbox"
                      checked={inPool}
                      onChange={() => toggleEligibleMember(s.userId)}
                    />
                    Include in Active Round-Robin Pool
                  </label>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* DISTRIBUTION HISTORY TIMELINE (matching Track/Yatharth Reference Screenshots) */}
      {subTab === 'HISTORY' && (
        <div className="space-y-3 rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs dark:border-[#242E38] dark:bg-[#141A20]">
          <div className="border-b border-[#EFE9D8] pb-3 dark:border-[#242E38]">
            <h3 className="text-sm font-bold">Distribution History</h3>
            <p className="text-[11px] text-gray-500">{logs.length} distribution event(s) recorded</p>
          </div>
          {logs.length === 0 ? (
            <p className="py-6 text-center text-gray-400">No lead distributions recorded yet.</p>
          ) : (
            logs.map((log) => {
              const expanded = expandedLogId === log._id;
              return (
                <div key={log._id} className="rounded-2xl border border-[#EFE9D8] p-4 dark:border-[#242E38]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-gray-900 dark:text-white">
                          {formatDate(log.createdAt, true)}
                        </span>
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-blue-700">
                          {log.mode.toLowerCase()}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-gray-500">
                        {log.leadCount} prospect(s) • {log.employeeBreakdown.length} salesman(s) • By {log.triggeredByName || 'System'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setExpandedLogId(expanded ? null : log._id)}
                      className="rounded-xl bg-blue-50 px-3 py-1.5 font-bold text-blue-700 hover:bg-blue-100"
                    >
                      {expanded ? 'Hide Details' : 'View Details'}
                    </button>
                  </div>
                  {expanded && (
                    <div className="mt-3 border-t border-[#EFE9D8] pt-3 dark:border-[#242E38]">
                      <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        Employee Breakdown
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {log.employeeBreakdown.map((b) => (
                          <div
                            key={b.userId}
                            className="flex items-center justify-between rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 dark:border-[#2D3844] dark:bg-[#192028]"
                          >
                            <div>
                              <div className="font-bold">{b.name}</div>
                              <div className="text-[10px] text-gray-500">{b.email || 'Assigned'}</div>
                            </div>
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-800">
                              {b.count}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

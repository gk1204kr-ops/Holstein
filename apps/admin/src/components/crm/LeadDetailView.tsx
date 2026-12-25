'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  Flame,
  History,
  MessageSquarePlus,
  PhoneCall,
  UserCheck,
} from 'lucide-react';
import { LEAD_STAGES } from '@holstein/constants';
import type { CrmPipelineStageDTO, LeadDTO } from '@holstein/shared-types';
import { formatCurrency, formatDate } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';
import { formatLabel } from '@/lib/formatLabel';

export function LeadDetailView({ leadId }: { leadId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [innerTab, setInnerTab] = useState<'TASKS' | 'NOTES' | 'CALLS' | 'STAGE_AUDIT' | 'ASSIGN_AUDIT'>('TASKS');
  const [noteText, setNoteText] = useState('');
  const [callOutcome, setCallOutcome] = useState('');
  const [callDuration, setCallDuration] = useState('120');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDue, setTaskDue] = useState(() => new Date().toISOString().slice(0, 10));
  const [targetAssignee, setTargetAssignee] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: freshLead, isLoading, error } = useQuery({
    queryKey: ['crm-lead-detail', leadId],
    queryFn: async () => (await adminApiClient.crm.getLeadById(leadId)).data,
    enabled: Boolean(leadId),
  });

  const { data: salesTeam = [] } = useQuery({
    queryKey: ['crm-sales-team'],
    queryFn: async () => (await adminApiClient.crm.getSalesTeam()).data,
  });

  const { data: crmSettings } = useQuery({
    queryKey: ['crm-settings'],
    queryFn: async () => (await adminApiClient.crm.getCrmSettings()).data,
  });

  const { data: leadTasks = [] } = useQuery({
    queryKey: ['crm-lead-tasks', leadId],
    queryFn: async () => (await adminApiClient.crm.getTasks({ leadId })).data,
    enabled: Boolean(leadId),
  });

  const activeStages: CrmPipelineStageDTO[] = React.useMemo(() => {
    if (crmSettings?.pipelineStages?.length) {
      return crmSettings.pipelineStages
        .filter((s) => s.isActive !== false)
        .map((s) => ({ ...s, label: formatLabel(s.label || s.key) }));
    }
    return LEAD_STAGES.map((st, idx) => ({
      key: st,
      label: formatLabel(st),
      color: '#1d4ed8',
      order: idx + 1,
      isActive: true,
    }));
  }, [crmSettings]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['crm-lead-detail', leadId] });
    queryClient.invalidateQueries({ queryKey: ['crm-lead-tasks', leadId] });
    queryClient.invalidateQueries({ queryKey: ['admin-leads'] });
    queryClient.invalidateQueries({ queryKey: ['sales-confirmed-leads'] });
    queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
  };

  const stageMutation = useMutation({
    mutationFn: (stage: string) =>
      adminApiClient.crm.updateLead(leadId, { stage, stageNote: `Moved stage to ${stage}` }),
    onSuccess: () => {
      invalidateAll();
      setFeedback('Lead stage updated.');
    },
  });

  const assignMutation = useMutation({
    mutationFn: () =>
      adminApiClient.crm.assignLead(leadId, {
        assignedToId: targetAssignee || freshLead?.assignedToId || '',
        reason: 'Assigned from Lead Detail Page',
      }),
    onSuccess: () => {
      invalidateAll();
      setFeedback('Lead assignee updated.');
    },
  });

  const addNoteMutation = useMutation({
    mutationFn: () => adminApiClient.crm.addLeadNote(leadId, noteText),
    onSuccess: () => {
      setNoteText('');
      invalidateAll();
      setFeedback('Note saved.');
    },
  });

  const addCallMutation = useMutation({
    mutationFn: () =>
      adminApiClient.crm.addLeadCallLog(leadId, {
        direction: 'OUTGOING',
        outcome: callOutcome,
        durationSec: Number(callDuration) || 0,
      }),
    onSuccess: () => {
      setCallOutcome('');
      invalidateAll();
      setFeedback('Call logged.');
    },
  });

  const createTaskMutation = useMutation({
    mutationFn: () =>
      adminApiClient.crm.createTask({
        title: taskTitle,
        taskType: 'FOLLOW_UP',
        relatedType: 'LEAD',
        leadId,
        assignedToId: freshLead?.assignedToId || targetAssignee || undefined,
        dueDate: taskDue,
        priority: freshLead?.priority || 'MEDIUM',
      }),
    onSuccess: () => {
      setTaskTitle('');
      invalidateAll();
      setFeedback('Follow-up task added.');
    },
  });

  const convertMutation = useMutation({
    mutationFn: () => adminApiClient.crm.convertLeadToCustomer(leadId),
    onSuccess: () => {
      invalidateAll();
      queryClient.invalidateQueries({ queryKey: ['admin-customers'] });
      setFeedback('Lead converted to Customer cleanly!');
    },
  });

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center rounded-2xl border border-[#E6DEC8] bg-white p-12 text-sm text-gray-500 dark:border-[#242E38] dark:bg-[#141A20]">
        Loading lead profile...
      </div>
    );
  }

  if (error || !freshLead) {
    return (
      <div className="space-y-4 rounded-2xl border border-[#E6DEC8] bg-white p-8 text-sm dark:border-[#242E38] dark:bg-[#141A20]">
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] px-3.5 py-2 text-xs font-bold"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <p className="text-red-600">Lead record could not be loaded.</p>
      </div>
    );
  }

  const currentStageIdx = activeStages.findIndex((s) => s.key === freshLead.stage);
  const selectedAssigneeVal = targetAssignee || freshLead.assignedToId || '';

  return (
    <div className="flex flex-1 flex-col space-y-4">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-white px-5 py-4 shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 text-xs font-bold text-gray-700 hover:bg-[#EFE7D4] dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-200"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#A57C36] text-sm font-black text-white">
            {freshLead.name.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold text-gray-900 dark:text-white">{freshLead.name}</h1>
              <span className="rounded-full bg-[#FDF3DB] px-2.5 py-0.5 text-[11px] font-bold text-[#8F6828]">
                {freshLead.leadNumber || 'LEAD'}
              </span>
              {(freshLead.priority === 'HOT' || freshLead.priority === 'HIGH') && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                  <Flame className="h-3 w-3" /> {formatLabel(freshLead.priority)}
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500 dark:text-slate-400">
              {freshLead.companyName || freshLead.farmOrBusinessName || 'Dairy Prospect'} • Owner:{' '}
              <strong>{freshLead.ownerName || freshLead.createdByName || 'CRM Manager'}</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => router.push(`/crm?tab=TASKS&leadId=${freshLead._id}`)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#C89F4E] bg-[#FDF3DB] px-3.5 py-2 text-xs font-bold text-[#8F6828] dark:bg-[#2A2213] dark:text-[#E5C17B]"
          >
            Open Lead Task {freshLead.uniqueTaskNumber ? `(${freshLead.uniqueTaskNumber})` : ''}
          </button>
          {!['CONFIRMED', 'TRANSFERRED_TO_SALES', 'WON'].includes(String(freshLead.stage)) && (
            <button
              type="button"
              onClick={() => stageMutation.mutate('CONFIRMED')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700"
            >
              Confirm for Field Sales
            </button>
          )}
          {!freshLead.convertedCustomerId ? (
            <button
              type="button"
              onClick={() => convertMutation.mutate()}
              disabled={convertMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5B32] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#174826]"
            >
              <UserCheck className="h-3.5 w-3.5" />
              {convertMutation.isPending ? 'Converting...' : 'Convert to Customer'}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-100 px-3 py-2 text-xs font-bold text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5" /> Converted Customer
            </span>
          )}
        </div>
      </div>

      {/* Stage Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-[#E6DEC8] bg-white px-4 py-3 dark:border-[#242E38] dark:bg-[#141A20]">
        {activeStages.map((st, idx) => {
          const passed = currentStageIdx >= 0 && idx < currentStageIdx;
          const current = st.key === freshLead.stage;
          return (
            <button
              key={st.key}
              type="button"
              onClick={() => stageMutation.mutate(st.key)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                current
                  ? 'bg-[#A57C36] text-white shadow-xs'
                  : passed
                    ? 'bg-emerald-600 text-white'
                    : 'border border-[#E6DEC8] bg-[#FAF8F3] text-gray-600 hover:bg-[#EFE7D4] dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-300'
              }`}
            >
              {st.label}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200">
          {feedback}
        </div>
      )}

      {/* 3-Column Full-Screen Lead Workspace */}
      <div className="grid flex-1 gap-4 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs dark:border-[#242E38] dark:bg-[#141A20] lg:col-span-3">
          <h2 className="text-sm font-bold text-gray-900 dark:text-white">Lead Information</h2>
          <dl className="space-y-3">
            <div>
              <dt className="text-[11px] text-gray-400">Mobile / Alternate</dt>
              <dd className="font-semibold">
                {freshLead.phone}
                {freshLead.alternatePhone ? ` / ${freshLead.alternatePhone}` : ''}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-gray-400">Email</dt>
              <dd className="truncate font-semibold">{freshLead.email || '—'}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-gray-400">Region / Area / Territory</dt>
              <dd className="font-semibold">
                {[freshLead.region, freshLead.area, freshLead.territory].filter(Boolean).join(' • ') || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-gray-400">Location</dt>
              <dd>{[freshLead.address, freshLead.city, freshLead.state, freshLead.pincode].filter(Boolean).join(', ') || '—'}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-gray-400">Source &amp; Product Interest</dt>
              <dd className="font-semibold">
                {formatLabel(freshLead.source)} {freshLead.productInterest ? `• ${freshLead.productInterest}` : ''}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-gray-400">Estimated Business Value</dt>
              <dd className="font-bold text-[#1E5B32]">
                {formatCurrency(freshLead.estimatedBusinessValue || freshLead.estimatedMonthlyOrderValue || 0)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-gray-400">Next Follow-Up</dt>
              <dd>{freshLead.nextFollowUpDate ? formatDate(freshLead.nextFollowUpDate) : 'Not scheduled'}</dd>
            </div>
          </dl>
        </div>

        <div className="flex flex-col rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs dark:border-[#242E38] dark:bg-[#141A20] lg:col-span-6">
          <div className="mb-3 flex flex-wrap gap-1.5 border-b border-[#EFE9D8] pb-3 dark:border-[#242E38]">
            {[
              { id: 'TASKS', label: `Tasks (${leadTasks.length})` },
              { id: 'NOTES', label: `Notes (${freshLead.notesList?.length || 0})` },
              { id: 'CALLS', label: `Call Logs (${freshLead.callLogs?.length || 0})` },
              { id: 'STAGE_AUDIT', label: 'Stage History' },
              { id: 'ASSIGN_AUDIT', label: 'Assignment History' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setInnerTab(t.id as typeof innerTab)}
                className={`rounded-lg px-3 py-1.5 font-bold transition ${
                  innerTab === t.id
                    ? 'bg-[#A57C36] text-white'
                    : 'bg-[#FAF8F3] text-gray-600 hover:bg-[#EFE7D4] dark:bg-[#192028] dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {innerTab === 'TASKS' && (
            <div className="space-y-3">
              <div className="grid gap-2 rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] p-3 dark:border-[#2D3844] dark:bg-[#192028] sm:grid-cols-3">
                <input
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="Add follow-up note or task..."
                  className="rounded-lg border border-[#E6DEC8] bg-white px-3 py-2 sm:col-span-2"
                />
                <input
                  type="date"
                  value={taskDue}
                  onChange={(e) => setTaskDue(e.target.value)}
                  className="rounded-lg border border-[#E6DEC8] bg-white px-3 py-2"
                />
                <button
                  type="button"
                  onClick={() => createTaskMutation.mutate()}
                  disabled={!taskTitle.trim()}
                  className="rounded-lg bg-[#1E5B32] px-3 py-2 font-bold text-white disabled:opacity-50 sm:col-span-3"
                >
                  + Save Follow-Up Task
                </button>
              </div>
              {leadTasks.length === 0 ? (
                <p className="py-6 text-center text-gray-400">No tasks recorded yet.</p>
              ) : (
                leadTasks.map((t) => (
                  <div key={t._id} className="flex items-center justify-between rounded-xl border border-[#EFE9D8] p-3 dark:border-[#242E38]">
                    <div>
                      <div className="font-bold text-gray-900 dark:text-white">
                        {t.taskNumber} — {t.title}
                      </div>
                      <div className="text-[11px] text-gray-500">
                        Due: {formatDate(t.dueDate)} • Assigned: {t.assignedToName || 'Unassigned'}
                      </div>
                    </div>
                    <span className="rounded-full bg-[#FDF3DB] px-2.5 py-0.5 text-[10px] font-bold text-[#8F6828]">
                      {formatLabel(t.status)}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {innerTab === 'NOTES' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Write note..."
                  className="flex-1 rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
                <button
                  type="button"
                  onClick={() => addNoteMutation.mutate()}
                  disabled={!noteText.trim()}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#A57C36] px-3.5 py-2 font-bold text-white disabled:opacity-50"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" /> Save Note
                </button>
              </div>
              {(freshLead.notesList || []).slice().reverse().map((n, i) => (
                <div key={i} className="rounded-xl border border-[#EFE9D8] bg-[#FAF8F3]/60 p-3 dark:border-[#242E38] dark:bg-[#192028]">
                  <p>{n.text}</p>
                  <div className="mt-1 text-[10px] text-gray-400">
                    {n.authorName || 'User'} • {formatDate(n.createdAt, true)}
                  </div>
                </div>
              ))}
            </div>
          )}

          {innerTab === 'CALLS' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <input
                  value={callOutcome}
                  onChange={(e) => setCallOutcome(e.target.value)}
                  placeholder="Call summary..."
                  className="flex-1 rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
                <input
                  type="number"
                  value={callDuration}
                  onChange={(e) => setCallDuration(e.target.value)}
                  placeholder="Sec"
                  className="w-20 rounded-xl border border-[#E6DEC8] px-2.5 py-2"
                />
                <button
                  type="button"
                  onClick={() => addCallMutation.mutate()}
                  disabled={!callOutcome.trim()}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#1E5B32] px-3.5 py-2 font-bold text-white disabled:opacity-50"
                >
                  <PhoneCall className="h-3.5 w-3.5" /> Log Call
                </button>
              </div>
              {(freshLead.callLogs || []).slice().reverse().map((c, i) => (
                <div key={i} className="flex items-center justify-between rounded-xl border border-[#EFE9D8] p-3 dark:border-[#242E38]">
                  <div>
                    <div className="font-semibold">{c.outcome}</div>
                    <div className="text-[10px] text-gray-400">
                      {c.direction} • {c.durationSec || 0}s • {c.loggedByName || 'Team'}
                    </div>
                  </div>
                  <span className="text-[10px] text-gray-400">{formatDate(c.loggedAt, true)}</span>
                </div>
              ))}
            </div>
          )}

          {innerTab === 'STAGE_AUDIT' && (
            <div className="space-y-2">
              {(freshLead.statusHistory || []).slice().reverse().map((h, i) => (
                <div key={i} className="flex items-start gap-2.5 rounded-xl border border-[#EFE9D8] p-3 dark:border-[#242E38]">
                  <History className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A57C36]" />
                  <div>
                    <div className="font-bold">
                      {h.fromStage ? `${formatLabel(h.fromStage)} → ` : ''}{formatLabel(h.toStage)}
                    </div>
                    {h.note && <div className="text-[11px] text-gray-600 dark:text-slate-300">{h.note}</div>}
                    <div className="text-[10px] text-gray-400">
                      {h.changedByName || 'System'} • {formatDate(h.timestamp, true)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {innerTab === 'ASSIGN_AUDIT' && (
            <div className="space-y-2">
              {(freshLead.assignmentHistory || []).slice().reverse().map((a, i) => (
                <div key={i} className="rounded-xl border border-[#EFE9D8] p-3 dark:border-[#242E38]">
                  <div className="font-bold">
                    Assigned to {a.toUserName} ({formatLabel(a.method)})
                  </div>
                  {a.reason && <div className="text-[11px] text-gray-600 dark:text-slate-300">{a.reason}</div>}
                  <div className="text-[10px] text-gray-400">
                    By {a.assignedByName || 'System'} • {formatDate(a.timestamp, true)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4 rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs dark:border-[#242E38] dark:bg-[#141A20] lg:col-span-3">
          <h2 className="text-sm font-bold text-gray-900 dark:text-white">Team Assignment</h2>
          <div className="rounded-xl bg-[#FAF8F3] p-3 text-xs dark:bg-[#192028]">
            <div>
              <span className="text-gray-400">Telecaller:</span>{' '}
              <strong>{freshLead.telecallerName || freshLead.assignedToName || 'Unassigned'}</strong>
            </div>
            <div className="mt-1.5">
              <span className="text-gray-400">Field Salesman:</span>{' '}
              <strong className="text-[#1E5B32] dark:text-emerald-300">
                {freshLead.fieldSalesName || (freshLead.transferredToSales ? 'Pending Salesman' : 'Awaiting Confirmation')}
              </strong>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block font-bold">Change Assignee</label>
            <select
              value={selectedAssigneeVal}
              onChange={(e) => setTargetAssignee(e.target.value)}
              className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 dark:border-[#2D3844] dark:bg-[#192028]"
            >
              <option value="">Select Team Member...</option>
              {salesTeam.map((s) => (
                <option key={s.userId} value={s.userId}>
                  {s.name} ({formatLabel(s.roleCode)})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => assignMutation.mutate()}
              disabled={!selectedAssigneeVal || assignMutation.isPending}
              className="w-full rounded-xl bg-[#A57C36] px-3 py-2.5 font-bold text-white hover:bg-[#8E682B] disabled:opacity-50"
            >
              Save Assignee
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

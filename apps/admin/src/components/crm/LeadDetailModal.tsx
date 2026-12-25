'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Flame,
  History,
  MessageSquarePlus,
  PhoneCall,
  UserCheck,
  X,
} from 'lucide-react';
import type { CrmPipelineStageDTO, LeadDTO, SalesmanDTO } from '@holstein/shared-types';
import { formatCurrency, formatDate } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';
import { formatLabel } from '@/lib/formatLabel';

export function LeadDetailModal({
  lead,
  stages,
  salesTeam,
  onClose,
  onOpenUniqueTask,
}: {
  lead: LeadDTO;
  stages: CrmPipelineStageDTO[];
  salesTeam: SalesmanDTO[];
  onClose: () => void;
  onOpenUniqueTask?: (leadId: string) => void;
}) {
  const queryClient = useQueryClient();
  const [innerTab, setInnerTab] = useState<'TASKS' | 'NOTES' | 'CALLS' | 'STAGE_AUDIT' | 'ASSIGN_AUDIT'>('TASKS');
  const [noteText, setNoteText] = useState('');
  const [callOutcome, setCallOutcome] = useState('');
  const [callDuration, setCallDuration] = useState('120');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDue, setTaskDue] = useState(() => new Date().toISOString().slice(0, 10));
  const [targetSalesman, setTargetSalesman] = useState(lead.assignedToId || '');
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: freshLead } = useQuery({
    queryKey: ['crm-lead-detail', lead._id],
    queryFn: async () => (await adminApiClient.crm.getLeadById(lead._id)).data,
    initialData: lead,
  });

  const { data: leadTasks = [] } = useQuery({
    queryKey: ['crm-lead-tasks', lead._id],
    queryFn: async () => (await adminApiClient.crm.getTasks({ leadId: lead._id })).data,
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['crm-lead-detail', lead._id] });
    queryClient.invalidateQueries({ queryKey: ['crm-lead-tasks', lead._id] });
    queryClient.invalidateQueries({ queryKey: ['admin-leads'] });
    queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
  };

  const stageMutation = useMutation({
    mutationFn: (stage: string) =>
      adminApiClient.crm.updateLead(lead._id, { stage, stageNote: `Moved stage to ${stage}` }),
    onSuccess: () => {
      invalidateAll();
      setFeedback('Lead stage updated.');
    },
  });

  const assignMutation = useMutation({
    mutationFn: () =>
      adminApiClient.crm.assignLead(lead._id, {
        assignedToId: targetSalesman,
        reason: 'Manual assignment from Lead 360',
      }),
    onSuccess: () => {
      invalidateAll();
      setFeedback('Lead reassigned cleanly.');
    },
  });

  const addNoteMutation = useMutation({
    mutationFn: () => adminApiClient.crm.addLeadNote(lead._id, noteText),
    onSuccess: () => {
      setNoteText('');
      invalidateAll();
      setFeedback('Note added.');
    },
  });

  const addCallMutation = useMutation({
    mutationFn: () =>
      adminApiClient.crm.addLeadCallLog(lead._id, {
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
        leadId: lead._id,
        assignedToId: freshLead.assignedToId || targetSalesman || undefined,
        dueDate: taskDue,
        priority: freshLead.priority || 'MEDIUM',
      }),
    onSuccess: () => {
      setTaskTitle('');
      invalidateAll();
      setFeedback('Lead follow-up task scheduled.');
    },
  });

  const convertMutation = useMutation({
    mutationFn: () => adminApiClient.crm.convertLeadToCustomer(lead._id),
    onSuccess: () => {
      invalidateAll();
      queryClient.invalidateQueries({ queryKey: ['admin-customers'] });
      setFeedback('Lead converted to Customer with full historical timeline preserved!');
    },
  });

  const activeStages = (stages || []).filter((s) => s.isActive !== false);
  const currentStageIdx = activeStages.findIndex((s) => s.key === freshLead.stage);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-5">
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-[#E6DEC8] bg-[#FAF8F3] shadow-2xl dark:border-[#242E38] dark:bg-[#0F1418]">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6DEC8] bg-white px-5 py-3.5 dark:border-[#242E38] dark:bg-[#141A20]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#A57C36] text-sm font-black text-white">
              {freshLead.name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-gray-900 dark:text-white">
                  {freshLead.name}
                </h2>
                <span className="rounded-full bg-[#FDF3DB] px-2.5 py-0.5 text-[10px] font-bold text-[#8F6828]">
                  {freshLead.leadNumber || 'LEAD'}
                </span>
                {(freshLead.priority === 'HOT' || freshLead.priority === 'HIGH') && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                    <Flame className="h-3 w-3" /> {formatLabel(freshLead.priority)}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-gray-500 dark:text-slate-400">
                {freshLead.companyName || freshLead.farmOrBusinessName || 'Dairy Prospect'} • Owner:{' '}
                <strong>{freshLead.assignedToName || 'Unassigned'}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenUniqueTask && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenUniqueTask(freshLead._id);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#C89F4E] bg-[#FDF3DB] px-3 py-2 text-xs font-bold text-[#8F6828] dark:bg-[#2A2213] dark:text-[#E5C17B]"
              >
                Open Unique Task {freshLead.uniqueTaskNumber ? `(${freshLead.uniqueTaskNumber})` : ''}
              </button>
            )}
            {!['CONFIRMED', 'TRANSFERRED_TO_SALES', 'WON'].includes(String(freshLead.stage)) && (
              <button
                type="button"
                onClick={() => stageMutation.mutate('CONFIRMED')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-3 py-2 text-xs font-bold text-white hover:bg-blue-700"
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
              <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" /> Converted Customer
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close lead modal"
              className="rounded-xl border border-[#E6DEC8] p-2 text-gray-500 hover:bg-[#FAF8F3] dark:border-[#2D3844]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Chevron Pipeline Progression Bar (TrackWick Reference) */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-[#E6DEC8] bg-white px-5 py-2.5 dark:border-[#242E38] dark:bg-[#141A20]">
          {activeStages.map((st, idx) => {
            const passed = currentStageIdx >= 0 && idx < currentStageIdx;
            const current = st.key === freshLead.stage;
            return (
              <button
                key={st.key}
                type="button"
                onClick={() => stageMutation.mutate(st.key)}
                className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold transition ${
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
          <div className="border-b border-emerald-200 bg-emerald-50 px-5 py-2 text-xs font-semibold text-emerald-800">
            {feedback}
          </div>
        )}

        {/* 3-Column Enterprise Workspace */}
        <div className="grid flex-1 gap-4 overflow-y-auto p-5 lg:grid-cols-12">
          {/* Left Profile Card */}
          <div className="space-y-4 rounded-2xl border border-[#E6DEC8] bg-white p-4 text-xs dark:border-[#242E38] dark:bg-[#141A20] lg:col-span-3">
            <h3 className="font-bold uppercase tracking-wider text-gray-500">Lead Details</h3>
            <dl className="space-y-2.5">
              <div>
                <dt className="text-[10px] text-gray-400">Mobile / Alternate</dt>
                <dd className="font-semibold">{freshLead.phone}{freshLead.alternatePhone ? ` / ${freshLead.alternatePhone}` : ''}</dd>
              </div>
              <div>
                <dt className="text-[10px] text-gray-400">Email</dt>
                <dd className="truncate font-semibold">{freshLead.email || '—'}</dd>
              </div>
              <div>
                <dt className="text-[10px] text-gray-400">Region / Area / Territory</dt>
                <dd className="font-semibold">
                  {[freshLead.region, freshLead.area, freshLead.territory].filter(Boolean).join(' • ') || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] text-gray-400">Location</dt>
                <dd>{[freshLead.city, freshLead.state, freshLead.pincode].filter(Boolean).join(', ') || '—'}</dd>
              </div>
              <div>
                <dt className="text-[10px] text-gray-400">Source &amp; Product Interest</dt>
                <dd className="font-semibold">
                  {formatLabel(freshLead.source)} {freshLead.productInterest ? `• ${freshLead.productInterest}` : ''}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] text-gray-400">Estimated Business Value</dt>
                <dd className="font-bold text-[#1E5B32]">
                  {formatCurrency(freshLead.estimatedBusinessValue || freshLead.estimatedMonthlyOrderValue || 0)}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] text-gray-400">Next Follow-up</dt>
                <dd>{freshLead.nextFollowUpDate ? formatDate(freshLead.nextFollowUpDate) : 'Not scheduled'}</dd>
              </div>
            </dl>
          </div>

          {/* Center Timeline, Tasks, Notes, Call Logs & Audits */}
          <div className="flex flex-col rounded-2xl border border-[#E6DEC8] bg-white p-4 text-xs dark:border-[#242E38] dark:bg-[#141A20] lg:col-span-6">
            <div className="mb-3 flex flex-wrap gap-1.5 border-b border-[#EFE9D8] pb-2.5 dark:border-[#242E38]">
              {[
                { id: 'TASKS', label: `Tasks (${leadTasks.length})` },
                { id: 'NOTES', label: `Notes (${freshLead.notesList?.length || 0})` },
                { id: 'CALLS', label: `Call Logs (${freshLead.callLogs?.length || 0})` },
                { id: 'STAGE_AUDIT', label: 'Stage Audit' },
                { id: 'ASSIGN_AUDIT', label: 'Ownership History' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setInnerTab(t.id as typeof innerTab)}
                  className={`rounded-lg px-2.5 py-1.5 font-bold transition ${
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
                    placeholder="New follow-up task title..."
                    className="rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1.5 sm:col-span-2"
                  />
                  <input
                    type="date"
                    value={taskDue}
                    onChange={(e) => setTaskDue(e.target.value)}
                    className="rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1.5"
                  />
                  <button
                    type="button"
                    onClick={() => createTaskMutation.mutate()}
                    disabled={!taskTitle.trim()}
                    className="rounded-lg bg-[#1E5B32] px-3 py-1.5 font-bold text-white disabled:opacity-50 sm:col-span-3"
                  >
                    + Add Follow-Up Task
                  </button>
                </div>

                <div className="space-y-2">
                  {leadTasks.length === 0 ? (
                    <p className="py-6 text-center text-gray-400">No tasks scheduled for this lead yet.</p>
                  ) : (
                    leadTasks.map((t) => (
                      <div key={t._id} className="flex items-center justify-between rounded-xl border border-[#EFE9D8] p-3 dark:border-[#242E38]">
                        <div>
                          <div className="font-bold text-gray-900 dark:text-white">
                            {t.taskNumber} — {t.title}
                          </div>
                          <div className="text-[11px] text-gray-500">
                            Due: {formatDate(t.dueDate)} • Assigned: {t.assignedToName || 'Sales Officer'}
                          </div>
                        </div>
                        <span className="rounded-full bg-[#FDF3DB] px-2.5 py-0.5 text-[10px] font-bold text-[#8F6828]">
                          {formatLabel(t.status)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {innerTab === 'NOTES' && (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <input
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Write interaction note..."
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
                <div className="space-y-2">
                  {(freshLead.notesList || []).slice().reverse().map((n, i) => (
                    <div key={i} className="rounded-xl border border-[#EFE9D8] bg-[#FAF8F3]/60 p-3 dark:border-[#242E38] dark:bg-[#192028]">
                      <p className="text-gray-800 dark:text-slate-200">{n.text}</p>
                      <div className="mt-1 text-[10px] text-gray-400">
                        {n.authorName || 'User'} • {formatDate(n.createdAt, true)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {innerTab === 'CALLS' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <input
                    value={callOutcome}
                    onChange={(e) => setCallOutcome(e.target.value)}
                    placeholder="Call outcome (e.g. Requested 50-bag quote)"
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
                        {c.direction} • {c.durationSec || 0}s • {c.loggedByName || 'Sales'}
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

          {/* Right Overview & Reassignment Card */}
          <div className="space-y-4 rounded-2xl border border-[#E6DEC8] bg-white p-4 text-xs dark:border-[#242E38] dark:bg-[#141A20] lg:col-span-3">
            <h3 className="font-bold uppercase tracking-wider text-gray-500">Overview &amp; Ownership</h3>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-[#FAF8F3] p-2.5 dark:bg-[#192028]">
                <div className="text-[10px] text-gray-400">Current Stage</div>
                <div className="mt-0.5 font-bold text-[#A57C36]">{formatLabel(freshLead.stage)}</div>
              </div>
              <div className="rounded-xl bg-[#FAF8F3] p-2.5 dark:bg-[#192028]">
                <div className="text-[10px] text-gray-400">Pending Tasks</div>
                <div className="mt-0.5 font-bold text-gray-900 dark:text-white">
                  {leadTasks.filter((t) => t.status !== 'COMPLETED').length}
                </div>
              </div>
            </div>

            <div className="space-y-2 border-t border-[#EFE9D8] pt-3 dark:border-[#242E38]">
              <div className="rounded-xl bg-[#FAF8F3] p-2.5 text-[11px] dark:bg-[#192028]">
                <div>
                  <span className="text-gray-400">Telecaller:</span>{' '}
                  <strong>{freshLead.telecallerName || freshLead.assignedToName || 'Unassigned'}</strong>
                </div>
                <div className="mt-1">
                  <span className="text-gray-400">Field Salesman:</span>{' '}
                  <strong className="text-[#1E5B32] dark:text-emerald-300">
                    {freshLead.fieldSalesName || (freshLead.transferredToSales ? 'Pending Field Assign' : 'Awaiting Confirmation')}
                  </strong>
                </div>
              </div>
              <label className="block font-bold text-gray-700 dark:text-slate-300">
                Assign / Reassign Owner
              </label>
              <select
                value={targetSalesman}
                onChange={(e) => setTargetSalesman(e.target.value)}
                className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 dark:border-[#2D3844] dark:bg-[#192028]"
              >
                <option value="">Select Team Member...</option>
                {salesTeam.map((s) => (
                  <option key={s.userId} value={s.userId}>
                    {s.name} ({formatLabel(s.roleCode)} • {s.assignedLeadsCount} leads)
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => assignMutation.mutate()}
                disabled={!targetSalesman || assignMutation.isPending}
                className="w-full rounded-xl bg-[#A57C36] px-3 py-2 font-bold text-white hover:bg-[#8E682B] disabled:opacity-50"
              >
                Update Owner
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

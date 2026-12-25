'use client';

import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  History,
  MessageSquarePlus,
  PhoneCall,
  Send,
  UserCheck,
} from 'lucide-react';
import type { CrmPipelineStageDTO, SalesmanDTO } from '@holstein/shared-types';
import { CRM_TASK_STATUSES } from '@holstein/constants';
import { formatDate } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';
import { formatLabel } from '@/lib/formatLabel';

export function LeadTaskFocusPanel({
  leadId,
  stages,
  salesTeam,
  onClose,
  onOpenLeadProfile,
}: {
  leadId: string;
  stages: CrmPipelineStageDTO[];
  salesTeam: SalesmanDTO[];
  onClose: () => void;
  onOpenLeadProfile?: (leadId: string) => void;
}) {
  const queryClient = useQueryClient();
  const [noteText, setNoteText] = useState('');
  const [callOutcome, setCallOutcome] = useState('');
  const [taskRemarks, setTaskRemarks] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['crm-lead-unique-task', leadId],
    queryFn: async () => (await adminApiClient.crm.getLeadTask(leadId)).data,
  });

  useEffect(() => {
    if (data?.task?.remarks) {
      setTaskRemarks(data.task.remarks);
    } else {
      setTaskRemarks('');
    }
  }, [data?.task?._id, data?.task?.remarks]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['crm-lead-unique-task', leadId] });
    queryClient.invalidateQueries({ queryKey: ['crm-tasks'] });
    queryClient.invalidateQueries({ queryKey: ['admin-leads'] });
    queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
  };

  const updateLeadStage = useMutation({
    mutationFn: ({ stage, note }: { stage: string; note?: string }) =>
      adminApiClient.crm.updateLead(leadId, { stage, stageNote: note }),
    onSuccess: (_res, vars) => {
      invalidateAll();
      setFeedback(`Lead stage updated to ${formatLabel(vars.stage)}.`);
    },
  });

  const updateTask = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      adminApiClient.crm.updateTask(data!.task!._id, payload),
    onSuccess: () => {
      invalidateAll();
      setFeedback('Task details updated.');
    },
  });

  const addNote = useMutation({
    mutationFn: () => adminApiClient.crm.addLeadNote(leadId, noteText.trim()),
    onSuccess: () => {
      setNoteText('');
      invalidateAll();
      setFeedback('Follow-up note saved to lead & unique task.');
    },
  });

  const addCall = useMutation({
    mutationFn: () =>
      adminApiClient.crm.addLeadCallLog(leadId, {
        direction: 'OUTGOING',
        outcome: callOutcome.trim(),
        durationSec: 120,
      }),
    onSuccess: () => {
      setCallOutcome('');
      invalidateAll();
      setFeedback('Call log recorded.');
    },
  });

  if (isLoading || !data) {
    return (
      <div className="rounded-2xl border border-[#E6DEC8] bg-white p-6 text-xs dark:border-[#242E38] dark:bg-[#141A20]">
        Loading unique task for lead...
      </div>
    );
  }

  const { lead, task } = data;
  const telecallers = salesTeam.filter(
    (m) => m.roleCode === 'TELECALLER' || m.teamCategory === 'TELECALLER',
  );
  const fieldSalesMembers = salesTeam.filter(
    (m) => m.roleCode !== 'TELECALLER' && m.teamCategory !== 'TELECALLER',
  );

  return (
    <div className="space-y-4 rounded-2xl border-2 border-[#C89F4E] bg-white p-5 text-xs shadow-sm dark:border-[#C89F4E]/70 dark:bg-[#141A20]">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE9D8] pb-3.5 dark:border-[#242E38]">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-1.5 font-bold text-gray-800 hover:bg-[#EFE7D4] dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to All Tasks
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#1E5B32] px-2.5 py-0.5 text-[11px] font-bold text-white">
                {task?.taskNumber || 'UNIQUE TASK'}
              </span>
              <span className="rounded-full bg-[#FDF3DB] px-2.5 py-0.5 text-[11px] font-bold text-[#8F6828] dark:bg-[#2A2213] dark:text-[#E5C17B]">
                {lead.leadNumber || 'LEAD'}
              </span>
              <h2 className="text-base font-bold text-gray-900 dark:text-white">{lead.name}</h2>
            </div>
            <p className="mt-0.5 text-[11px] text-gray-500 dark:text-slate-400">
              1 Unique Task per Lead ID • Mobile: <strong>{lead.phone}</strong> • Source:{' '}
              <strong>{formatLabel(lead.source)}</strong> • Medium:{' '}
              <strong>{formatLabel(lead.medium || 'WEBSITE_MANUAL')}</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!['CONFIRMED', 'TRANSFERRED_TO_SALES', 'WON'].includes(String(lead.stage)) && (
            <button
              type="button"
              onClick={() =>
                updateLeadStage.mutate({
                  stage: 'CONFIRMED',
                  note: 'Telecaller confirmed lead — forwarded to Field Sales Team',
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5B32] px-3.5 py-2 font-bold text-white hover:bg-[#174826]"
            >
              <Send className="h-3.5 w-3.5" /> Confirm &amp; Forward to Field Sales
            </button>
          )}
          {onOpenLeadProfile && (
            <button
              type="button"
              onClick={() => onOpenLeadProfile(lead._id)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#C89F4E] bg-[#FDF3DB] px-3 py-2 font-bold text-[#8F6828] dark:bg-[#2A2213] dark:text-[#E5C17B]"
            >
              <UserCheck className="h-3.5 w-3.5" /> Full Lead Profile
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 font-semibold text-emerald-800">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-[11px] underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Status + Assignment + Remarks Grid */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-3 rounded-xl border border-[#EFE9D8] bg-[#FAF8F3] p-4 dark:border-[#242E38] dark:bg-[#192028]">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">
            Lead &amp; Task Status
          </h3>
          <div>
            <label className="mb-1 block text-[11px] font-semibold">Lead Pipeline Stage</label>
            <select
              value={lead.stage}
              onChange={(e) => updateLeadStage.mutate({ stage: e.target.value })}
              className="w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 font-bold dark:border-[#2D3844] dark:bg-[#141A20]"
            >
              {stages.map((s) => (
                <option key={s.key} value={s.key}>
                  {formatLabel(s.label || s.key)}
                </option>
              ))}
            </select>
          </div>
          {task && (
            <div>
              <label className="mb-1 block text-[11px] font-semibold">Task Status</label>
              <select
                value={task.status}
                onChange={(e) => updateTask.mutate({ status: e.target.value })}
                className="w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 font-bold dark:border-[#2D3844] dark:bg-[#141A20]"
              >
                {CRM_TASK_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {formatLabel(st)}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="space-y-1.5 pt-1 text-[11px]">
            <div>
              <span className="text-gray-500 dark:text-slate-400">Telecaller:</span>{' '}
              <strong>
                {lead.telecallerName ||
                  (telecallers.find((t) => t.userId === lead.assignedToId)?.name) ||
                  lead.assignedToName ||
                  'Unassigned'}
              </strong>
            </div>
            <div>
              <span className="text-gray-500 dark:text-slate-400">Field Salesman:</span>{' '}
              <strong className="text-[#1E5B32] dark:text-emerald-300">
                {lead.fieldSalesName ||
                  (fieldSalesMembers.find((f) => f.userId === lead.fieldSalesId)?.name) ||
                  (lead.transferredToSales ? 'Pending Field Assignment' : 'Awaiting Confirmation')}
              </strong>
            </div>
            <div>
              <span className="text-gray-500 dark:text-slate-400">Product Interest:</span>{' '}
              <strong>{lead.productInterest || '—'}</strong>
            </div>
            <div>
              <span className="text-gray-500 dark:text-slate-400">Address / Location:</span>{' '}
              <strong>
                {[lead.address, lead.city, lead.state].filter(Boolean).join(', ') || '—'}
              </strong>
            </div>
          </div>
          {task && (
            <div className="pt-1">
              <label className="mb-1 block text-[11px] font-semibold">Task Summary Remarks</label>
              <div className="flex gap-1.5">
                <input
                  value={taskRemarks}
                  onChange={(e) => setTaskRemarks(e.target.value)}
                  placeholder="Next follow-up summary..."
                  className="flex-1 rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1.5 dark:border-[#2D3844] dark:bg-[#141A20]"
                />
                <button
                  type="button"
                  onClick={() => updateTask.mutate({ remarks: taskRemarks })}
                  className="rounded-lg bg-[#A57C36] px-3 py-1.5 font-bold text-white"
                >
                  Save
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Follow-up Notes & Call Log */}
        <div className="space-y-3 rounded-xl border border-[#EFE9D8] bg-[#FAF8F3] p-4 dark:border-[#242E38] dark:bg-[#192028]">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">
            Follow-Up Notes ({lead.notesList?.length || 0}) &amp; Calls ({lead.callLogs?.length || 0})
          </h3>
          <div className="flex gap-1.5">
            <input
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Add follow-up note..."
              className="flex-1 rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 dark:border-[#2D3844] dark:bg-[#141A20]"
            />
            <button
              type="button"
              disabled={!noteText.trim() || addNote.isPending}
              onClick={() => addNote.mutate()}
              className="inline-flex items-center gap-1 rounded-xl bg-[#A57C36] px-3 py-2 font-bold text-white disabled:opacity-40"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
          <div className="flex gap-1.5">
            <input
              value={callOutcome}
              onChange={(e) => setCallOutcome(e.target.value)}
              placeholder="Log call outcome (e.g. Requested 20 bags)..."
              className="flex-1 rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 dark:border-[#2D3844] dark:bg-[#141A20]"
            />
            <button
              type="button"
              disabled={!callOutcome.trim() || addCall.isPending}
              onClick={() => addCall.mutate()}
              className="inline-flex items-center gap-1 rounded-xl bg-[#1E5B32] px-3 py-2 font-bold text-white disabled:opacity-40"
            >
              <PhoneCall className="h-3.5 w-3.5" /> Call
            </button>
          </div>
          <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
            {(lead.notesList || [])
              .slice()
              .reverse()
              .map((n, i) => (
                <div
                  key={`n-${i}`}
                  className="rounded-xl border border-[#E6DEC8] bg-white p-2.5 dark:border-[#2D3844] dark:bg-[#141A20]"
                >
                  <div className="text-gray-800 dark:text-slate-100">{n.text}</div>
                  <div className="mt-1 text-[10px] text-gray-400">
                    Note by {n.authorName || 'Team'} • {formatDate(n.createdAt, true)}
                  </div>
                </div>
              ))}
            {(lead.callLogs || [])
              .slice()
              .reverse()
              .map((c, i) => (
                <div
                  key={`c-${i}`}
                  className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 dark:border-emerald-500/30 dark:bg-emerald-500/10"
                >
                  <div className="font-semibold text-emerald-900 dark:text-emerald-200">
                    Call: {c.outcome}
                  </div>
                  <div className="mt-0.5 text-[10px] text-emerald-700 dark:text-emerald-300">
                    {c.loggedByName || 'Telecaller'} • {formatDate(c.loggedAt, true)}
                  </div>
                </div>
              ))}
            {(!lead.notesList || lead.notesList.length === 0) &&
              (!lead.callLogs || lead.callLogs.length === 0) && (
                <p className="py-6 text-center text-gray-400">No follow-up notes or call logs recorded yet.</p>
              )}
          </div>
        </div>

        {/* Stage & Task History */}
        <div className="space-y-2 rounded-xl border border-[#EFE9D8] bg-[#FAF8F3] p-4 dark:border-[#242E38] dark:bg-[#192028]">
          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">
            <History className="h-3.5 w-3.5 text-[#A57C36]" /> Stage &amp; Task Audit Timeline
          </h3>
          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {(lead.statusHistory || [])
              .slice()
              .reverse()
              .map((h, i) => (
                <div
                  key={`sh-${i}`}
                  className="rounded-xl border border-[#E6DEC8] bg-white p-2.5 dark:border-[#2D3844] dark:bg-[#141A20]"
                >
                  <div className="flex items-center gap-1 font-bold text-gray-900 dark:text-white">
                    <CheckCircle2 className="h-3 w-3 text-[#1E5B32]" />
                    {h.fromStage ? `${formatLabel(h.fromStage)} → ` : ''}
                    {formatLabel(h.toStage)}
                  </div>
                  {h.note && <div className="mt-0.5 text-[11px] text-gray-600 dark:text-slate-300">{h.note}</div>}
                  <div className="mt-0.5 text-[10px] text-gray-400">
                    {h.changedByName || 'System'} • {formatDate(h.timestamp, true)}
                  </div>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}

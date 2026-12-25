'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import {
  Download,
  FileSpreadsheet,
  Globe,
  Plug,
  Plus,
  Send,
  Upload,
  Webhook,
} from 'lucide-react';
import type { LeadDTO, SalesmanDTO } from '@holstein/shared-types';
import { formatDate } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';
import { DataTable } from '@/components/DataTable';
import { downloadCsvExport } from '@/lib/exportCsv';
import { formatCodeLabel, formatLabel } from '@/lib/formatLabel';
import { normalizeIndianPhone, validateLeadForm } from '@/lib/validation';

function buildMediumLeadColumns(
  onOpenTask: (leadId: string) => void,
  onOpenLead: (lead: LeadDTO) => void,
): ColumnDef<LeadDTO>[] {
  return [
    {
      accessorKey: 'leadNumber',
      header: 'Lead ID',
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => onOpenTask(row.original._id)}
          className="font-bold text-[#1D4ED8] hover:underline dark:text-blue-400"
          title="Open unique Lead Task & follow-up notes"
        >
          {formatCodeLabel(row.original.leadNumber, `L${String(row.index + 1).padStart(3, '0')}`)}
        </button>
      ),
    },
    {
      accessorKey: 'name',
      header: 'Name',
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => onOpenLead(row.original)}
          className="text-left font-semibold text-gray-900 hover:underline dark:text-white"
        >
          {row.original.name}
        </button>
      ),
    },
    { accessorKey: 'phone', header: 'Mobile' },
    {
      accessorKey: 'source',
      header: 'Source',
      cell: ({ row }) => (
        <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[10px] font-bold text-blue-800 dark:bg-blue-500/20 dark:text-blue-200">
          {formatLabel(row.original.source)}
        </span>
      ),
    },
    {
      accessorKey: 'telecallerName',
      header: 'Telecaller',
      cell: ({ row }) => row.original.telecallerName || row.original.assignedToName || 'Unassigned',
    },
    {
      accessorKey: 'fieldSalesName',
      header: 'Field Salesman',
      cell: ({ row }) => row.original.fieldSalesName || '—',
    },
    {
      accessorKey: 'stage',
      header: 'Stage',
      cell: ({ row }) => (
        <span className="rounded-full bg-[#FDF3DB] px-2.5 py-0.5 text-[10px] font-bold text-[#8F6828] dark:bg-[#2A2213] dark:text-[#E5C17B]">
          {formatLabel(row.original.stage)}
        </span>
      ),
    },
    {
      accessorKey: 'productInterest',
      header: 'Product',
      cell: ({ row }) => row.original.productInterest || '—',
    },
    {
      accessorKey: 'city',
      header: 'City',
      cell: ({ row }) => row.original.city || '—',
    },
    {
      accessorKey: 'createdAt',
      header: 'Created',
      cell: ({ row }) => formatDate(row.original.createdAt, true),
    },
  ];
}

export function WebsiteAndManualMediumTab({
  leads,
  salesTeam,
  onOpenTask,
  onOpenLead,
}: {
  leads: LeadDTO[];
  salesTeam: SalesmanDTO[];
  onOpenTask: (leadId: string) => void;
  onOpenLead: (lead: LeadDTO) => void;
}) {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    companyName: '',
    address: '',
    city: '',
    state: '',
    region: '',
    productInterest: 'Xtra Milk 8000',
    source: 'MANUAL',
    priority: 'MEDIUM',
    assignedToId: '',
    notes: '',
  });

  const telecallers = useMemo(
    () => salesTeam.filter((s) => s.roleCode === 'TELECALLER' || s.teamCategory === 'TELECALLER'),
    [salesTeam],
  );

  const webManualLeads = useMemo(
    () =>
      leads.filter(
        (l) =>
          (l.medium || 'WEBSITE_MANUAL') === 'WEBSITE_MANUAL' &&
          l.source !== 'BULK_IMPORT',
      ),
    [leads],
  );

  const createLead = useMutation({
    mutationFn: () => {
      validateLeadForm({
        name: form.name,
        phone: form.phone,
        email: form.email,
        city: form.city,
        state: form.state,
        region: form.region,
      });
      return adminApiClient.crm.createLead({
        ...form,
        medium: 'WEBSITE_MANUAL',
        name: form.name.trim(),
        phone: normalizeIndianPhone(form.phone),
        email: form.email.trim(),
        assignedToId: form.assignedToId || undefined,
      });
    },
    onSuccess: (res) => {
      setFeedback({
        type: 'success',
        text: `Lead ${res.data.leadNumber || res.data.name} created in ${formatLabel(res.data.stage)} stage with unique task ${res.data.uniqueTaskNumber || ''}.`,
      });
      setForm({
        name: '',
        phone: '',
        email: '',
        companyName: '',
        address: '',
        city: '',
        state: '',
        region: '',
        productInterest: 'Xtra Milk 8000',
        source: 'MANUAL',
        priority: 'MEDIUM',
        assignedToId: '',
        notes: '',
      });
      queryClient.invalidateQueries({ queryKey: ['admin-leads'] });
      queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['crm-tasks'] });
    },
    onError: (err: Error) => setFeedback({ type: 'error', text: err.message }),
  });

  const cols = useMemo(() => buildMediumLeadColumns(onOpenTask, onOpenLead), [onOpenTask, onOpenLead]);

  return (
    <div className="flex flex-1 flex-col space-y-5">
      <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE9D8] pb-3 dark:border-[#242E38]">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
              <Globe className="h-4 w-4 text-[#1E5B32]" /> Website &amp; Manual Lead Entry
            </h2>
            <p className="text-[11px] text-gray-500 dark:text-slate-400">
              All manual CRM entries and Website/App enquiries arrive in <strong>New</strong> stage and can be assigned to Telecallers.
            </p>
          </div>
          <span className="rounded-full bg-[#FDF3DB] px-3 py-1 text-[11px] font-bold text-[#8F6828] dark:bg-[#2A2213] dark:text-[#E5C17B]">
            {webManualLeads.length} Lead(s) in this Medium
          </span>
        </div>

        {feedback && (
          <div
            className={`mb-3 rounded-xl border px-3.5 py-2 font-semibold ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input placeholder="Customer / Lead Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
          <input placeholder="Mobile Number (10 digits) *" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
          <input placeholder="Email (Optional)" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
          <input placeholder="Company / Dairy Farm Name" value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
          <input placeholder="City *" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
          <input placeholder="State *" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
          <input placeholder="Region *" value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
          <input placeholder="Full Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
          <input placeholder="Product Interest" value={form.productInterest} onChange={(e) => setForm({ ...form, productInterest: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
          <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2">
            {['MANUAL', 'WEBSITE', 'ANDROID', 'PHONE', 'DEALER_REFERRAL', 'FIELD_VISIT'].map((src) => (
              <option key={src} value={src}>
                {formatLabel(src)}
              </option>
            ))}
          </select>
          <select value={form.assignedToId} onChange={(e) => setForm({ ...form, assignedToId: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2">
            <option value="">Keep in New Stage (Assign Telecaller Later)</option>
            {telecallers.map((t) => (
              <option key={t.userId} value={t.userId}>
                Assign Telecaller: {t.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={createLead.isPending}
            onClick={() => createLead.mutate()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1E5B32] px-4 py-2 font-bold text-white hover:bg-[#174826] disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
            {createLead.isPending ? 'Saving...' : 'Add Lead'}
          </button>
        </div>
      </div>

      <DataTable
        columns={cols}
        data={webManualLeads}
        enableColumnFilters
        searchPlaceholder="Search manual or website leads..."
      />
    </div>
  );
}

export function BulkImportMediumTab({
  leads,
  salesTeam,
  onOpenTask,
  onOpenLead,
}: {
  leads: LeadDTO[];
  salesTeam: SalesmanDTO[];
  onOpenTask: (leadId: string) => void;
  onOpenLead: (lead: LeadDTO) => void;
}) {
  const queryClient = useQueryClient();
  const [csvText, setCsvText] = useState(
    'Name,Phone,Email,City,State,Region,Product Interest,Address\nGurpreet Dairy Farm,9814001122,gurpreet@dairy.in,Ludhiana,Punjab,North,50 Kg Holstein Xtra Milk Feed,Village Gill Road',
  );
  const [selectedTelecallerId, setSelectedTelecallerId] = useState('');
  const [autoAssignTelecallers, setAutoAssignTelecallers] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const telecallers = useMemo(
    () => salesTeam.filter((s) => s.roleCode === 'TELECALLER' || s.teamCategory === 'TELECALLER'),
    [salesTeam],
  );

  const importedLeads = useMemo(
    () => leads.filter((l) => l.medium === 'BULK_IMPORT' || l.source === 'BULK_IMPORT'),
    [leads],
  );

  const parsedPreviewCount = useMemo(() => {
    const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) return 0;
    return lines[0].toLowerCase().startsWith('name') ? Math.max(0, lines.length - 1) : lines.length;
  }, [csvText]);

  const importMutation = useMutation({
    mutationFn: () => {
      const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const dataLines = lines[0]?.toLowerCase().startsWith('name') ? lines.slice(1) : lines;
      const rows = dataLines.map((line) => {
        const [name, phone, email, city, state, region, productInterest, address] = line
          .split(',')
          .map((c) => c.trim());
        return { name, phone, email, city, state, region, productInterest, address };
      });
      return adminApiClient.crm.bulkImportLeads(
        rows,
        autoAssignTelecallers && !selectedTelecallerId,
        selectedTelecallerId || undefined,
      );
    },
    onSuccess: (res) => {
      setFeedback({
        type: 'success',
        text: `Imported ${res.data.createdCount} lead(s) (${res.data.assignedCount} assigned to Telecaller, ${res.data.skippedCount} duplicate/invalid skipped).`,
      });
      queryClient.invalidateQueries({ queryKey: ['admin-leads'] });
      queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['crm-tasks'] });
    },
    onError: (err: Error) => setFeedback({ type: 'error', text: err.message }),
  });

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setCsvText(reader.result);
    };
    reader.readAsText(file);
  };

  const cols = useMemo(() => buildMediumLeadColumns(onOpenTask, onOpenLead), [onOpenTask, onOpenLead]);

  return (
    <div className="flex flex-1 flex-col space-y-5">
      <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE9D8] pb-3 dark:border-[#242E38]">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
              <FileSpreadsheet className="h-4 w-4 text-[#A57C36]" /> Bulk CSV / Excel Lead Import
            </h2>
            <p className="text-[11px] text-gray-500 dark:text-slate-400">
              Upload or paste multiple leads cleanly. Each lead receives a unique Lead ID and a single unique Telecaller Task.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                downloadCsvExport(
                  'holstein-leads-sample-template.csv',
                  [
                    { header: 'Name', accessor: (r) => r.name },
                    { header: 'Phone', accessor: (r) => r.phone },
                    { header: 'Email', accessor: (r) => r.email },
                    { header: 'City', accessor: (r) => r.city },
                    { header: 'State', accessor: (r) => r.state },
                    { header: 'Region', accessor: (r) => r.region },
                    { header: 'Product Interest', accessor: (r) => r.productInterest },
                    { header: 'Address', accessor: (r) => r.address },
                  ],
                  [
                    {
                      name: 'Sample Dairy Farm',
                      phone: '9814002211',
                      email: 'sample@dairy.in',
                      city: 'Ludhiana',
                      state: 'Punjab',
                      region: 'North',
                      productInterest: '50 Kg Holstein Xtra Milk Cattle Feed',
                      address: 'Gill Road, Ludhiana',
                    },
                  ],
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 font-bold text-gray-800 dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" /> Download Sample CSV
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#C89F4E] bg-[#FDF3DB] px-3 py-2 font-bold text-[#8F6828] dark:bg-[#2A2213] dark:text-[#E5C17B]">
              <Upload className="h-3.5 w-3.5" /> Upload CSV File
              <input type="file" accept=".csv,.txt" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>
        </div>

        {feedback && (
          <div
            className={`mb-3 rounded-xl border px-3.5 py-2 font-semibold ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <p className="mb-1.5 text-[11px] font-medium text-gray-500 dark:text-slate-400">
          Columns: <code>Name,Phone,Email,City,State,Region,Product Interest,Address</code> ({parsedPreviewCount} lead rows detected)
        </p>
        <textarea
          rows={5}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          className="w-full rounded-xl border border-[#E6DEC8] p-3 font-mono text-[11px]"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedTelecallerId}
              onChange={(e) => setSelectedTelecallerId(e.target.value)}
              className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 font-semibold"
            >
              <option value="">Keep in New Stage (or Auto-Assign below)</option>
              {telecallers.map((t) => (
                <option key={t.userId} value={t.userId}>
                  Assign all to Telecaller: {t.name}
                </option>
              ))}
            </select>
            {!selectedTelecallerId && (
              <label className="inline-flex cursor-pointer items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={autoAssignTelecallers}
                  onChange={(e) => setAutoAssignTelecallers(e.target.checked)}
                />
                Distribute evenly across active Telecallers
              </label>
            )}
          </div>
          <button
            type="button"
            disabled={importMutation.isPending || parsedPreviewCount === 0}
            onClick={() => importMutation.mutate()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5B32] px-5 py-2.5 font-bold text-white disabled:opacity-40"
          >
            <Upload className="h-3.5 w-3.5" />
            {importMutation.isPending ? 'Importing...' : `Import ${parsedPreviewCount} Lead(s)`}
          </button>
        </div>
      </div>

      <DataTable
        columns={cols}
        data={importedLeads}
        enableColumnFilters
        searchPlaceholder="Search imported leads..."
      />
    </div>
  );
}

export function ThirdPartyIntegrationsTab({
  leads,
  salesTeam,
  onOpenTask,
  onOpenLead,
}: {
  leads: LeadDTO[];
  salesTeam: SalesmanDTO[];
  onOpenTask: (leadId: string) => void;
  onOpenLead: (lead: LeadDTO) => void;
}) {
  const queryClient = useQueryClient();
  const [ingestForm, setIngestForm] = useState({
    source: 'INDIAMART',
    name: '',
    phone: '',
    email: '',
    productInterest: '50 Kg Holstein Xtra Milk Feed',
    city: '',
    state: '',
    assignedToId: '',
  });
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: integrations } = useQuery({
    queryKey: ['crm-integrations'],
    queryFn: async () => (await adminApiClient.crm.getThirdPartyIntegrations()).data,
  });

  const telecallers = useMemo(
    () => salesTeam.filter((s) => s.roleCode === 'TELECALLER' || s.teamCategory === 'TELECALLER'),
    [salesTeam],
  );

  const thirdPartyLeads = useMemo(
    () =>
      leads.filter(
        (l) =>
          l.medium === 'THIRD_PARTY' ||
          ['INDIAMART', 'TRADEINDIA', 'JUSTDIAL', 'META_ADS', 'GOOGLE_ADS', 'THIRD_PARTY_API'].includes(
            String(l.source).toUpperCase(),
          ),
      ),
    [leads],
  );

  const ingestMutation = useMutation({
    mutationFn: () =>
      adminApiClient.crm.ingestThirdPartyLead({
        ...ingestForm,
        phone: normalizeIndianPhone(ingestForm.phone),
        assignedToId: ingestForm.assignedToId || undefined,
      }),
    onSuccess: (res) => {
      setFeedback(
        `Third-party lead ${res.data.leadNumber} received from ${formatLabel(res.data.source)} and added to New leads.`,
      );
      setIngestForm({
        ...ingestForm,
        name: '',
        phone: '',
        email: '',
        city: '',
        state: '',
      });
      queryClient.invalidateQueries({ queryKey: ['admin-leads'] });
      queryClient.invalidateQueries({ queryKey: ['crm-integrations'] });
      queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['crm-tasks'] });
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const cols = useMemo(() => buildMediumLeadColumns(onOpenTask, onOpenLead), [onOpenTask, onOpenLead]);

  return (
    <div className="flex flex-1 flex-col space-y-5">
      <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE9D8] pb-3 dark:border-[#242E38]">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
              <Plug className="h-4 w-4 text-[#1D4ED8]" /> Third-Party Lead Integrations
            </h2>
            <p className="text-[11px] text-gray-500 dark:text-slate-400">
              Connect IndiaMART, TradeIndia, Meta Lead Ads, Google Ads &amp; JustDial APIs. Incoming leads enter <strong>New</strong> stage automatically.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-3 py-1 text-[11px] font-bold text-blue-800 dark:bg-blue-500/20 dark:text-blue-200">
            <Webhook className="h-3.5 w-3.5" /> {thirdPartyLeads.length} Third-Party Lead(s)
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {(integrations?.providers || []).map((p) => (
            <div
              key={p.key}
              className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] p-4 dark:border-[#2D3844] dark:bg-[#192028]"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-gray-900 dark:text-white">{p.name}</div>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200">
                  {p.leadCount} Leads
                </span>
              </div>
              <div className="mt-1 text-[11px] text-gray-600 dark:text-slate-300">{p.description}</div>
              <div className="mt-2.5 rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1.5 font-mono text-[10px] text-gray-700 dark:border-[#2D3844] dark:bg-[#141A20] dark:text-slate-300">
                POST {p.webhookPath} ({p.key})
              </div>
            </div>
          ))}
        </div>

        {/* Test / Manual Webhook Lead Ingest */}
        <div className="mt-5 rounded-xl border border-[#EFE9D8] bg-[#FAF8F3] p-4 dark:border-[#242E38] dark:bg-[#192028]">
          <h3 className="mb-2.5 text-xs font-bold text-gray-900 dark:text-white">
            Capture / Test Third-Party Portal Lead
          </h3>
          {feedback && (
            <div className="mb-3 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 font-semibold text-blue-800">
              {feedback}
            </div>
          )}
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <select
              value={ingestForm.source}
              onChange={(e) => setIngestForm({ ...ingestForm, source: e.target.value })}
              className="rounded-xl border border-[#E6DEC8] bg-white px-3 py-2"
            >
              {['INDIAMART', 'TRADEINDIA', 'META_ADS', 'GOOGLE_ADS', 'JUSTDIAL', 'THIRD_PARTY_API'].map(
                (src) => (
                  <option key={src} value={src}>
                    {formatLabel(src)}
                  </option>
                ),
              )}
            </select>
            <input placeholder="Lead Name *" value={ingestForm.name} onChange={(e) => setIngestForm({ ...ingestForm, name: e.target.value })} className="rounded-xl border border-[#E6DEC8] bg-white px-3 py-2" />
            <input placeholder="Mobile Number *" value={ingestForm.phone} onChange={(e) => setIngestForm({ ...ingestForm, phone: e.target.value })} className="rounded-xl border border-[#E6DEC8] bg-white px-3 py-2" />
            <input placeholder="Product Requirement" value={ingestForm.productInterest} onChange={(e) => setIngestForm({ ...ingestForm, productInterest: e.target.value })} className="rounded-xl border border-[#E6DEC8] bg-white px-3 py-2" />
            <input placeholder="City" value={ingestForm.city} onChange={(e) => setIngestForm({ ...ingestForm, city: e.target.value })} className="rounded-xl border border-[#E6DEC8] bg-white px-3 py-2" />
            <input placeholder="State" value={ingestForm.state} onChange={(e) => setIngestForm({ ...ingestForm, state: e.target.value })} className="rounded-xl border border-[#E6DEC8] bg-white px-3 py-2" />
            <select value={ingestForm.assignedToId} onChange={(e) => setIngestForm({ ...ingestForm, assignedToId: e.target.value })} className="rounded-xl border border-[#E6DEC8] bg-white px-3 py-2">
              <option value="">Leave in New Stage</option>
              {telecallers.map((t) => (
                <option key={t.userId} value={t.userId}>
                  Telecaller: {t.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!ingestForm.name.trim() || !ingestForm.phone.trim() || ingestMutation.isPending}
              onClick={() => ingestMutation.mutate()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 py-2 font-bold text-white disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
              {ingestMutation.isPending ? 'Receiving...' : 'Receive Portal Lead'}
            </button>
          </div>
        </div>
      </div>

      <DataTable
        columns={cols}
        data={thirdPartyLeads}
        enableColumnFilters
        searchPlaceholder="Search third-party portal leads..."
      />
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import { Download } from 'lucide-react';
import { LEAD_STAGES } from '@holstein/constants';
import type { CustomerDTO, DealerDTO, EnquiryDTO, LeadDTO } from '@holstein/shared-types';
import { formatCurrency, formatDate } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';
import { DataTable } from '@/components/DataTable';
import { downloadCsvExport } from '@/lib/exportCsv';

export default function AdminCrmPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'DEALERS' | 'CUSTOMERS' | 'LEADS' | 'ENQUIRIES'>('DEALERS');

  const [customerStatusFilter, setCustomerStatusFilter] = useState('');
  const [customerStartDate, setCustomerStartDate] = useState('');
  const [customerEndDate, setCustomerEndDate] = useState('');
  const [dealerStatusFilter, setDealerStatusFilter] = useState('');
  const [leadStageFilter, setLeadStageFilter] = useState('');

  const { data: dealers = [] } = useQuery({
    queryKey: ['admin-dealers', dealerStatusFilter],
    queryFn: async () =>
      (await adminApiClient.erp.getDealers({ limit: 200, status: dealerStatusFilter || undefined })).data,
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['admin-customers', customerStatusFilter, customerStartDate, customerEndDate],
    queryFn: async () =>
      (
        await adminApiClient.erp.getCustomers({
          limit: 200,
          status: customerStatusFilter || undefined,
          startDate: customerStartDate || undefined,
          endDate: customerEndDate || undefined,
        })
      ).data,
  });

  const { data: leads = [] } = useQuery({
    queryKey: ['admin-leads', leadStageFilter],
    queryFn: async () =>
      (await adminApiClient.erp.getLeads({ limit: 200, stage: leadStageFilter || undefined })).data,
  });

  const { data: enquiries = [] } = useQuery({
    queryKey: ['admin-enquiries'],
    queryFn: async () => (await adminApiClient.erp.getEnquiries({ limit: 200 })).data,
  });

  const updateDealerStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      adminApiClient.erp.updateDealerStatus(id, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-dealers'] }),
  });

  const updateLeadStage = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: string }) =>
      adminApiClient.erp.updateLead(id, { stage }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-leads'] }),
  });

  const dealerColumns: ColumnDef<DealerDTO>[] = [
    {
      accessorKey: 'businessName',
      header: 'Business / Partner',
      cell: ({ row }) => (
        <div>
          <div className="font-bold text-gray-900 dark:text-white">{row.original.businessName}</div>
          <div className="text-[10px] text-gray-500">{row.original.contactPerson}</div>
        </div>
      ),
    },
    {
      accessorKey: 'city',
      header: 'Location',
      cell: ({ row }) => `${row.original.city}, ${row.original.state}`,
    },
    { accessorKey: 'phone', header: 'Phone' },
    {
      accessorKey: 'creditLimit',
      header: 'Credit Limit',
      cell: ({ row }) => <strong>{formatCurrency(row.original.creditLimit)}</strong>,
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <select
          aria-label={`Dealer status for ${row.original.businessName}`}
          value={row.original.status}
          onChange={(e) => updateDealerStatus.mutate({ id: row.original._id, status: e.target.value })}
          className="rounded-lg border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-1 text-[11px] font-semibold"
        >
          {['PENDING', 'APPROVED', 'SUSPENDED', 'REJECTED'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      ),
    },
  ];

  const customerColumns: ColumnDef<CustomerDTO>[] = [
    {
      accessorKey: 'name',
      header: 'Customer',
      cell: ({ row }) => (
        <div>
          <div className="font-bold text-gray-900 dark:text-white">{row.original.name}</div>
          {row.original.username && <div className="text-[10px] text-[#A57C36]">@{row.original.username}</div>}
        </div>
      ),
    },
    { accessorKey: 'email', header: 'Email' },
    { accessorKey: 'phone', header: 'Mobile' },
    {
      accessorKey: 'totalOrders',
      header: 'Orders',
      cell: ({ row }) => <strong>{row.original.totalOrders ?? 0}</strong>,
    },
    {
      accessorKey: 'totalSpent',
      header: 'Total Spent',
      cell: ({ row }) => <strong>{formatCurrency(row.original.totalSpent ?? 0)}</strong>,
    },
    {
      accessorKey: 'createdAt',
      header: 'Joined',
      cell: ({ row }) => formatDate(row.original.createdAt),
    },
  ];

  const leadColumns: ColumnDef<LeadDTO>[] = [
    {
      accessorKey: 'name',
      header: 'Lead / Dairy Prospect',
      cell: ({ row }) => (
        <div>
          <div className="font-bold text-gray-900 dark:text-white">{row.original.name}</div>
          <div className="text-[10px] text-gray-500">{row.original.farmOrBusinessName || 'Dairy Prospect'}</div>
        </div>
      ),
    },
    { accessorKey: 'phone', header: 'Phone' },
    {
      accessorKey: 'city',
      header: 'City / State',
      cell: ({ row }) => `${row.original.city || '—'}, ${row.original.state || '—'}`,
    },
    { accessorKey: 'source', header: 'Source' },
    {
      accessorKey: 'stage',
      header: 'Stage',
      cell: ({ row }) => (
        <select
          aria-label={`Lead stage for ${row.original.name}`}
          value={row.original.stage}
          onChange={(e) => updateLeadStage.mutate({ id: row.original._id, stage: e.target.value })}
          className="rounded-lg border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-1 text-[11px] font-semibold"
        >
          {LEAD_STAGES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      ),
    },
  ];

  const enquiryColumns: ColumnDef<EnquiryDTO>[] = [
    { accessorKey: 'type', header: 'Type' },
    {
      accessorKey: 'name',
      header: 'Sender',
      cell: ({ row }) => (
        <div>
          <div className="font-bold text-gray-900 dark:text-white">{row.original.name}</div>
          <div className="text-[10px] text-gray-500">{row.original.email} • {row.original.phone}</div>
        </div>
      ),
    },
    { accessorKey: 'message', header: 'Message' },
    { accessorKey: 'status', header: 'Status' },
    {
      accessorKey: 'createdAt',
      header: 'Received',
      cell: ({ row }) => formatDate(row.original.createdAt, true),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          CRM, Dealers, Customers &amp; Enquiries
        </h1>
        <p className="text-xs text-gray-600 dark:text-slate-400">
          Structured, searchable &amp; filterable records across dealers, registered customers, leads, and enquiries.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'DEALERS', label: `Dealers (${dealers.length})` },
          { id: 'CUSTOMERS', label: `Customers (${customers.length})` },
          { id: 'LEADS', label: `Sales Leads (${leads.length})` },
          { id: 'ENQUIRIES', label: `Enquiries (${enquiries.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
              tab === t.id
                ? 'bg-[#A57C36] text-white'
                : 'border border-[#E6DEC8] bg-white text-gray-700 hover:bg-[#FAF8F3] dark:border-[#242E38] dark:bg-[#141A20] dark:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'DEALERS' && (
        <DataTable
          columns={dealerColumns}
          data={dealers}
          searchPlaceholder="Search business, city or phone..."
          toolbar={
            <select
              aria-label="Filter Dealer Status"
              value={dealerStatusFilter}
              onChange={(e) => setDealerStatusFilter(e.target.value)}
              className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-2 text-xs font-semibold"
            >
              <option value="">All Statuses</option>
              {['PENDING', 'APPROVED', 'SUSPENDED', 'REJECTED'].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          }
        />
      )}

      {tab === 'CUSTOMERS' && (
        <DataTable
          columns={customerColumns}
          data={customers}
          searchPlaceholder="Search name, @username, email or mobile..."
          toolbar={
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter Customer Status"
                value={customerStatusFilter}
                onChange={(e) => setCustomerStatusFilter(e.target.value)}
                className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-2 text-xs font-semibold"
              >
                <option value="">All Customers</option>
                <option value="ACTIVE">Active</option>
                <option value="VERIFIED">Email Verified</option>
                <option value="INACTIVE">Inactive</option>
              </select>
              <input
                type="date"
                aria-label="Joined From"
                value={customerStartDate}
                onChange={(e) => setCustomerStartDate(e.target.value)}
                className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-1.5 text-xs"
              />
              <input
                type="date"
                aria-label="Joined Until"
                value={customerEndDate}
                onChange={(e) => setCustomerEndDate(e.target.value)}
                className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() =>
                  downloadCsvExport(
                    `holstein-customers-${new Date().toISOString().slice(0, 10)}.csv`,
                    [
                      { header: 'Name', accessor: (c) => c.name },
                      { header: 'Username', accessor: (c) => c.username || '' },
                      { header: 'Email', accessor: (c) => c.email },
                      { header: 'Phone', accessor: (c) => c.phone },
                      { header: 'Orders', accessor: (c) => c.totalOrders ?? 0 },
                      { header: 'Total Spent (INR)', accessor: (c) => c.totalSpent ?? 0 },
                      { header: 'Joined Date', accessor: (c) => formatDate(c.createdAt) },
                    ],
                    customers,
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5B32] px-3 py-2 text-xs font-bold text-white"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
            </div>
          }
        />
      )}

      {tab === 'LEADS' && (
        <DataTable
          columns={leadColumns}
          data={leads}
          searchPlaceholder="Search lead name or city..."
          toolbar={
            <select
              aria-label="Filter Lead Stage"
              value={leadStageFilter}
              onChange={(e) => setLeadStageFilter(e.target.value)}
              className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-2 text-xs font-semibold"
            >
              <option value="">All Stages</option>
              {LEAD_STAGES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          }
        />
      )}

      {tab === 'ENQUIRIES' && (
        <DataTable
          columns={enquiryColumns}
          data={enquiries}
          searchPlaceholder="Search enquiries..."
        />
      )}
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import {
  Briefcase,
  CheckCircle2,
  Download,
  Eye,
  Plus,
  Route,
  Send,
  Shield,
  Target,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  CRM_TASK_STATUSES,
  CRM_TASK_TYPES,
  LEAD_PRIORITIES,
  ROLES,
} from '@holstein/constants';
import type {
  CrmPipelineStageDTO,
  CrmTaskDTO,
  CustomerDTO,
  DealerDTO,
  EmployeeDTO,
  EnquiryDTO,
  LeadDTO,
  SalesPlanDTO,
  SalesTargetDTO,
  SalesVisitDTO,
  SalesmanDTO,
} from '@holstein/shared-types';
import { formatCurrency, formatDate } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';
import { DataTable } from '@/components/DataTable';
import { downloadCsvExport } from '@/lib/exportCsv';
import { formatCodeLabel, formatLabel } from '@/lib/formatLabel';
import { LeadTaskFocusPanel } from '@/components/crm/LeadTaskFocusPanel';
import {
  assertOrThrow,
  isValidEmail,
  isValidIndianPhone,
  normalizeIndianPhone,
  validateCrmTaskForm,
  validateCustomerForm,
  validateSalesPlanForm,
  validateSalesTargetForm,
  validateSalesVisitForm,
} from '@/lib/validation';

export function CustomersTab({ salesTeam }: { salesTeam: SalesmanDTO[] }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [sub, setSub] = useState<'CUSTOMERS' | 'DEALERS' | 'ENQUIRIES'>('CUSTOMERS');
  const [customerStatus, setCustomerStatus] = useState('');
  const [dealerStatus, setDealerStatus] = useState('');
  const [showAddCustomer, setShowAddCustomer] = useState(false);

  const [form, setForm] = useState({
    name: '',
    companyName: '',
    phone: '',
    email: '',
    city: '',
    state: '',
    region: '',
    area: '',
    territory: '',
    customerType: 'DIRECT_FARM',
    assignedSalesmanId: '',
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['admin-customers', customerStatus],
    queryFn: async () =>
      (await adminApiClient.crm.getCustomers({ limit: 200, status: customerStatus || undefined })).data,
  });

  const { data: dealers = [] } = useQuery({
    queryKey: ['admin-dealers', dealerStatus],
    queryFn: async () =>
      (await adminApiClient.erp.getDealers({ limit: 200, status: dealerStatus || undefined })).data,
  });

  const { data: enquiries = [] } = useQuery({
    queryKey: ['admin-enquiries'],
    queryFn: async () => (await adminApiClient.erp.getEnquiries({ limit: 200 })).data,
  });

  const createCustomerMutation = useMutation({
    mutationFn: () => {
      validateCustomerForm({
        name: form.name,
        phone: form.phone,
        email: form.email,
        region: form.region,
        city: form.city || form.territory,
      });
      return adminApiClient.crm.createCustomer({
        ...form,
        name: form.name.trim(),
        phone: normalizeIndianPhone(form.phone),
        email: form.email.trim().toLowerCase(),
      });
    },
    onSuccess: () => {
      setShowAddCustomer(false);
      setForm({
        name: '',
        companyName: '',
        phone: '',
        email: '',
        city: '',
        state: '',
        region: '',
        area: '',
        territory: '',
        customerType: 'DIRECT_FARM',
        assignedSalesmanId: '',
      });
      queryClient.invalidateQueries({ queryKey: ['admin-customers'] });
      queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
    },
  });

  const deleteCustomerMutation = useMutation({
    mutationFn: (id: string) => adminApiClient.crm.deleteCustomer(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-customers'] });
      queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
    },
  });

  const updateDealerStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      adminApiClient.erp.updateDealerStatus(id, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-dealers'] }),
  });

  const customerCols: ColumnDef<CustomerDTO>[] = [
    {
      accessorKey: 'name',
      header: 'Customer / Company',
      cell: ({ row }) => (
        <div>
          <div className="font-bold text-gray-900 dark:text-white">
            {row.original.name}{' '}
            {row.original.customerCode && (
              <span className="text-[10px] text-[#A57C36]">({row.original.customerCode})</span>
            )}
          </div>
          <div className="text-[10px] text-gray-500">
            {formatLabel(row.original.companyName || row.original.customerType || 'Customer')}
          </div>
        </div>
      ),
    },
    { accessorKey: 'phone', header: 'Mobile' },
    { accessorKey: 'email', header: 'Email' },
    {
      accessorKey: 'region',
      header: 'Territory',
      cell: ({ row }) => [row.original.region, row.original.city].filter(Boolean).join(' • ') || '—',
    },
    {
      accessorKey: 'assignedSalesmanName',
      header: 'Salesman',
      cell: ({ row }) => row.original.assignedSalesmanName || 'Unassigned',
    },
    {
      accessorKey: 'totalSpent',
      header: 'Orders / Sales',
      cell: ({ row }) => (
        <div>
          <strong>{formatCurrency(row.original.totalSpent ?? 0)}</strong>
          <div className="text-[10px] text-gray-400">{row.original.totalOrders ?? 0} order(s)</div>
        </div>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => router.push(`/crm/customers/${row.original._id}`)}
            className="inline-flex items-center gap-1 rounded-lg bg-[#FDF3DB] px-2.5 py-1 text-[11px] font-bold text-[#8F6828] dark:bg-[#2A2213] dark:text-[#E5C17B]"
          >
            <Eye className="h-3.5 w-3.5" /> View Profile
          </button>
          <button
            type="button"
            disabled={deleteCustomerMutation.isPending}
            onClick={() => {
              if (
                window.confirm(
                  `Delete customer "${row.original.name}"? You can restore this customer within 30 days from Audit Logs.`,
                )
              ) {
                deleteCustomerMutation.mutate(row.original._id);
              }
            }}
            title="Delete customer (recoverable 30 days)"
            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
          >
            <Trash2 className="h-3 w-3" /> Delete
          </button>
        </div>
      ),
    },
  ];

  const dealerCols: ColumnDef<DealerDTO>[] = [
    { accessorKey: 'businessName', header: 'Dealer' },
    { accessorKey: 'contactPerson', header: 'Contact' },
    { accessorKey: 'phone', header: 'Phone' },
    { accessorKey: 'city', header: 'Location', cell: ({ row }) => `${row.original.city}, ${row.original.state}` },
    { accessorKey: 'creditLimit', header: 'Credit Limit', cell: ({ row }) => formatCurrency(row.original.creditLimit) },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <select
          value={row.original.status}
          onChange={(e) => updateDealerStatus.mutate({ id: row.original._id, status: e.target.value })}
          className="rounded-lg border border-[#E6DEC8] bg-[#FAF8F3] px-2 py-1 text-[11px] font-semibold"
        >
          {['PENDING', 'APPROVED', 'SUSPENDED', 'REJECTED'].map((s) => (
            <option key={s} value={s}>{formatLabel(s)}</option>
          ))}
        </select>
      ),
    },
  ];

  const enquiryCols: ColumnDef<EnquiryDTO>[] = [
    {
      accessorKey: 'type',
      header: 'Type',
      cell: ({ row }) => <span>{formatLabel(row.original.type)}</span>,
    },
    { accessorKey: 'name', header: 'Sender' },
    { accessorKey: 'phone', header: 'Phone' },
    { accessorKey: 'email', header: 'Email' },
    {
      accessorKey: 'companyOrFarm',
      header: 'Company / Farm',
      cell: ({ row }) => row.original.companyOrFarm || row.original.city || '—',
    },
    { accessorKey: 'message', header: 'Message' },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <span className="rounded-full bg-[#FDF3DB] px-2.5 py-0.5 text-[10px] font-bold text-[#8F6828] dark:bg-[#2A2213] dark:text-[#E5C17B]">
          {formatLabel(row.original.status)}
        </span>
      ),
    },
    { accessorKey: 'createdAt', header: 'Date', cell: ({ row }) => formatDate(row.original.createdAt) },
  ];

  return (
    <div className="flex flex-1 flex-col space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'CUSTOMERS', label: `CRM & Storefront Customers (${customers.length})` },
            { id: 'DEALERS', label: `Authorized Dealers (${dealers.length})` },
            { id: 'ENQUIRIES', label: `Website & App Enquiries (${enquiries.length})` },
          ].map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setSub(b.id as typeof sub)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                sub === b.id
                  ? 'bg-[#1E5B32] text-white shadow-xs'
                  : 'border border-[#E6DEC8] bg-white text-gray-700 hover:bg-[#FAF8F3] dark:border-[#242E38] dark:bg-[#141A20] dark:text-slate-200'
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>
        {sub === 'CUSTOMERS' && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                downloadCsvExport(
                  'holstein-customers.csv',
                  [
                    { header: 'Code', accessor: (c) => c.customerCode || '' },
                    { header: 'Name', accessor: (c) => c.name },
                    { header: 'Company', accessor: (c) => c.companyName || '' },
                    { header: 'Phone', accessor: (c) => c.phone },
                    { header: 'Email', accessor: (c) => c.email },
                    { header: 'Region', accessor: (c) => c.region || '' },
                    { header: 'Type', accessor: (c) => c.customerType || '' },
                    { header: 'Salesman', accessor: (c) => c.assignedSalesmanName || '' },
                    { header: 'Orders', accessor: (c) => c.totalOrders ?? 0 },
                    { header: 'Total Spent', accessor: (c) => c.totalSpent ?? 0 },
                  ],
                  customers,
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2 text-xs font-bold"
            >
              <Download className="h-3.5 w-3.5" /> Export Customers
            </button>
            <button
              type="button"
              onClick={() => setShowAddCustomer(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#A57C36] px-4 py-2 text-xs font-bold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Add Customer
            </button>
          </div>
        )}
      </div>

      {sub === 'CUSTOMERS' && (
        <DataTable
          columns={customerCols}
          data={customers}
          enableColumnFilters
          searchPlaceholder="Search customer name, code, mobile or region..."
          toolbar={
            <select
              value={customerStatus}
              onChange={(e) => setCustomerStatus(e.target.value)}
              className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-2 text-xs font-semibold"
            >
              <option value="">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="VERIFIED">Email Verified</option>
            </select>
          }
        />
      )}

      {sub === 'DEALERS' && (
        <DataTable
          columns={dealerCols}
          data={dealers}
          enableColumnFilters
          searchPlaceholder="Search dealers..."
          toolbar={
            <select
              value={dealerStatus}
              onChange={(e) => setDealerStatus(e.target.value)}
              className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-2 text-xs font-semibold"
            >
              <option value="">All</option>
              {['PENDING', 'APPROVED', 'SUSPENDED', 'REJECTED'].map((s) => (
                <option key={s} value={s}>{formatLabel(s)}</option>
              ))}
            </select>
          }
        />
      )}

      {sub === 'ENQUIRIES' && (
        <DataTable
          columns={enquiryCols}
          data={enquiries}
          enableColumnFilters
          searchPlaceholder="Search website/app enquiries..."
        />
      )}

      {/* Add Customer Modal */}
      {showAddCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-xl dark:border-[#242E38] dark:bg-[#141A20]">
            <div className="mb-3 flex items-center justify-between border-b border-[#EFE9D8] pb-2">
              <h3 className="text-base font-bold">Add CRM Customer</h3>
              <button type="button" onClick={() => setShowAddCustomer(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input placeholder="Customer Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <input placeholder="Company / Dairy Farm Name" value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <input placeholder="Mobile Number (10 digits) *" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <input placeholder="Email Address *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <input placeholder="Region (e.g. Punjab) *" value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <input placeholder="Territory / City *" value={form.territory} onChange={(e) => setForm({ ...form, territory: e.target.value, city: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <select value={form.customerType} onChange={(e) => setForm({ ...form, customerType: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2">
                {['DIRECT_FARM', 'DEALER', 'DISTRIBUTOR', 'RETAIL', 'INSTITUTIONAL'].map((t) => (
                  <option key={t} value={t}>{formatLabel(t)}</option>
                ))}
              </select>
              <select value={form.assignedSalesmanId} onChange={(e) => setForm({ ...form, assignedSalesmanId: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2">
                <option value="">Assign Salesman...</option>
                {salesTeam.map((s) => (
                  <option key={s.userId} value={s.userId}>{s.name}</option>
                ))}
              </select>
            </div>
            {createCustomerMutation.isError && (
              <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">
                {(createCustomerMutation.error as Error)?.message || 'Failed to add customer.'}
              </div>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setShowAddCustomer(false)} className="rounded-xl border border-[#E6DEC8] px-4 py-2 font-semibold">Cancel</button>
              <button
                type="button"
                disabled={createCustomerMutation.isPending}
                onClick={() => createCustomerMutation.mutate()}
                className="rounded-xl bg-[#1E5B32] px-4 py-2 font-bold text-white disabled:opacity-40"
              >
                {createCustomerMutation.isPending ? 'Saving...' : 'Save Customer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function SalesTeamTab({
  salesTeam,
  mode = 'FIELD_SALES',
}: {
  salesTeam: SalesmanDTO[];
  mode?: 'TELECALLER' | 'FIELD_SALES' | 'ALL';
}) {
  const queryClient = useQueryClient();
  const isTelecallerMode = mode === 'TELECALLER';
  const [showAdd, setShowAdd] = useState(false);
  const [linkMode, setLinkMode] = useState<'NEW' | 'EXISTING'>('NEW');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [form, setForm] = useState({
    existingEmployeeId: '',
    name: '',
    email: '',
    phone: '',
    password: 'Password@123',
    roleCode: (isTelecallerMode ? ROLES.TELECALLER : ROLES.SALESMAN) as string,
    managerId: '',
    teamName: isTelecallerMode ? 'Telecalling Team' : 'North India Field Sales',
    region: 'Punjab',
    area: '',
    territory: '',
    designation: isTelecallerMode ? 'Telecaller' : 'Sales Officer',
    crmAssignmentEligible: true,
  });

  const scopedList = React.useMemo(() => {
    if (mode === 'ALL') return salesTeam;
    if (isTelecallerMode) {
      return salesTeam.filter(
        (m) => m.roleCode === ROLES.TELECALLER || m.teamCategory === 'TELECALLER',
      );
    }
    return salesTeam.filter(
      (m) => m.roleCode !== ROLES.TELECALLER && m.teamCategory !== 'TELECALLER',
    );
  }, [salesTeam, mode, isTelecallerMode]);

  const { data: hrmEmployees = [] } = useQuery({
    queryKey: ['admin-hrm-employees'],
    queryFn: async () => (await adminApiClient.hrm.getEmployees()).data,
  });

  const saveSalesman = useMutation({
    mutationFn: () => {
      if (linkMode === 'EXISTING') {
        assertOrThrow(Boolean(form.existingEmployeeId), 'Please select an existing HRM employee.');
        return adminApiClient.crm.upsertSalesman({
          existingEmployeeId: form.existingEmployeeId,
          roleCode: form.roleCode,
          managerId: form.managerId,
          teamName: form.teamName,
          region: form.region,
          area: form.area,
          territory: form.territory,
          designation: form.designation,
          crmAssignmentEligible: form.crmAssignmentEligible,
        });
      }
      assertOrThrow(form.name.trim().length >= 2, 'Salesman Full Name is required.');
      assertOrThrow(isValidEmail(form.email), 'Valid Salesman Email is required.');
      assertOrThrow(isValidIndianPhone(form.phone), 'Valid 10-digit Indian mobile number is required.');
      assertOrThrow((form.password || '').trim().length >= 8, 'Password must be at least 8 characters.');
      return adminApiClient.crm.upsertSalesman({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: normalizeIndianPhone(form.phone),
        password: form.password,
        roleCode: form.roleCode,
        managerId: form.managerId,
        teamName: form.teamName,
        region: form.region,
        area: form.area,
        territory: form.territory,
        designation: form.designation,
        crmAssignmentEligible: form.crmAssignmentEligible,
      });
    },
    onSuccess: () => {
      setShowAdd(false);
      setFeedback('Salesman linked with HRM Employee & ready for Round-Robin distribution.');
      queryClient.invalidateQueries({ queryKey: ['crm-sales-team'] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-employees'] });
    },
    onError: (e: Error) => setFeedback(e.message),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ userId, payload }: { userId: string; payload: Record<string, unknown> }) =>
      adminApiClient.crm.updateSalesman(userId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm-sales-team'] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-employees'] });
    },
  });

  const cols: ColumnDef<SalesmanDTO>[] = [
    {
      accessorKey: 'name',
      header: 'Salesman / Employee',
      cell: ({ row }) => (
        <div>
          <div className="font-bold text-gray-900 dark:text-white">{row.original.name}</div>
          <div className="text-[10px] text-gray-500">
            {formatCodeLabel(row.original.employeeCode, 'Unlinked')} • {row.original.email}
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'roleCode',
      header: 'Role & Team',
      cell: ({ row }) => (
        <div>
          <div className="font-semibold">{formatLabel(row.original.roleCode)}</div>
          <div className="text-[10px] text-gray-500">{row.original.teamName || 'Sales'}</div>
        </div>
      ),
    },
    {
      accessorKey: 'region',
      header: 'Region / Territory',
      cell: ({ row }) =>
        [row.original.region, row.original.area, row.original.territory].filter(Boolean).join(' • ') || 'All',
    },
    {
      accessorKey: 'assignedLeadsCount',
      header: 'Performance',
      cell: ({ row }) => (
        <div className="text-[11px]">
          <strong>{row.original.assignedLeadsCount}</strong> leads •{' '}
          <strong className="text-[#1E5B32]">{row.original.convertedLeadsCount}</strong> won •{' '}
          <span>{row.original.completedTasksCount} tasks</span>
        </div>
      ),
    },
    {
      accessorKey: 'crmAssignmentEligible',
      header: 'Auto-Assign Eligible',
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() =>
            toggleMutation.mutate({
              userId: row.original.userId,
              payload: { crmAssignmentEligible: !row.original.crmAssignmentEligible },
            })
          }
          className={`rounded-full px-3 py-1 text-[10px] font-bold ${
            row.original.crmAssignmentEligible
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
              : 'bg-gray-200 text-gray-700 dark:bg-slate-700 dark:text-slate-200'
          }`}
        >
          {row.original.crmAssignmentEligible ? 'Eligible' : 'Disabled'}
        </button>
      ),
    },
    {
      accessorKey: 'isActive',
      header: 'Account',
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() =>
            toggleMutation.mutate({
              userId: row.original.userId,
              payload: { isActive: !row.original.isActive },
            })
          }
          className={`rounded-full px-3 py-1 text-[10px] font-bold ${
            row.original.isActive
              ? 'bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300'
              : 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300'
          }`}
        >
          {row.original.isActive ? 'Active' : 'Deactivated'}
        </button>
      ),
    },
  ];

  return (
    <div className="flex flex-1 flex-col space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-gray-900 dark:text-white">
            {isTelecallerMode
              ? `Telecallers Team (${scopedList.length})`
              : `On-Field Sales Team (${scopedList.length})`}
          </h2>
          <p className="text-xs text-gray-500 dark:text-slate-400">
            {isTelecallerMode
              ? 'Telecallers receive fresh New leads from CRM Manager, follow up on calls, and confirm qualified leads for Field Sales.'
              : 'On-field Sales Managers and Salesmen receive confirmed leads from Telecallers and manage field visits & orders.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5B32] px-4 py-2 text-xs font-bold text-white"
        >
          <UserPlus className="h-4 w-4" />
          {isTelecallerMode ? 'Add / Link Telecaller' : 'Add / Link Field Salesman'}
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800">
          {feedback}
        </div>
      )}

      <DataTable
        columns={cols}
        data={scopedList}
        enableColumnFilters
        searchPlaceholder={isTelecallerMode ? 'Search telecallers...' : 'Search salesmen by name, email, territory...'}
      />

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-xl rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-xl dark:border-[#242E38] dark:bg-[#141A20]">
            <div className="mb-3 flex items-center justify-between border-b border-[#EFE9D8] pb-2">
              <h3 className="text-base font-bold">
                {isTelecallerMode ? 'Add or Link Telecaller' : 'Add or Link Field Salesman'}
              </h3>
              <button type="button" onClick={() => setShowAdd(false)}><X className="h-4 w-4" /></button>
            </div>
            <div className="mb-4 flex gap-2">
              <button
                type="button"
                onClick={() => setLinkMode('NEW')}
                className={`rounded-xl px-3 py-1.5 font-bold ${linkMode === 'NEW' ? 'bg-[#A57C36] text-white' : 'bg-[#FAF8F3] dark:bg-[#192028]'}`}
              >
                Create New {isTelecallerMode ? 'Telecaller' : 'Salesman'} + Employee
              </button>
              <button
                type="button"
                onClick={() => setLinkMode('EXISTING')}
                className={`rounded-xl px-3 py-1.5 font-bold ${linkMode === 'EXISTING' ? 'bg-[#A57C36] text-white' : 'bg-[#FAF8F3] dark:bg-[#192028]'}`}
              >
                Link Existing HRM Employee
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {linkMode === 'EXISTING' ? (
                <select
                  value={form.existingEmployeeId}
                  onChange={(e) => setForm({ ...form, existingEmployeeId: e.target.value })}
                  className="rounded-xl border border-[#E6DEC8] px-3 py-2 sm:col-span-2"
                >
                  <option value="">Select Existing HRM Employee...</option>
                  {hrmEmployees.map((emp: EmployeeDTO) => (
                    <option key={emp._id} value={emp._id}>
                      {formatCodeLabel(emp.employeeCode)} — {emp.fullName} ({emp.department})
                    </option>
                  ))}
                </select>
              ) : (
                <>
                  <input placeholder="Full Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
                  <input placeholder="Email *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
                  <input placeholder="Mobile Number *" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
                  <input placeholder="Initial Password *" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
                </>
              )}

              <select value={form.roleCode} onChange={(e) => setForm({ ...form, roleCode: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2">
                {(isTelecallerMode
                  ? [ROLES.TELECALLER]
                  : [ROLES.SALESMAN, ROLES.SALES_OFFICER, ROLES.TERRITORY_MANAGER, ROLES.AREA_MANAGER, ROLES.SALES_MANAGER, ROLES.REGIONAL_MANAGER, ROLES.NATIONAL_SALES_MANAGER]
                ).map((r) => (
                  <option key={r} value={r}>{formatLabel(r)}</option>
                ))}
              </select>
              <select value={form.managerId} onChange={(e) => setForm({ ...form, managerId: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2">
                <option value="">Reporting Manager...</option>
                {salesTeam.map((m) => (
                  <option key={m.userId} value={m.userId}>{m.name} ({formatLabel(m.roleCode)})</option>
                ))}
              </select>
              <input placeholder="Sales Team Name" value={form.teamName} onChange={(e) => setForm({ ...form, teamName: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <input placeholder="Region (e.g. Punjab)" value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <input placeholder="Area (e.g. Malwa)" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <input placeholder="Territory (e.g. Ludhiana)" value={form.territory} onChange={(e) => setForm({ ...form, territory: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
            </div>

            <label className="mt-3 inline-flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={form.crmAssignmentEligible}
                onChange={(e) => setForm({ ...form, crmAssignmentEligible: e.target.checked })}
              />
              Eligible for Automatic Round-Robin Lead Assignment
            </label>

            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setShowAdd(false)} className="rounded-xl border border-[#E6DEC8] px-4 py-2 font-semibold">Cancel</button>
              <button type="button" onClick={() => saveSalesman.mutate()} className="rounded-xl bg-[#1E5B32] px-4 py-2 font-bold text-white">
                Save Salesman
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function FieldSalesModuleTab({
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
  const [sub, setSub] = useState<'CONFIRMED_QUEUE' | 'FIELD_TEAM' | 'PLANS' | 'TARGETS'>('CONFIRMED_QUEUE');
  const [feedback, setFeedback] = useState<string | null>(null);

  const fieldSalesTeam = React.useMemo(
    () => salesTeam.filter((s) => s.roleCode !== ROLES.TELECALLER && s.teamCategory !== 'TELECALLER'),
    [salesTeam],
  );

  const fieldExecsOnly = React.useMemo(
    () =>
      fieldSalesTeam.filter((s) =>
        [
          ROLES.SALESMAN,
          ROLES.SALES_OFFICER,
          ROLES.TERRITORY_MANAGER,
          ROLES.AREA_MANAGER,
          ROLES.SALES_MANAGER,
        ].includes(s.roleCode as any),
      ),
    [fieldSalesTeam],
  );

  const confirmedLeads = React.useMemo(
    () =>
      leads.filter(
        (l) =>
          l.transferredToSales ||
          ['CONFIRMED', 'TRANSFERRED_TO_SALES', 'WON'].includes(String(l.stage)),
      ),
    [leads],
  );

  const assignFieldSalesman = useMutation({
    mutationFn: ({ leadId, fieldSalesId }: { leadId: string; fieldSalesId: string }) =>
      adminApiClient.crm.transferLeadToSales(leadId, { fieldSalesId }),
    onSuccess: (res) => {
      setFeedback(
        `Lead ${res.data.leadNumber || res.data.name} assigned to on-field salesman ${res.data.fieldSalesName || ''}.`,
      );
      queryClient.invalidateQueries({ queryKey: ['admin-leads'] });
      queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['crm-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['crm-sales-team'] });
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const confirmedCols: ColumnDef<LeadDTO>[] = [
    {
      accessorKey: 'leadNumber',
      header: 'Lead ID',
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => onOpenTask(row.original._id)}
          className="font-bold text-[#1D4ED8] hover:underline dark:text-blue-400"
        >
          {formatCodeLabel(row.original.leadNumber, `L${String(row.index + 1).padStart(3, '0')}`)}
        </button>
      ),
    },
    {
      accessorKey: 'name',
      header: 'Lead / Farm',
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => onOpenLead(row.original)}
          className="text-left font-bold text-gray-900 hover:underline dark:text-white"
        >
          {row.original.name}
          <div className="text-[10px] font-normal text-gray-500">
            {row.original.companyName || row.original.productInterest || 'Dairy Prospect'}
          </div>
        </button>
      ),
    },
    { accessorKey: 'phone', header: 'Mobile' },
    {
      accessorKey: 'telecallerName',
      header: 'Confirmed By (Telecaller)',
      cell: ({ row }) => (
        <span className="font-semibold text-[#A57C36]">
          {row.original.telecallerName || 'Telecaller'}
        </span>
      ),
    },
    {
      accessorKey: 'confirmedAt',
      header: 'Confirmed Date',
      cell: ({ row }) =>
        row.original.confirmedAt || row.original.successDate
          ? formatDate(row.original.confirmedAt || row.original.successDate!)
          : formatDate(row.original.updatedAt || row.original.createdAt),
    },
    {
      accessorKey: 'city',
      header: 'City / State',
      cell: ({ row }) => [row.original.city, row.original.state].filter(Boolean).join(', ') || '—',
    },
    {
      accessorKey: 'fieldSalesName',
      header: 'Assign Field Salesman',
      cell: ({ row }) => (
        <select
          aria-label={`Assign field salesman for ${row.original.name}`}
          value={row.original.fieldSalesId || ''}
          onChange={(e) => {
            if (!e.target.value) return;
            assignFieldSalesman.mutate({ leadId: row.original._id, fieldSalesId: e.target.value });
          }}
          className="rounded-lg border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-1.5 text-[11px] font-bold text-gray-900 dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-100"
        >
          <option value="">Select Field Salesman...</option>
          {(fieldExecsOnly.length > 0 ? fieldExecsOnly : fieldSalesTeam).map((s) => (
            <option key={s.userId} value={s.userId}>
              {s.name} ({s.territory || s.region || formatLabel(s.roleCode)})
            </option>
          ))}
        </select>
      ),
    },
    {
      accessorKey: 'stage',
      header: 'Sales Stage',
      cell: ({ row }) => (
        <span
          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
            row.original.fieldSalesId
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
              : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200'
          }`}
        >
          {formatLabel(row.original.stage)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
              <Briefcase className="h-4 w-4 text-[#1E5B32]" /> Field Sales Module (Confirmed Leads &amp; Salesmen)
            </h2>
            <p className="text-[11px] text-gray-500 dark:text-slate-400">
              Separate on-field module: Sales Manager assigns Telecaller-confirmed leads to Field Salesmen. CRM Manager can also monitor every field assignment.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'CONFIRMED_QUEUE', label: `Confirmed Leads (${confirmedLeads.length})`, icon: Send },
              { id: 'FIELD_TEAM', label: `Field Sales Team (${fieldSalesTeam.length})`, icon: Users },
              { id: 'PLANS', label: 'Beat Plans & Visits', icon: Route },
              { id: 'TARGETS', label: 'Sales Targets', icon: Target },
            ].map((b) => {
              const Icon = b.icon;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSub(b.id as typeof sub)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    sub === b.id
                      ? 'bg-[#1E5B32] text-white'
                      : 'border border-[#E6DEC8] bg-[#FAF8F3] text-gray-700 dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {b.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800">
          {feedback}
        </div>
      )}

      {sub === 'CONFIRMED_QUEUE' && (
        <DataTable
          columns={confirmedCols}
          data={confirmedLeads}
          enableColumnFilters
          searchPlaceholder="Filter confirmed leads, telecallers, field salesmen, cities..."
        />
      )}
      {sub === 'FIELD_TEAM' && <SalesTeamTab salesTeam={salesTeam} mode="FIELD_SALES" />}
      {sub === 'PLANS' && <PlansAndVisitsTab salesTeam={fieldSalesTeam} />}
      {sub === 'TARGETS' && <TargetsAndSettingsTab leads={confirmedLeads} salesTeam={fieldSalesTeam} />}
    </div>
  );
}

export function TasksTab({
  leads,
  salesTeam,
  stages = [],
  focusedLeadId,
  onClearFocus,
  onSelectLeadTask,
  onOpenLeadProfile,
}: {
  leads: LeadDTO[];
  salesTeam: SalesmanDTO[];
  stages?: CrmPipelineStageDTO[];
  focusedLeadId?: string | null;
  onClearFocus?: () => void;
  onSelectLeadTask?: (leadId: string) => void;
  onOpenLeadProfile?: (leadId: string) => void;
}) {
  const queryClient = useQueryClient();
  const [scope, setScope] = useState<'ALL' | 'LEAD' | 'CUSTOMER' | 'MY' | 'TEAM'>('ALL');
  const [statusFilter, setStatusFilter] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    taskType: 'FOLLOW_UP',
    relatedType: 'LEAD' as 'LEAD' | 'CUSTOMER' | 'GENERAL',
    leadId: '',
    assignedToId: '',
    priority: 'MEDIUM',
    dueDate: new Date().toISOString().slice(0, 10),
    dueTime: '11:00 AM',
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ['crm-tasks', scope, statusFilter],
    queryFn: async () =>
      (await adminApiClient.crm.getTasks({ scope, status: statusFilter || undefined })).data,
  });

  const createTaskMutation = useMutation({
    mutationFn: () => {
      validateCrmTaskForm({ title: form.title, dueDate: form.dueDate });
      return adminApiClient.crm.createTask({ ...form, title: form.title.trim() });
    },
    onSuccess: () => {
      setShowCreate(false);
      setForm({ ...form, title: '', description: '' });
      queryClient.invalidateQueries({ queryKey: ['crm-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
    },
  });

  const updateTaskMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      adminApiClient.crm.updateTask(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
    },
  });

  const cols: ColumnDef<CrmTaskDTO>[] = [
    {
      accessorKey: 'taskNumber',
      header: 'Task ID & Title',
      cell: ({ row }) => (
        <div>
          <div className="font-bold text-[#A57C36]">{row.original.taskNumber}</div>
          <div className="text-[11px] font-semibold text-gray-900 dark:text-white">{row.original.title}</div>
        </div>
      ),
    },
    {
      accessorKey: 'leadNumber',
      header: 'Lead ID',
      cell: ({ row }) =>
        row.original.leadId ? (
          <button
            type="button"
            onClick={() => onSelectLeadTask?.(row.original.leadId!)}
            className="font-bold text-[#1D4ED8] hover:underline dark:text-blue-400"
          >
            {row.original.leadNumber || 'View Lead Task'}
          </button>
        ) : (
          <span className="text-gray-400">—</span>
        ),
    },
    {
      accessorKey: 'priority',
      header: 'Priority',
      cell: ({ row }) => <span>{formatLabel(row.original.priority)}</span>,
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <select
          value={row.original.status}
          onChange={(e) => updateTaskMutation.mutate({ id: row.original._id, status: e.target.value })}
          className={`rounded-lg border px-2 py-1 text-[11px] font-bold ${
            row.original.status === 'OVERDUE'
              ? 'border-red-300 bg-red-50 text-red-700'
              : row.original.status === 'COMPLETED'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                : 'border-[#E6DEC8] bg-[#FAF8F3]'
          }`}
        >
          {CRM_TASK_STATUSES.map((s) => (
            <option key={s} value={s}>{formatLabel(s)}</option>
          ))}
        </select>
      ),
    },
    {
      accessorKey: 'taskType',
      header: 'Type',
      cell: ({ row }) => <span>{formatLabel(row.original.taskType)}</span>,
    },
    {
      accessorKey: 'leadName',
      header: 'Related Lead / Customer',
      cell: ({ row }) =>
        row.original.leadName
          ? `${row.original.leadNumber || ''} ${row.original.leadName}`
          : row.original.customerName || 'General',
    },
    { accessorKey: 'assignedToName', header: 'Assigned To' },
    {
      accessorKey: 'dueDate',
      header: 'Due Date',
      cell: ({ row }) => `${formatDate(row.original.dueDate)} ${row.original.dueTime || ''}`,
    },
    {
      accessorKey: 'remarks',
      header: 'Follow-Up Notes',
      cell: ({ row }) => row.original.remarks || '—',
    },
  ];

  return (
    <div className="flex flex-1 flex-col space-y-4">
      {focusedLeadId && (
        <LeadTaskFocusPanel
          leadId={focusedLeadId}
          stages={stages}
          salesTeam={salesTeam}
          onClose={() => onClearFocus?.()}
          onOpenLeadProfile={onOpenLeadProfile}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'ALL', label: 'All Tasks' },
            { id: 'LEAD', label: 'Unique Lead Tasks' },
            { id: 'CUSTOMER', label: 'Customer Tasks' },
            { id: 'MY', label: 'My Tasks' },
            { id: 'TEAM', label: 'Team Tasks' },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setScope(s.id as typeof scope)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                scope === s.id
                  ? 'bg-[#A57C36] text-white'
                  : 'border border-[#E6DEC8] bg-white text-gray-700 dark:border-[#242E38] dark:bg-[#141A20] dark:text-slate-200'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5B32] px-4 py-2 text-xs font-bold text-white"
        >
          <Plus className="h-3.5 w-3.5" /> Create / Update Task
        </button>
      </div>

      <DataTable
        columns={cols}
        data={tasks}
        enableColumnFilters
        searchPlaceholder="Search task ID, lead ID, title or follow-up remarks..."
        toolbar={
          <div className="flex flex-wrap gap-2">
            {['', 'PENDING', 'IN_PROGRESS', 'OVERDUE', 'COMPLETED'].map((st) => (
              <button
                key={st || 'ALL_ST'}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                  statusFilter === st ? 'bg-[#1E5B32] text-white' : 'bg-[#FAF8F3] text-gray-600'
                }`}
              >
                {st ? formatLabel(st) : 'All Statuses'}
              </button>
            ))}
          </div>
        }
      />

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-xl dark:border-[#242E38] dark:bg-[#141A20]">
            <div className="mb-3 flex items-center justify-between border-b border-[#EFE9D8] pb-2">
              <h3 className="text-base font-bold">Schedule CRM Task</h3>
              <button type="button" onClick={() => setShowCreate(false)}><X className="h-4 w-4" /></button>
            </div>
            <div className="grid gap-3">
              <input placeholder="Task Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              <div className="grid grid-cols-2 gap-3">
                <select value={form.taskType} onChange={(e) => setForm({ ...form, taskType: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2">
                  {CRM_TASK_TYPES.map((t) => <option key={t} value={t}>{formatLabel(t)}</option>)}
                </select>
                <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2">
                  {LEAD_PRIORITIES.map((p) => <option key={p} value={p}>{formatLabel(p)}</option>)}
                </select>
              </div>
              <select value={form.leadId} onChange={(e) => setForm({ ...form, leadId: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2">
                <option value="">Link Lead (Optional)...</option>
                {leads.map((l) => <option key={l._id} value={l._id}>{l.leadNumber} — {l.name}</option>)}
              </select>
              <select value={form.assignedToId} onChange={(e) => setForm({ ...form, assignedToId: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2">
                <option value="">Assign To (defaults to self)...</option>
                {salesTeam.map((s) => <option key={s.userId} value={s.userId}>{s.name}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
                <input value={form.dueTime} onChange={(e) => setForm({ ...form, dueTime: e.target.value })} placeholder="Time e.g. 02:30 PM" className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              </div>
              <textarea rows={2} placeholder="Remarks / Agenda" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              {createTaskMutation.isError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">
                  {(createTaskMutation.error as Error)?.message || 'Failed to schedule task.'}
                </div>
              )}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setShowCreate(false)} className="rounded-xl border border-[#E6DEC8] px-4 py-2 font-semibold">Cancel</button>
              <button type="button" disabled={createTaskMutation.isPending} onClick={() => createTaskMutation.mutate()} className="rounded-xl bg-[#1E5B32] px-4 py-2 font-bold text-white disabled:opacity-40">
                {createTaskMutation.isPending ? 'Saving...' : 'Save Task'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function PlansAndVisitsTab({ salesTeam }: { salesTeam: SalesmanDTO[] }) {
  const queryClient = useQueryClient();
  const [planForm, setPlanForm] = useState({
    title: '',
    planType: 'DAILY' as 'DAILY' | 'WEEKLY',
    planDate: new Date().toISOString().slice(0, 10),
    salesmanId: '',
    region: '',
    territory: '',
    targetName: '',
    location: '',
  });
  const [visitForm, setVisitForm] = useState({
    customerName: '',
    location: '',
    purpose: 'Feed Nutrition Consultation',
    outcome: '',
  });

  const { data: plans = [] } = useQuery({
    queryKey: ['crm-plans'],
    queryFn: async () => (await adminApiClient.crm.getPlans()).data,
  });

  const { data: visits = [] } = useQuery({
    queryKey: ['crm-visits'],
    queryFn: async () => (await adminApiClient.crm.getVisits()).data,
  });

  const createPlan = useMutation({
    mutationFn: () => {
      validateSalesPlanForm({
        title: planForm.title,
        planDate: planForm.planDate,
        targetName: planForm.targetName,
        location: planForm.location,
      });
      return adminApiClient.crm.createPlan({
        title: planForm.title.trim(),
        planType: planForm.planType,
        planDate: planForm.planDate,
        salesmanId: planForm.salesmanId || undefined,
        region: planForm.region,
        territory: planForm.territory,
        items: [
          {
            kind: 'CUSTOMER_VISIT',
            targetName: planForm.targetName.trim(),
            location: planForm.location.trim(),
            completed: false,
          },
        ],
      });
    },
    onSuccess: () => {
      setPlanForm({ ...planForm, title: '', targetName: '' });
      queryClient.invalidateQueries({ queryKey: ['crm-plans'] });
    },
  });

  const togglePlanItem = useMutation({
    mutationFn: ({ plan, idx }: { plan: SalesPlanDTO; idx: number }) => {
      const nextItems = (plan.items || []).map((it, i) =>
        i === idx ? { ...it, completed: !it.completed } : it,
      );
      return adminApiClient.crm.updatePlan(plan._id, { items: nextItems });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['crm-plans'] }),
  });

  const createVisit = useMutation({
    mutationFn: () => {
      validateSalesVisitForm(visitForm);
      return adminApiClient.crm.createVisit({
        ...visitForm,
        customerName: visitForm.customerName.trim(),
        location: visitForm.location.trim(),
        purpose: visitForm.purpose.trim(),
        outcome: visitForm.outcome.trim(),
        status: 'COMPLETED',
      });
    },
    onSuccess: () => {
      setVisitForm({ customerName: '', location: '', purpose: 'Feed Nutrition Consultation', outcome: '' });
      queryClient.invalidateQueries({ queryKey: ['crm-visits'] });
      queryClient.invalidateQueries({ queryKey: ['crm-dashboard'] });
    },
  });

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Beat Plans / Daily Sales Plans */}
      <div className="space-y-4 rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs dark:border-[#242E38] dark:bg-[#141A20]">
        <h3 className="text-sm font-bold">Beat Plans &amp; Daily/Weekly Sales Plans</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          <input placeholder="Plan Title * (e.g. Ludhiana Dairy Route)" value={planForm.title} onChange={(e) => setPlanForm({ ...planForm, title: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2 sm:col-span-2" />
          <input type="date" value={planForm.planDate} onChange={(e) => setPlanForm({ ...planForm, planDate: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
          <select value={planForm.salesmanId} onChange={(e) => setPlanForm({ ...planForm, salesmanId: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2">
            <option value="">Salesman (Self)...</option>
            {salesTeam.map((s) => <option key={s.userId} value={s.userId}>{s.name}</option>)}
          </select>
          <input placeholder="First Planned Stop / Farm *" value={planForm.targetName} onChange={(e) => setPlanForm({ ...planForm, targetName: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
          <input placeholder="Territory / Village *" value={planForm.location} onChange={(e) => setFormLocation(e.target.value)} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
          {createPlan.isError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700 sm:col-span-2">
              {(createPlan.error as Error)?.message || 'Failed to create sales plan.'}
            </div>
          )}
          <button
            type="button"
            disabled={createPlan.isPending}
            onClick={() => createPlan.mutate()}
            className="rounded-xl bg-[#A57C36] px-4 py-2 font-bold text-white disabled:opacity-40 sm:col-span-2"
          >
            {createPlan.isPending ? 'Creating...' : '+ Create Sales Plan'}
          </button>
        </div>

        <div className="space-y-3 pt-2">
          {plans.map((p) => (
            <div key={p._id} className="rounded-xl border border-[#EFE9D8] bg-[#FAF8F3]/60 p-3.5 dark:border-[#242E38] dark:bg-[#192028]">
              <div className="flex justify-between font-bold">
                <span>{p.planNumber} — {p.title}</span>
                <span className="text-[#1E5B32]">
                  {p.completedVisitsCount}/{p.plannedVisitsCount} completed
                </span>
              </div>
              <div className="mt-0.5 text-[11px] text-gray-500">
                {formatDate(p.planDate)} • {p.salesmanName || 'Sales Officer'}
              </div>
              {(p.items || []).map((it, idx) => (
                <label key={idx} className="mt-2 flex cursor-pointer items-center gap-2 text-[11px]">
                  <input
                    type="checkbox"
                    checked={it.completed}
                    onChange={() => togglePlanItem.mutate({ plan: p, idx })}
                  />
                  <span className={it.completed ? 'line-through opacity-60' : ''}>
                    {it.targetName} {it.location ? `(${it.location})` : ''}
                  </span>
                </label>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Field Visits Log */}
      <div className="space-y-4 rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs dark:border-[#242E38] dark:bg-[#141A20]">
        <h3 className="text-sm font-bold">Customer &amp; Dealer Field Visits</h3>
        <div className="grid gap-2">
          <input placeholder="Customer / Farm / Dealer Name *" value={visitForm.customerName} onChange={(e) => setVisitForm({ ...visitForm, customerName: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
          <input placeholder="Village / City / Territory *" value={visitForm.location} onChange={(e) => setVisitForm({ ...visitForm, location: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
          <input placeholder="Purpose *" value={visitForm.purpose} onChange={(e) => setVisitForm({ ...visitForm, purpose: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
          <input placeholder="Outcome & Follow-up Remarks *" value={visitForm.outcome} onChange={(e) => setVisitForm({ ...visitForm, outcome: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
          {createVisit.isError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">
              {(createVisit.error as Error)?.message || 'Failed to record field visit.'}
            </div>
          )}
          <button
            type="button"
            disabled={createVisit.isPending}
            onClick={() => createVisit.mutate()}
            className="rounded-xl bg-[#1E5B32] px-4 py-2 font-bold text-white disabled:opacity-40"
          >
            {createVisit.isPending ? 'Saving...' : '+ Record Field Visit'}
          </button>
        </div>

        <div className="space-y-2 pt-2">
          {visits.slice(0, 15).map((v: SalesVisitDTO) => (
            <div key={v._id} className="rounded-xl border border-[#EFE9D8] p-3 dark:border-[#242E38]">
              <div className="flex justify-between font-bold">
                <span>{v.customerName}</span>
                <span className="text-[#1E5B32]">{v.status}</span>
              </div>
              <div className="text-[11px] text-gray-500">
                {v.location} • {v.salesOfficerName || 'Sales Officer'} • {formatDate(v.visitDate, true)}
              </div>
              <div className="mt-1 text-gray-700 dark:text-slate-300">{v.outcome}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  function setFormLocation(loc: string) {
    setPlanForm((prev) => ({ ...prev, location: loc, territory: loc }));
  }
}

export function TargetsAndSettingsTab({
  leads,
  salesTeam,
}: {
  leads: LeadDTO[];
  salesTeam: SalesmanDTO[];
}) {
  const queryClient = useQueryClient();
  const [targetForm, setTargetForm] = useState({
    salesOfficerId: '',
    hierarchyLevel: 'SALESMAN',
    region: 'Punjab',
    periodLabel: 'Q4 2026',
    targetRevenue: '500000',
    targetLeads: '30',
    targetVisits: '40',
  });
  const [newStageLabel, setNewStageLabel] = useState('');

  const { data: targets = [] } = useQuery({
    queryKey: ['crm-targets'],
    queryFn: async () => (await adminApiClient.crm.getTargets()).data,
  });

  const { data: settings } = useQuery({
    queryKey: ['crm-settings'],
    queryFn: async () => (await adminApiClient.crm.getCrmSettings()).data,
  });

  const createTarget = useMutation({
    mutationFn: () => {
      validateSalesTargetForm(targetForm);
      return adminApiClient.crm.createTarget({
        ...targetForm,
        targetRevenue: Number(targetForm.targetRevenue),
        targetLeads: Number(targetForm.targetLeads),
        targetVisits: Number(targetForm.targetVisits),
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['crm-targets'] }),
  });

  const updateSettings = useMutation({
    mutationFn: (payload: Record<string, unknown>) => adminApiClient.crm.updateCrmSettings(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm-settings'] });
      queryClient.invalidateQueries({ queryKey: ['crm-rr-rules'] });
    },
  });

  const addCustomStage = () => {
    if (!newStageLabel.trim() || !settings) return;
    const key = newStageLabel.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_');
    const nextStages = [
      ...(settings.pipelineStages || []),
      {
        key,
        label: newStageLabel.trim(),
        color: '#a57c36',
        order: (settings.pipelineStages?.length || 0) + 1,
        isActive: true,
      },
    ];
    setNewStageLabel('');
    updateSettings.mutate({ pipelineStages: nextStages });
  };

  return (
    <div className="space-y-6">
      {/* Sales Hierarchy & Targets */}
      <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <Target className="h-4 w-4 text-[#A57C36]" /> Sales Hierarchy Targets vs Achievement
            </h3>
            <p className="text-[11px] text-gray-500">
              National → Regional → Area → Territory → Sales Officer targets &amp; live CRM exports
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              downloadCsvExport(
                'crm-pipeline-leads-report.csv',
                [
                  { header: 'Lead #', accessor: (l) => l.leadNumber || '' },
                  { header: 'Name', accessor: (l) => l.name },
                  { header: 'Phone', accessor: (l) => l.phone },
                  { header: 'Stage', accessor: (l) => l.stage },
                  { header: 'Priority', accessor: (l) => l.priority || '' },
                  { header: 'Region', accessor: (l) => l.region || '' },
                  { header: 'Territory', accessor: (l) => l.territory || '' },
                  { header: 'Salesman', accessor: (l) => l.assignedToName || 'Unassigned' },
                  { header: 'Value', accessor: (l) => l.estimatedBusinessValue || l.estimatedMonthlyOrderValue || 0 },
                ],
                leads,
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] px-3 py-2 font-bold"
          >
            <Download className="h-3.5 w-3.5" /> Export Pipeline Report
          </button>
        </div>

        <div className="mb-4 grid gap-2 rounded-xl border border-[#EFE9D8] bg-[#FAF8F3] p-3 sm:grid-cols-6 dark:border-[#242E38] dark:bg-[#192028]">
          <select value={targetForm.salesOfficerId} onChange={(e) => setTargetForm({ ...targetForm, salesOfficerId: e.target.value })} className="rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-2 sm:col-span-2">
            <option value="">Select Sales Manager / Officer *...</option>
            {salesTeam.map((s) => <option key={s.userId} value={s.userId}>{s.name}</option>)}
          </select>
          <select value={targetForm.hierarchyLevel} onChange={(e) => setTargetForm({ ...targetForm, hierarchyLevel: e.target.value })} className="rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-2">
            {['NATIONAL', 'REGIONAL', 'AREA', 'TERRITORY', 'SALESMAN'].map((lvl) => <option key={lvl} value={lvl}>{formatLabel(lvl)}</option>)}
          </select>
          <input value={targetForm.region} onChange={(e) => setTargetForm({ ...targetForm, region: e.target.value })} placeholder="Region *" className="rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-2" />
          <input type="number" value={targetForm.targetRevenue} onChange={(e) => setTargetForm({ ...targetForm, targetRevenue: e.target.value })} placeholder="Target ₹ *" className="rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-2" />
          <button type="button" disabled={createTarget.isPending} onClick={() => createTarget.mutate()} className="rounded-lg bg-[#1E5B32] px-3 py-2 font-bold text-white disabled:opacity-40">
            {createTarget.isPending ? 'Saving...' : '+ Set Target'}
          </button>
          {createTarget.isError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700 sm:col-span-6">
              {(createTarget.error as Error)?.message || 'Failed to create sales target.'}
            </div>
          )}
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {targets.map((t: SalesTargetDTO) => {
            const pct = t.targetRevenue > 0 ? Math.min(100, Math.round((t.achievedRevenue / t.targetRevenue) * 100)) : 0;
            return (
              <div key={t._id} className="rounded-xl border border-[#EFE9D8] p-3.5 dark:border-[#242E38]">
                <div className="flex justify-between font-bold">
                  <span>{t.salesOfficerName || 'Sales Executive'}</span>
                  <span className="text-[#A57C36]">{formatLabel(t.hierarchyLevel)}</span>
                </div>
                <div className="text-[11px] text-gray-500">{t.periodLabel} • {t.region || 'All Regions'}</div>
                <div className="mt-2 flex justify-between text-[11px]">
                  <span>Achieved: <strong>{formatCurrency(t.achievedRevenue)}</strong></span>
                  <span>Target: <strong>{formatCurrency(t.targetRevenue)}</strong></span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-gray-200">
                  <div className="h-full bg-[#1E5B32]" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Configurable Pipeline Stages */}
      {settings && (
        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
            <Shield className="h-4 w-4 text-[#A57C36]" /> Configurable Sales Pipeline Stages
          </h3>
          <div className="mb-3 flex gap-2">
            <input value={newStageLabel} onChange={(e) => setNewStageLabel(e.target.value)} placeholder="Add custom stage name..." className="max-w-xs flex-1 rounded-xl border border-[#E6DEC8] px-3 py-2" />
            <button type="button" onClick={addCustomStage} className="rounded-xl bg-[#A57C36] px-4 py-2 font-bold text-white">+ Add Stage</button>
          </div>
          <div className="flex flex-wrap gap-2">
            {(settings.pipelineStages || []).map((st, idx) => (
              <div key={st.key} className="inline-flex items-center gap-2 rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-1.5 dark:border-[#2D3844] dark:bg-[#192028]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#1E5B32]" />
                <span className="font-bold">{idx + 1}. {formatLabel(st.label || st.key)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

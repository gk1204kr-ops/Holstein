'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import {
  CalendarDays,
  Check,
  Download,
  Eye,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  EMPLOYMENT_STATUSES,
  HOLIDAY_TYPES,
  ROLES,
} from '@holstein/constants';
import type {
  DepartmentDTO,
  DesignationDTO,
  EmployeeDTO,
  HolidayDTO,
  LeaveRequestDTO,
  LeaveTypeDTO,
  TeamDTO,
  WorkShiftDTO,
} from '@holstein/shared-types';
import { formatDate } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';
import { DataTable } from '@/components/DataTable';
import { downloadCsvExport } from '@/lib/exportCsv';
import { formatCodeLabel, formatLabel } from '@/lib/formatLabel';
import {
  assertOrThrow,
  validateHolidayForm,
  validateLeaveForm,
} from '@/lib/validation';

export function EmployeesAndOrgTab() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [sub, setSub] = useState<'DIRECTORY' | 'DEPARTMENTS' | 'DESIGNATIONS' | 'TEAMS' | 'SHIFTS'>('DIRECTORY');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const [orgForm, setOrgForm] = useState({ name: '', code: '', extra: '' });

  const { data: employees = [] } = useQuery({
    queryKey: ['admin-hrm-employees', deptFilter, statusFilter],
    queryFn: async () =>
      (
        await adminApiClient.hrm.getEmployees({
          department: deptFilter || undefined,
          employmentStatus: statusFilter || undefined,
        })
      ).data,
  });

  const { data: departments = [] } = useQuery({
    queryKey: ['admin-hrm-depts'],
    queryFn: async () => (await adminApiClient.hrm.getDepartments()).data,
  });

  const { data: designations = [] } = useQuery({
    queryKey: ['admin-hrm-desigs'],
    queryFn: async () => (await adminApiClient.hrm.getDesignations()).data,
  });

  const { data: teams = [] } = useQuery({
    queryKey: ['admin-hrm-teams'],
    queryFn: async () => (await adminApiClient.hrm.getTeams()).data,
  });

  const { data: shifts = [] } = useQuery({
    queryKey: ['admin-hrm-shifts'],
    queryFn: async () => (await adminApiClient.hrm.getShifts()).data,
  });

  const updateEmp = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      adminApiClient.hrm.updateEmployee(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-employees'] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['crm-sales-team'] });
      setFeedback('Employee status updated.');
    },
  });

  const createOrgItem = useMutation({
    mutationFn: async () => {
      assertOrThrow(orgForm.name.trim().length >= 2, 'Name is required (minimum 2 characters).');
      assertOrThrow(orgForm.code.trim().length >= 2, 'Code is required (minimum 2 characters).');
      if (sub === 'DEPARTMENTS') return adminApiClient.hrm.createDepartment({ name: orgForm.name.trim(), code: orgForm.code.trim(), description: orgForm.extra });
      if (sub === 'DESIGNATIONS') return adminApiClient.hrm.createDesignation({ name: orgForm.name.trim(), code: orgForm.code.trim(), department: orgForm.extra });
      if (sub === 'TEAMS') return adminApiClient.hrm.createTeam({ name: orgForm.name.trim(), code: orgForm.code.trim(), region: orgForm.extra });
      return adminApiClient.hrm.createShift({ name: orgForm.name.trim(), code: orgForm.code.trim(), startTime: '09:30', endTime: '18:30' });
    },
    onSuccess: () => {
      setOrgForm({ name: '', code: '', extra: '' });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-depts'] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-desigs'] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-teams'] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-shifts'] });
    },
  });

  const empColumns: ColumnDef<EmployeeDTO>[] = [
    {
      accessorKey: 'employeeCode',
      header: 'Employee ID & Name',
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => router.push(`/hrm/employees/${row.original._id}`)}
          className="text-left"
        >
          <div className="font-bold text-[#1D4ED8] hover:underline dark:text-blue-400">
            {row.original.fullName}{' '}
            <span className="text-[10px] text-[#A57C36]">({formatCodeLabel(row.original.employeeCode)})</span>
          </div>
          <div className="text-[10px] text-gray-500">
            {row.original.email} • {row.original.mobile}
          </div>
        </button>
      ),
    },
    {
      accessorKey: 'department',
      header: 'Department & Role',
      cell: ({ row }) => (
        <div>
          <div className="font-semibold">{row.original.department}</div>
          <div className="text-[10px] text-gray-500">
            {row.original.designation} • {formatLabel(row.original.assignedRoleCode)}
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'region',
      header: 'Region / Team',
      cell: ({ row }) =>
        [row.original.region, row.original.teamName].filter(Boolean).join(' • ') || 'HQ',
    },
    {
      accessorKey: 'isSalesman',
      header: 'CRM Sales Link',
      cell: ({ row }) =>
        row.original.isSalesman ? (
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
              row.original.crmAssignmentEligible
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            Salesman ({row.original.crmAssignmentEligible ? 'Eligible' : 'Paused'})
          </span>
        ) : (
          <span className="text-[11px] text-gray-400">Staff</span>
        ),
    },
    {
      accessorKey: 'employmentStatus',
      header: 'Status',
      cell: ({ row }) => (
        <select
          value={row.original.employmentStatus}
          onChange={(e) =>
            updateEmp.mutate({
              id: row.original._id,
              payload: {
                employmentStatus: e.target.value,
                isActive: e.target.value === 'ACTIVE',
              },
            })
          }
          className="rounded-lg border border-[#E6DEC8] bg-[#FAF8F3] px-2 py-1 text-[11px] font-bold"
        >
          {EMPLOYMENT_STATUSES.map((s) => <option key={s} value={s}>{formatLabel(s)}</option>)}
        </select>
      ),
    },
    {
      id: 'actions',
      header: 'Profile',
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => router.push(`/hrm/employees/${row.original._id}`)}
          className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-[#FDF3DB] px-3 py-1.5 text-xs font-bold text-[#8F6828] hover:bg-[#F7E5B7] dark:bg-[#2A2213] dark:text-[#E5C17B]"
        >
          <Eye className="h-3.5 w-3.5" /> View &amp; Edit
        </button>
      ),
    },
  ];

  return (
    <div className="flex flex-1 flex-col space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'DIRECTORY', label: `Employees (${employees.length})` },
            { id: 'DEPARTMENTS', label: `Departments (${departments.length})` },
            { id: 'DESIGNATIONS', label: `Designations (${designations.length})` },
            { id: 'TEAMS', label: `Teams (${teams.length})` },
            { id: 'SHIFTS', label: `Work Shifts (${shifts.length})` },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSub(s.id as typeof sub)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
                sub === s.id ? 'bg-[#1E5B32] text-white' : 'border border-[#E6DEC8] bg-white text-gray-700'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {sub === 'DIRECTORY' && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                downloadCsvExport(
                  'holstein-employees.csv',
                  [
                    { header: 'Employee ID', accessor: (e) => e.employeeCode },
                    { header: 'Full Name', accessor: (e) => e.fullName },
                    { header: 'Email', accessor: (e) => e.email },
                    { header: 'Mobile', accessor: (e) => e.mobile },
                    { header: 'Department', accessor: (e) => e.department },
                    { header: 'Designation', accessor: (e) => e.designation },
                    { header: 'Status', accessor: (e) => e.employmentStatus },
                    { header: 'Region', accessor: (e) => e.region || '' },
                    { header: 'Salesman Linked', accessor: (e) => (e.isSalesman ? 'Yes' : 'No') },
                  ],
                  employees,
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2 text-xs font-bold"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
            <button
              type="button"
              onClick={() => router.push('/hrm/employees/new')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#A57C36] px-4 py-2 text-xs font-bold text-white"
            >
              <Plus className="h-4 w-4" /> Add Employee
            </button>
          </div>
        )}
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800">
          {feedback}
        </div>
      )}

      {sub === 'DIRECTORY' && (
        <DataTable
          columns={empColumns}
          data={employees}
          searchPlaceholder="Search employee code, name, email, designation..."
          toolbar={
            <div className="flex flex-wrap gap-2">
              <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-2 text-xs">
                <option value="">All Departments</option>
                {departments.map((d: DepartmentDTO) => <option key={d._id} value={d.name}>{d.name}</option>)}
              </select>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-2 text-xs">
                <option value="">All Status</option>
                {EMPLOYMENT_STATUSES.map((s) => <option key={s} value={s}>{formatLabel(s)}</option>)}
              </select>
            </div>
          }
        />
      )}

      {sub !== 'DIRECTORY' && (
        <div className="space-y-4 rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs dark:border-[#242E38] dark:bg-[#141A20]">
          <div className="grid gap-2 sm:grid-cols-4">
            <input placeholder="Name *" value={orgForm.name} onChange={(e) => setOrgForm({ ...orgForm, name: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
            <input placeholder="ID * (e.g. D005)" value={orgForm.code} onChange={(e) => setOrgForm({ ...orgForm, code: e.target.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase() })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
            <input placeholder={sub === 'TEAMS' ? 'Region' : 'Department / Notes'} value={orgForm.extra} onChange={(e) => setOrgForm({ ...orgForm, extra: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
            <button type="button" disabled={!orgForm.name || !orgForm.code} onClick={() => createOrgItem.mutate()} className="rounded-xl bg-[#1E5B32] px-4 py-2 font-bold text-white disabled:opacity-40">
              + Create
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {sub === 'DEPARTMENTS' && departments.map((d: DepartmentDTO) => (
              <div key={d._id} className="rounded-xl border border-[#EFE9D8] p-3.5">
                <div className="font-bold">{d.name} ({formatCodeLabel(d.code)})</div>
                <div className="text-[11px] text-gray-500">{d.description || 'Department'}</div>
              </div>
            ))}
            {sub === 'DESIGNATIONS' && designations.map((d: DesignationDTO) => (
              <div key={d._id} className="rounded-xl border border-[#EFE9D8] p-3.5">
                <div className="font-bold">{d.name} ({formatCodeLabel(d.code)})</div>
                <div className="text-[11px] text-gray-500">{d.department || 'General'} • Level {d.level}</div>
              </div>
            ))}
            {sub === 'TEAMS' && teams.map((t: TeamDTO) => (
              <div key={t._id} className="rounded-xl border border-[#EFE9D8] p-3.5">
                <div className="font-bold">{t.name} ({formatCodeLabel(t.code)})</div>
                <div className="text-[11px] text-gray-500">{t.region || 'All Regions'} • {t.memberCount || 0} member(s)</div>
              </div>
            ))}
            {sub === 'SHIFTS' && shifts.map((s: WorkShiftDTO) => (
              <div key={s._id} className="rounded-xl border border-[#EFE9D8] p-3.5">
                <div className="font-bold">{s.name} ({formatCodeLabel(s.code)})</div>
                <div className="text-[11px] text-gray-500">{s.startTime} – {s.endTime} • Grace {s.graceMinutes}m • {s.timezone}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function LeaveAndHolidayTab({ employees: _employees }: { employees: EmployeeDTO[] }) {
  const queryClient = useQueryClient();
  const [sub, setSub] = useState<'LEAVES' | 'HOLIDAYS'>('LEAVES');
  const [statusFilter, setStatusFilter] = useState('');
  const [showApplyLeave, setShowApplyLeave] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    leaveTypeCode: 'CL',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    dayMode: 'FULL_DAY',
    reason: '',
  });
  const [holidayForm, setHolidayForm] = useState({
    name: '',
    date: new Date().toISOString().slice(0, 10),
    holidayType: 'COMPANY',
    applicableRegion: '',
    description: '',
  });

  const { data: leaveTypes = [] } = useQuery({
    queryKey: ['admin-hrm-leave-types'],
    queryFn: async () => (await adminApiClient.hrm.getLeaveTypes()).data,
  });

  const { data: leaves = [] } = useQuery({
    queryKey: ['admin-hrm-leaves', statusFilter],
    queryFn: async () => (await adminApiClient.hrm.getLeaves({ status: statusFilter || undefined })).data,
  });

  const { data: holidays = [] } = useQuery({
    queryKey: ['admin-hrm-holidays'],
    queryFn: async () => (await adminApiClient.hrm.getHolidays()).data,
  });

  const applyLeave = useMutation({
    mutationFn: () => {
      validateLeaveForm(leaveForm);
      return adminApiClient.hrm.applyLeave({
        ...leaveForm,
        reason: leaveForm.reason.trim(),
      });
    },
    onSuccess: () => {
      setShowApplyLeave(false);
      setLeaveForm({ ...leaveForm, reason: '' });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-leaves'] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-dashboard'] });
    },
  });

  const decideLeave = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'APPROVED' | 'REJECTED' | 'CANCELLED' }) =>
      adminApiClient.hrm.updateLeaveStatus(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-leaves'] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-attendance'] });
    },
  });

  const addHoliday = useMutation({
    mutationFn: () => {
      validateHolidayForm(holidayForm);
      return adminApiClient.hrm.createHoliday({
        ...holidayForm,
        name: holidayForm.name.trim(),
      });
    },
    onSuccess: () => {
      setHolidayForm({ ...holidayForm, name: '', description: '' });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-holidays'] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-dashboard'] });
    },
  });

  const deleteHoliday = useMutation({
    mutationFn: (id: string) => adminApiClient.hrm.deleteHoliday(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-holidays'] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-dashboard'] });
    },
  });

  const leaveCols: ColumnDef<LeaveRequestDTO>[] = [
    {
      accessorKey: 'leaveNumber',
      header: 'Request #',
      cell: ({ row }) => (
        <div>
          <div className="font-bold text-[#A57C36]">{row.original.leaveNumber}</div>
          <div className="text-[10px] text-gray-500">{row.original.employeeName} ({formatCodeLabel(row.original.employeeCode)})</div>
        </div>
      ),
    },
    { accessorKey: 'leaveTypeName', header: 'Type' },
    {
      accessorKey: 'startDate',
      header: 'Dates',
      cell: ({ row }) => `${formatDate(row.original.startDate)} → ${formatDate(row.original.endDate)} (${row.original.daysCount}d)`,
    },
    { accessorKey: 'reason', header: 'Reason' },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <span
          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
            row.original.status === 'APPROVED'
              ? 'bg-emerald-100 text-emerald-800'
              : row.original.status === 'REJECTED'
                ? 'bg-red-100 text-red-700'
                : 'bg-amber-100 text-amber-800'
          }`}
        >
          {formatLabel(row.original.status)}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'Approvals',
      cell: ({ row }) =>
        row.original.status === 'PENDING' ? (
          <div className="flex gap-1.5">
            <button
              type="button"
              title="Approve"
              onClick={() => decideLeave.mutate({ id: row.original._id, status: 'APPROVED' })}
              className="rounded-lg bg-emerald-600 p-1.5 text-white"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Reject"
              onClick={() => decideLeave.mutate({ id: row.original._id, status: 'REJECTED' })}
              className="rounded-lg bg-red-600 p-1.5 text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <span className="text-[11px] text-gray-400">{row.original.approverName || 'Reviewed'}</span>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setSub('LEAVES')}
            className={`rounded-xl px-4 py-2 text-xs font-bold ${
              sub === 'LEAVES'
                ? 'bg-[#A57C36] text-white'
                : 'border border-[#E6DEC8] bg-white text-gray-700 dark:border-[#242E38] dark:bg-[#141A20] dark:text-slate-200'
            }`}
          >
            Leave Overview &amp; Approvals ({leaves.length})
          </button>
          <button
            type="button"
            onClick={() => setSub('HOLIDAYS')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${
              sub === 'HOLIDAYS'
                ? 'bg-[#A57C36] text-white'
                : 'border border-[#E6DEC8] bg-white text-gray-700 dark:border-[#242E38] dark:bg-[#141A20] dark:text-slate-200'
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" /> Holiday Calendar ({holidays.length})
          </button>
        </div>

        {sub === 'LEAVES' && (
          <button
            type="button"
            onClick={() => setShowApplyLeave(true)}
            className="rounded-xl bg-[#D97706] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#B45309]"
          >
            Apply Leave
          </button>
        )}
      </div>

      {sub === 'LEAVES' && (
        <>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {leaveTypes.map((lt: LeaveTypeDTO) => (
              <div key={lt._id} className="rounded-2xl border border-[#E6DEC8] bg-white p-3.5 text-xs shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
                <div className="flex items-center justify-between">
                  <span className="font-bold">{lt.name}</span>
                  <span className="rounded-full bg-[#E8F5EE] px-2 py-0.5 text-[10px] font-black text-[#1E5B32]">{lt.code}</span>
                </div>
                <div className="mt-2 text-[11px] text-gray-500">Annual Quota: <strong>{lt.annualQuota} days</strong></div>
              </div>
            ))}
          </div>

          <DataTable
            columns={leaveCols}
            data={leaves}
            searchPlaceholder="Search employee or leave number..."
            toolbar={
              <div className="flex flex-wrap gap-1.5">
                {['', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'].map((st) => (
                  <button
                    key={st || 'ALL'}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${statusFilter === st ? 'bg-[#1E5B32] text-white' : 'bg-[#FAF8F3] text-gray-600'}`}
                  >
                    {st ? formatLabel(st) : 'All'}
                  </button>
                ))}
              </div>
            }
          />
        </>
      )}

      {sub === 'HOLIDAYS' && (
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="space-y-3 rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs dark:border-[#242E38] dark:bg-[#141A20]">
            <h3 className="text-sm font-bold">Add Company / Regional Holiday</h3>
            <input placeholder="Holiday Name *" value={holidayForm.name} onChange={(e) => setHolidayForm({ ...holidayForm, name: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2" />
            <input type="date" value={holidayForm.date} onChange={(e) => setHolidayForm({ ...holidayForm, date: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2" />
            <select value={holidayForm.holidayType} onChange={(e) => setHolidayForm({ ...holidayForm, holidayType: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2">
              {HOLIDAY_TYPES.map((t) => <option key={t} value={t}>{formatLabel(t)}</option>)}
            </select>
            {addHoliday.isError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">
                {(addHoliday.error as Error)?.message || 'Failed to add holiday.'}
              </div>
            )}
            <input placeholder="Applicable Region (Optional)" value={holidayForm.applicableRegion} onChange={(e) => setHolidayForm({ ...holidayForm, applicableRegion: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2" />
            <button
              type="button"
              disabled={addHoliday.isPending}
              onClick={() => addHoliday.mutate()}
              className="w-full rounded-xl bg-[#1E5B32] px-4 py-2.5 font-bold text-white disabled:opacity-40"
            >
              {addHoliday.isPending ? 'Adding...' : '+ Add Holiday'}
            </button>
          </div>

          <div className="space-y-2 rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs dark:border-[#242E38] dark:bg-[#141A20] lg:col-span-2">
            <h3 className="text-sm font-bold">Holiday Calendar ({holidays.length})</h3>
            {holidays.length === 0 ? (
              <p className="py-8 text-center text-gray-400">No holidays configured yet.</p>
            ) : (
              holidays.map((h: HolidayDTO) => (
                <div key={h._id} className="flex items-center justify-between rounded-xl border border-[#EFE9D8] px-4 py-3">
                  <div>
                    <div className="font-bold text-gray-900 dark:text-white">{h.name}</div>
                    <div className="text-[11px] text-gray-500">
                      {h.date} • {h.holidayType} {h.applicableRegion ? `• ${h.applicableRegion}` : '• All India'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteHoliday.mutate(h._id)}
                    className="rounded-lg bg-red-50 p-1.5 text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {showApplyLeave && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-xl dark:border-[#242E38] dark:bg-[#141A20]">
            <div className="mb-3 flex items-center justify-between border-b border-[#EFE9D8] pb-2">
              <h3 className="text-base font-bold">Apply for Leave</h3>
              <button type="button" onClick={() => setShowApplyLeave(false)}><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-3">
              <select value={leaveForm.leaveTypeCode} onChange={(e) => setLeaveForm({ ...leaveForm, leaveTypeCode: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2">
                {leaveTypes.map((lt: LeaveTypeDTO) => <option key={lt._id} value={lt.code}>{lt.name} ({lt.code})</option>)}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input type="date" value={leaveForm.startDate} onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
                <input type="date" value={leaveForm.endDate} onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })} className="rounded-xl border border-[#E6DEC8] px-3 py-2" />
              </div>
              <select value={leaveForm.dayMode} onChange={(e) => setLeaveForm({ ...leaveForm, dayMode: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2">
                <option value="FULL_DAY">Full Day(s)</option>
                <option value="FIRST_HALF">First Half (0.5 day)</option>
                <option value="SECOND_HALF">Second Half (0.5 day)</option>
              </select>
              <textarea rows={3} placeholder="Reason for leave *" value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2" />
              {applyLeave.isError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">
                  {(applyLeave.error as Error)?.message || 'Failed to submit leave request.'}
                </div>
              )}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setShowApplyLeave(false)} className="rounded-xl border border-[#E6DEC8] px-4 py-2 font-semibold">Cancel</button>
              <button type="button" disabled={applyLeave.isPending} onClick={() => applyLeave.mutate()} className="rounded-xl bg-[#D97706] px-4 py-2 font-bold text-white disabled:opacity-40">
                {applyLeave.isPending ? 'Submitting...' : 'Submit Request'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

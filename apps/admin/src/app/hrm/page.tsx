'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import {
  BarChart3,
  Briefcase,
  Cake,
  CalendarDays,
  Check,
  Clock,
  Download,
  Fingerprint,
  Gift,
  LogOut,
  Users,
  X,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ATTENDANCE_STATUSES } from '@holstein/constants';
import type { AttendanceRecordDTO, EmployeeDTO } from '@holstein/shared-types';
import { adminApiClient } from '@/lib/api';
import { DataTable } from '@/components/DataTable';
import { downloadCsvExport } from '@/lib/exportCsv';
import { formatCodeLabel, formatLabel } from '@/lib/formatLabel';
import { EmployeesAndOrgTab, LeaveAndHolidayTab } from '@/components/hrm/HrmSections';
import { assertOrThrow } from '@/lib/validation';

type HrmTabId = 'DASHBOARD' | 'ATTENDANCE' | 'EMPLOYEES' | 'LEAVES';

export default function AdminHrmPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<HrmTabId>('DASHBOARD');
  const [monthFilter, setMonthFilter] = useState(() => new Date().toISOString().slice(0, 7));

  // Attendance Filters
  const [empFilter, setEmpFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // TrackWick-style Download CSV modal state matching screenshot & Attendance 2026-12-23.csv
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [csvRowLimit, setCsvRowLimit] = useState('50');
  const [csvFilename, setCsvFilename] = useState(() => `Attendance ${new Date().toISOString().slice(0, 10)}`);

  // Correction modal state
  const [correctionTarget, setCorrectionTarget] = useState<AttendanceRecordDTO | null>(null);
  const [correctionReason, setCorrectionReason] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: dashboard } = useQuery({
    queryKey: ['admin-hrm-dashboard', monthFilter],
    queryFn: async () => (await adminApiClient.hrm.getDashboard({ month: monthFilter })).data,
  });

  const { data: employees = [] } = useQuery({
    queryKey: ['admin-hrm-employees'],
    queryFn: async () => (await adminApiClient.hrm.getEmployees()).data,
  });

  const { data: attendance = [] } = useQuery({
    queryKey: ['admin-hrm-attendance', empFilter, deptFilter, statusFilter, startDate, endDate],
    queryFn: async () =>
      (
        await adminApiClient.hrm.getAttendance({
          employeeId: empFilter || undefined,
          department: deptFilter || undefined,
          status: statusFilter || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        })
      ).data,
  });

  const checkInMutation = useMutation({
    mutationFn: () => adminApiClient.hrm.checkIn({ source: 'Admin Portal' }),
    onSuccess: () => {
      setFeedback('Checked in successfully.');
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-attendance'] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-quick'] });
    },
    onError: (e: Error) => setFeedback(e.message),
  });

  const checkOutMutation = useMutation({
    mutationFn: () => adminApiClient.hrm.checkOut({ source: 'Admin Portal' }),
    onSuccess: () => {
      setFeedback('Checked out successfully.');
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-attendance'] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-quick'] });
    },
    onError: (e: Error) => setFeedback(e.message),
  });

  const submitCorrection = useMutation({
    mutationFn: () => {
      assertOrThrow(
        correctionReason.trim().length >= 5,
        'Please provide a valid correction reason (minimum 5 characters).',
      );
      return adminApiClient.hrm.requestAttendanceCorrection(correctionTarget!._id, {
        reason: correctionReason.trim(),
      });
    },
    onSuccess: () => {
      setCorrectionTarget(null);
      setCorrectionReason('');
      setFeedback('Attendance correction request submitted.');
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-attendance'] });
    },
    onError: (e: Error) => setFeedback(e.message),
  });

  const reviewCorrection = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'APPROVED' | 'REJECTED' }) =>
      adminApiClient.hrm.reviewAttendanceCorrection(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-attendance'] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-dashboard'] });
    },
  });

  const handleConfirmCsvDownload = () => {
    const limit = Math.min(attendance.length, Math.max(1, Number(csvRowLimit) || attendance.length));
    const rows = attendance.slice(0, limit);
    downloadCsvExport(
      `${csvFilename.trim() || 'Attendance'}.csv`,
      [
        { header: 'Date', accessor: (r) => r.displayDate || r.date },
        { header: 'In', accessor: (r) => r.inFormatted || '' },
        { header: 'Out', accessor: (r) => r.outFormatted || '' },
        { header: 'In Source', accessor: (r) => r.inSource || 'Self' },
        { header: 'Out Source', accessor: (r) => r.outSource || '' },
        { header: 'Duration', accessor: (r) => r.durationFormatted || '00:00:00' },
        { header: 'Timezone', accessor: (r) => r.timezone || 'India Standard Time' },
      ],
      rows,
    );
    setShowCsvModal(false);
  };

  const attColumns: ColumnDef<AttendanceRecordDTO>[] = [
    {
      accessorKey: 'employeeName',
      header: 'Employee',
      cell: ({ row }) => (
        <div>
          <div className="font-bold text-gray-900 dark:text-white">{row.original.employeeName}</div>
          <div className="text-[10px] text-gray-500 dark:text-slate-400">
            {formatCodeLabel(row.original.employeeCode)} • {row.original.department}
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'date',
      header: 'Date',
      cell: ({ row }) => <span className="font-semibold">{row.original.displayDate || row.original.date}</span>,
    },
    { accessorKey: 'inFormatted', header: 'In', cell: ({ row }) => row.original.inFormatted || '—' },
    { accessorKey: 'outFormatted', header: 'Out', cell: ({ row }) => row.original.outFormatted || '—' },
    { accessorKey: 'inSource', header: 'In Source' },
    { accessorKey: 'outSource', header: 'Out Source', cell: ({ row }) => row.original.outSource || '—' },
    {
      accessorKey: 'durationFormatted',
      header: 'Duration',
      cell: ({ row }) => <strong className="font-mono text-xs">{row.original.durationFormatted}</strong>,
    },
    { accessorKey: 'timezone', header: 'Timezone' },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <span
          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
            row.original.status === 'PRESENT'
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
              : row.original.status === 'HALF_DAY' || row.original.status === 'LATE'
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                : row.original.status === 'ABSENT'
                  ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300'
                  : row.original.status === 'REGULARIZATION_PENDING'
                    ? 'bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300'
                    : 'bg-gray-100 text-gray-700 dark:bg-slate-700 dark:text-slate-200'
          }`}
        >
          {formatLabel(row.original.status)}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'Correction',
      cell: ({ row }) => {
        const cr = row.original.correctionRequest;
        if (cr?.status === 'PENDING') {
          return (
            <div className="flex items-center gap-1">
              <button
                type="button"
                title="Approve Correction"
                onClick={() => reviewCorrection.mutate({ id: row.original._id, status: 'APPROVED' })}
                className="rounded-lg bg-emerald-600 p-1 text-white"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Reject Correction"
                onClick={() => reviewCorrection.mutate({ id: row.original._id, status: 'REJECTED' })}
                className="rounded-lg bg-red-600 p-1 text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        }
        return (
          <button
            type="button"
            onClick={() => setCorrectionTarget(row.original)}
            className="rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1 text-[10px] font-bold text-[#8F6828] hover:bg-[#FDF3DB] dark:border-[#2D3844] dark:bg-[#192028] dark:text-[#E3B968] dark:hover:bg-[#242E38]"
          >
            Request Correction
          </button>
        );
      },
    },
  ];

  const myAtt = dashboard?.myTodayAttendance;
  const isPunchedIn = Boolean(myAtt?.checkInTime && !myAtt?.checkOutTime);

  return (
    <div className="flex flex-1 flex-col space-y-5">
      {/* Header & Self Punch Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Enterprise HRM, Attendance &amp; Workforce Suite
          </h1>
          <p className="text-xs text-gray-600 dark:text-slate-400">
            Real-time check-in/out, CSV attendance logs, shift policies, leave approvals, holidays &amp; employee CRM synchronization.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isPunchedIn ? (
            <button
              type="button"
              onClick={() => checkInMutation.mutate()}
              disabled={checkInMutation.isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1E5B32] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#174826]"
            >
              <Fingerprint className="h-4 w-4" />
              {checkInMutation.isPending ? 'Checking In...' : 'Check In Now'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => checkOutMutation.mutate()}
              disabled={checkOutMutation.isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-red-700"
            >
              <LogOut className="h-4 w-4" />
              {checkOutMutation.isPending ? 'Checking Out...' : `Check Out (${myAtt?.inFormatted || 'In'})`}
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)}><X className="h-4 w-4" /></button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E6DEC8] pb-3 dark:border-[#242E38]">
        {[
          { id: 'DASHBOARD', label: 'HR & Attendance Summary', icon: BarChart3 },
          { id: 'ATTENDANCE', label: `Attendance & CSV (${attendance.length})`, icon: Clock },
          { id: 'EMPLOYEES', label: `Employees & Org (${employees.length})`, icon: Users },
          { id: 'LEAVES', label: 'Leave & Holiday Calendar', icon: CalendarDays },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as HrmTabId)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                active
                  ? 'bg-gradient-to-r from-[#C89F4E] to-[#A67C36] text-white shadow-sm'
                  : 'border border-[#E6DEC8] bg-white text-gray-700 hover:bg-[#FAF8F3] dark:border-[#242E38] dark:bg-[#141A20] dark:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* =================================================================== */}
      {/* TAB 1: HRM DASHBOARD (TrackWick Home Summary Widgets)                */}
      {/* =================================================================== */}
      {tab === 'DASHBOARD' && dashboard && (
        <div className="space-y-6">
          {/* Summary KPI Grid */}
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Total / Active Staff', value: `${dashboard.summary.totalEmployees} / ${dashboard.summary.activeEmployees}`, sub: `${dashboard.summary.inactiveEmployees} Inactive` },
              { label: 'Present Today', value: dashboard.summary.presentToday, sub: `${dashboard.summary.attendancePercentage}% attendance rate` },
              { label: 'Absent / On Leave', value: `${dashboard.summary.absentToday} / ${dashboard.summary.onLeaveToday}`, sub: 'Daily coverage' },
              { label: 'Late / Early Out', value: `${dashboard.summary.lateArrivalsToday} / ${dashboard.summary.earlyCheckoutsToday}`, sub: 'Shift adherence' },
              { label: 'Pending Leave Requests', value: dashboard.summary.pendingLeaveRequests, sub: `${dashboard.summary.pendingRegularizations} correction requests` },
              { label: 'My Today Punch', value: isPunchedIn ? 'Punched In' : myAtt?.outFormatted ? myAtt.durationFormatted : 'Not Punched', sub: myAtt?.inFormatted ? `In at ${myAtt.inFormatted}` : 'Tap Check In above' },
            ].map((k) => (
              <div key={k.label} className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
                <div className="text-[11px] font-semibold text-gray-500">{k.label}</div>
                <div className="mt-1.5 text-xl font-extrabold text-gray-900 dark:text-white">{k.value}</div>
                <div className="mt-1 text-[10px] font-medium text-[#A57C36]">{k.sub}</div>
              </div>
            ))}
          </div>

          {/* Attendance Line Chart spanning full width for clear day-by-day readability */}
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">Daily Attendance Trend (Month to Date)</h3>
                <p className="text-[11px] text-gray-500 dark:text-slate-400">Shows daily Present vs Absent staff count across the selected month</p>
              </div>
              <input
                type="month"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="rounded-lg border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-1.5 text-xs dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-200"
              />
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dashboard.attendanceTrend} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE9D8" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} minTickGap={20} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Line
                    type="linear"
                    dataKey="present"
                    name="Present Staff"
                    stroke="#10B981"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: '#10B981', strokeWidth: 1.5, stroke: '#FFFFFF' }}
                    activeDot={{ r: 6 }}
                  />
                  <Line
                    type="linear"
                    dataKey="absent"
                    name="Absent Staff"
                    stroke="#EF4444"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: '#EF4444', strokeWidth: 1.5, stroke: '#FFFFFF' }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Birthdays + Anniversaries + Holidays + Leave Summary */}
          <div className="grid gap-5 lg:grid-cols-2">

            {/* Birthdays & Work Anniversaries */}
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
                  <Cake className="h-4 w-4 text-[#A57C36]" /> Birthdays ({monthFilter})
                </h3>
                {dashboard.upcomingBirthdays.length === 0 ? (
                  <p className="py-4 text-center text-gray-400">No birthdays this month.</p>
                ) : (
                  <div className="space-y-2">
                    {dashboard.upcomingBirthdays.map((b) => (
                      <div key={b.employeeId} className="flex justify-between rounded-xl bg-[#FAF8F3] px-3 py-2">
                        <span className="font-bold">{b.fullName}</span>
                        <span className="text-gray-500">{b.dayLabel}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
                  <Gift className="h-4 w-4 text-[#1E5B32]" /> Work Anniversaries
                </h3>
                {dashboard.workAnniversaries.length === 0 ? (
                  <p className="py-3 text-center text-gray-400">No work anniversaries found!</p>
                ) : (
                  <div className="space-y-2">
                    {dashboard.workAnniversaries.map((w) => (
                      <div key={w.employeeId} className="flex justify-between rounded-xl bg-[#FAF8F3] px-3 py-2">
                        <span className="font-bold">{w.fullName}</span>
                        <span className="text-[#1E5B32] font-bold">{w.years} Year(s)</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Upcoming Holidays + Leave Summary Card */}
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
                  <CalendarDays className="h-4 w-4 text-[#A57C36]" /> Holidays
                </h3>
                {dashboard.upcomingHolidays.length === 0 ? (
                  <p className="py-4 text-center text-gray-400">No holidays found!</p>
                ) : (
                  <div className="space-y-2">
                    {dashboard.upcomingHolidays.map((h) => (
                      <div key={h._id} className="flex justify-between rounded-xl bg-[#FAF8F3] px-3 py-2">
                        <span className="font-bold">{h.name}</span>
                        <span className="text-[#A57C36] font-semibold">{h.date}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {dashboard.myLeaveSummary && (
                <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
                  <h3 className="mb-3 text-sm font-bold">Leave</h3>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl border border-[#EFE9D8] p-2.5">
                      <div className="text-[11px] font-semibold text-gray-500">Available</div>
                      <div className="mt-1 text-base font-black text-emerald-600">
                        {dashboard.myLeaveSummary.available} <span className="text-[10px] font-normal text-gray-500">out of {dashboard.myLeaveSummary.totalLeaves}</span>
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#EFE9D8] p-2.5">
                      <div className="text-[11px] font-semibold text-gray-500">Taken</div>
                      <div className="mt-1 text-base font-black text-blue-600">
                        {dashboard.myLeaveSummary.taken} <span className="text-[10px] font-normal text-gray-500">out of {dashboard.myLeaveSummary.totalLeaves}</span>
                      </div>
                    </div>
                  </div>
                  <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-[#FAF8F3] p-2">
                      <div className="text-[10px] text-gray-500">Total</div>
                      <strong className="text-blue-600">{dashboard.myLeaveSummary.totalLeaves}</strong>
                    </div>
                    <div className="rounded-lg bg-[#FAF8F3] p-2">
                      <div className="text-[10px] text-gray-500">Rejected</div>
                      <strong className="text-red-600">{dashboard.myLeaveSummary.rejected}</strong>
                    </div>
                    <div className="rounded-lg bg-[#FAF8F3] p-2">
                      <div className="text-[10px] text-gray-500">Pending</div>
                      <strong className="text-amber-600">{dashboard.myLeaveSummary.pending}</strong>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Department-wise Employee Count */}
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
              <Briefcase className="h-4 w-4 text-[#A57C36]" /> Department-wise Workforce Overview
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
              {dashboard.departmentBreakdown.map((d) => (
                <div key={d.department} className="rounded-xl border border-[#EFE9D8] bg-[#FAF8F3] p-3 dark:border-[#242E38] dark:bg-[#192028]">
                  <div className="truncate font-bold">{d.department}</div>
                  <div className="mt-1 text-lg font-black text-[#1E5B32]">{d.count}</div>
                  <div className="text-[10px] text-gray-500">{d.presentToday} present today</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: ATTENDANCE RECORD & CSV EXPORT MODAL                         */}
      {/* =================================================================== */}
      {tab === 'ATTENDANCE' && (
        <div className="flex flex-1 flex-col space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold">Attendance Details &amp; Monthly Records</h2>
            <button
              type="button"
              onClick={() => {
                setCsvRowLimit(String(attendance.length || 31));
                setShowCsvModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5B32] px-4 py-2 text-xs font-bold text-white"
            >
              <Download className="h-3.5 w-3.5" /> Download CSV
            </button>
          </div>

          <DataTable
            columns={attColumns}
            data={attendance}
            searchPlaceholder="Search employee or date..."
            toolbar={
              <div className="flex flex-wrap items-center gap-2">
                <select value={empFilter} onChange={(e) => setEmpFilter(e.target.value)} className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-2 text-xs">
                  <option value="">All Employees</option>
                  {employees.map((e: EmployeeDTO) => <option key={e._id} value={e._id}>{e.fullName} ({e.employeeCode})</option>)}
                </select>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-2 text-xs">
                  <option value="">All Status</option>
                  {ATTENDANCE_STATUSES.map((s) => <option key={s} value={s}>{formatLabel(s)}</option>)}
                </select>
                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-1.5 text-xs" />
                <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-1.5 text-xs" />
              </div>
            }
          />
        </div>
      )}

      {tab === 'EMPLOYEES' && <EmployeesAndOrgTab />}
      {tab === 'LEAVES' && <LeaveAndHolidayTab employees={employees} />}

      {/* Download CSV Dialog matching Reference Screenshot (Number of Rows + File Name + Summary) */}
      {showCsvModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#E6DEC8] bg-white shadow-2xl dark:border-[#242E38] dark:bg-[#141A20]">
            <div className="flex items-center justify-between bg-[#1E5B32] px-5 py-3.5 text-white">
              <h3 className="text-sm font-bold">Download CSV</h3>
              <button type="button" onClick={() => setShowCsvModal(false)}><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-4 p-5 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold">Number of rows to download *</label>
                  <input type="number" value={csvRowLimit} onChange={(e) => setCsvRowLimit(e.target.value)} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">File Name *</label>
                  <input value={csvFilename} onChange={(e) => setCsvFilename(e.target.value)} className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2" />
                </div>
              </div>
              <p className="text-[11px] text-gray-500">
                Includes standard columns: Date, In, Out, In Source, Out Source, Duration, Timezone.
              </p>
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#EFE9D8] bg-[#FAF8F3] p-3">
                <div>
                  <div className="text-[10px] text-gray-500">Total Filtered Rows</div>
                  <div className="text-lg font-black">{attendance.length}</div>
                </div>
                <div>
                  <div className="text-[10px] text-gray-500">You are downloading</div>
                  <div className="text-lg font-black text-[#1E5B32]">
                    {Math.min(attendance.length, Math.max(0, Number(csvRowLimit) || 0))}
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowCsvModal(false)} className="rounded-xl border border-[#E6DEC8] px-4 py-2 font-semibold">Cancel</button>
                <button type="button" onClick={handleConfirmCsvDownload} className="rounded-xl bg-[#1E5B32] px-5 py-2 font-bold text-white">Download</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Attendance Correction Request Modal */}
      {correctionTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-xl dark:border-[#242E38] dark:bg-[#141A20]">
            <div className="mb-3 flex items-center justify-between border-b border-[#EFE9D8] pb-2">
              <h3 className="text-sm font-bold">Request Attendance Correction ({correctionTarget.displayDate})</h3>
              <button type="button" onClick={() => setCorrectionTarget(null)}><X className="h-4 w-4" /></button>
            </div>
            <textarea
              rows={3}
              placeholder="Explain missed punch-in / punch-out or correction details..."
              value={correctionReason}
              onChange={(e) => setCorrectionReason(e.target.value)}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setCorrectionTarget(null)} className="rounded-xl border border-[#E6DEC8] px-4 py-2 font-semibold">Cancel</button>
              <button
                type="button"
                disabled={!correctionReason.trim()}
                onClick={() => submitCorrection.mutate()}
                className="rounded-xl bg-[#A57C36] px-4 py-2 font-bold text-white disabled:opacity-40"
              >
                Submit Request
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

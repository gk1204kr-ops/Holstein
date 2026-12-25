'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar,
  Check,
  ExternalLink,
  FileText,
  FileUp,
  History,
  MapPin,
  Save,
  Shield,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { EMPLOYMENT_STATUSES, EMPLOYMENT_TYPES, ROLES } from '@holstein/constants';
import type {
  DepartmentDTO,
  DesignationDTO,
  EmployeeDTO,
  TeamDTO,
  WorkShiftDTO,
} from '@holstein/shared-types';
import { formatDate } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';
import { formatCodeLabel, formatLabel } from '@/lib/formatLabel';
import { normalizeIndianPhone, validateHrmEmployeeForm } from '@/lib/validation';

const DOC_CATEGORIES = [
  'Aadhaar Card',
  'PAN Card',
  'Offer Letter',
  'Appointment Letter',
  'Driving License',
  'Veterinary License',
  'Bank Passbook',
  'Education Certificate',
  'Other Document',
];

export default function EmployeeProfileDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const empId = params?.id || '';

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState(DOC_CATEGORIES[0]);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    alternateContact: '',
    dateOfBirth: '',
    gender: '',
    joiningDate: '',
    department: '',
    designation: '',
    assignedRoleCode: ROLES.EMPLOYEE as string,
    employmentStatus: 'ACTIVE',
    employmentType: 'FULL_TIME',
    reportingManagerId: '',
    shiftId: '',
    teamName: '',
    region: '',
    area: '',
    territory: '',
    workLocation: '',
    address: '',
    emergencyName: '',
    emergencyPhone: '',
    emergencyRelation: '',
    notes: '',
    isSalesman: false,
    crmAssignmentEligible: false,
    isActive: true,
  });

  const { data: employee, isLoading, error } = useQuery({
    queryKey: ['admin-hrm-employee', empId],
    queryFn: async () => (await adminApiClient.hrm.getEmployeeById(empId)).data,
    enabled: Boolean(empId),
  });

  const { data: allEmployees = [] } = useQuery({
    queryKey: ['admin-hrm-employees'],
    queryFn: async () => (await adminApiClient.hrm.getEmployees()).data,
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

  useEffect(() => {
    if (!employee) return;
    setForm({
      fullName: employee.fullName || '',
      email: employee.email || '',
      mobile: employee.mobile || '',
      alternateContact: employee.alternateContact || '',
      dateOfBirth: employee.dateOfBirth ? String(employee.dateOfBirth).slice(0, 10) : '',
      gender: employee.gender || '',
      joiningDate: employee.joiningDate ? String(employee.joiningDate).slice(0, 10) : '',
      department: employee.department || '',
      designation: employee.designation || '',
      assignedRoleCode: employee.assignedRoleCode || ROLES.EMPLOYEE,
      employmentStatus: employee.employmentStatus || 'ACTIVE',
      employmentType: employee.employmentType || 'FULL_TIME',
      reportingManagerId: employee.reportingManagerId || '',
      shiftId: employee.shiftId || '',
      teamName: employee.teamName || '',
      region: employee.region || '',
      area: employee.area || '',
      territory: employee.territory || '',
      workLocation: employee.workLocation || '',
      address: employee.address || '',
      emergencyName: employee.emergencyContact?.name || '',
      emergencyPhone: employee.emergencyContact?.phone || '',
      emergencyRelation: employee.emergencyContact?.relation || '',
      notes: employee.notes || '',
      isSalesman: Boolean(employee.isSalesman),
      crmAssignmentEligible: Boolean(employee.crmAssignmentEligible),
      isActive: employee.isActive !== false,
    });
  }, [employee]);

  const updateMutation = useMutation({
    mutationFn: () => {
      validateHrmEmployeeForm({
        fullName: form.fullName,
        email: form.email,
        mobile: form.mobile,
        department: form.department,
        designation: form.designation,
      });
      return adminApiClient.hrm.updateEmployee(empId, {
        fullName: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        mobile: normalizeIndianPhone(form.mobile),
        alternateContact: form.alternateContact.trim() || undefined,
        dateOfBirth: form.dateOfBirth || '',
        gender: form.gender || '',
        joiningDate: form.joiningDate || undefined,
        department: form.department.trim(),
        designation: form.designation.trim(),
        assignedRoleCode: form.assignedRoleCode,
        employmentStatus: form.employmentStatus,
        employmentType: form.employmentType,
        reportingManagerId: form.reportingManagerId || '',
        shiftId: form.shiftId || '',
        teamName: form.teamName.trim() || undefined,
        region: form.region.trim() || undefined,
        area: form.area.trim() || undefined,
        territory: form.territory.trim() || undefined,
        workLocation: form.workLocation.trim() || undefined,
        address: form.address.trim() || undefined,
        emergencyContact: {
          name: form.emergencyName.trim() || undefined,
          phone: form.emergencyPhone.trim() || undefined,
          relation: form.emergencyRelation.trim() || undefined,
        },
        notes: form.notes.trim() || undefined,
        isSalesman: form.isSalesman,
        crmAssignmentEligible: form.crmAssignmentEligible,
        isActive: form.employmentStatus === 'ACTIVE' && form.isActive,
      });
    },
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Employee profile & permissions saved and synced cleanly.' });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-employee', empId] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-employees'] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['crm-sales-team'] });
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message || 'Could not save employee changes.' });
    },
  });

  const handleDocumentFileUpload = async (file: File) => {
    setFeedback(null);
    if (file.size > 10 * 1024 * 1024) {
      setFeedback({ type: 'error', text: 'Document size must be 10 MB or smaller.' });
      return;
    }
    setUploadingDoc(true);
    try {
      const uploaded = await adminApiClient.cms.uploadDocument(file, 'holstein-employee-docs');
      const finalName = docTitle.trim() || file.name.replace(/\.[^.]+$/, '') || docCategory;
      await adminApiClient.hrm.addEmployeeDocument(empId, {
        name: finalName,
        category: docCategory,
        url: uploaded.data.secure_url,
      });
      setDocTitle('');
      setFeedback({ type: 'success', text: `Document "${finalName}" uploaded successfully.` });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-employee', empId] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-employees'] });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to upload document file.',
      });
    } finally {
      setUploadingDoc(false);
    }
  };

  const deleteDocumentMutation = useMutation({
    mutationFn: (docIndex: number) => adminApiClient.hrm.deleteEmployeeDocument(empId, docIndex),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Document removed.' });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-employee', empId] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-employees'] });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message || 'Failed to remove document.' });
    },
  });

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center rounded-2xl border border-[#E6DEC8] bg-white p-12 text-sm text-gray-500 dark:border-[#242E38] dark:bg-[#141A20]">
        Loading employee profile...
      </div>
    );
  }

  if (error || !employee) {
    return (
      <div className="space-y-4 rounded-2xl border border-[#E6DEC8] bg-white p-8 text-sm dark:border-[#242E38] dark:bg-[#141A20]">
        <button
          type="button"
          onClick={() => router.push('/hrm')}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] px-3.5 py-2 text-xs font-bold"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Staff &amp; Attendance
        </button>
        <p className="text-red-600">Employee record not found.</p>
      </div>
    );
  }

  const leaveBalanceList = Object.entries(employee.leaveBalances || {});

  return (
    <div className="flex flex-1 flex-col space-y-5">
      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6DEC8] bg-white px-5 py-4 shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push('/hrm')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-2 text-xs font-bold text-gray-700 hover:bg-[#EFE7D4] dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-200"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Employees
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">
                {employee.fullName}
              </h1>
              <span className="rounded-full bg-[#FDF3DB] px-2.5 py-0.5 text-xs font-bold text-[#8F6828] dark:bg-[#2A2213] dark:text-[#E5BD6B]">
                {formatCodeLabel(employee.employeeCode)}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  employee.employmentStatus === 'ACTIVE'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200'
                }`}
              >
                {formatLabel(employee.employmentStatus)}
              </span>
            </div>
            <p className="text-xs text-gray-500 dark:text-slate-400">
              {employee.designation} • {employee.department} • Role: {formatLabel(employee.assignedRoleCode)} • Joined {formatDate(employee.joiningDate)}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={updateMutation.isPending}
          onClick={() => updateMutation.mutate()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#1E5B32] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#174826] disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {updateMutation.isPending ? 'Saving...' : 'Save Employee Changes'}
        </button>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-semibold ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200'
              : 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left & Center Editable Form (8 cols) */}
        <div className="space-y-5 lg:col-span-8">
          {/* Personal & Contact Info */}
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
            <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
              <UserCheck className="h-4 w-4 text-[#A57C36]" /> Personal &amp; Contact Information
            </h2>
            <div className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700 dark:text-slate-300">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700 dark:text-slate-300">
                  Email Address <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700 dark:text-slate-300">
                  Mobile Number <span className="text-red-500">*</span>
                </label>
                <input
                  value={form.mobile}
                  onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700 dark:text-slate-300">
                  Alternate Phone
                </label>
                <input
                  value={form.alternateContact}
                  onChange={(e) => setForm({ ...form, alternateContact: e.target.value })}
                  placeholder="Optional"
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700 dark:text-slate-300">
                  Date of Birth
                </label>
                <input
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700 dark:text-slate-300">
                  Gender
                </label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                >
                  <option value="">Not specified</option>
                  {['MALE', 'FEMALE', 'OTHER'].map((g) => (
                    <option key={g} value={g}>{formatLabel(g)}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="mb-1 block text-xs font-bold text-gray-700 dark:text-slate-300">
                  Residential Address
                </label>
                <input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Full street address, city, state"
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
              </div>
            </div>
          </div>

          {/* Role, Department & Reporting */}
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
            <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
              <Shield className="h-4 w-4 text-[#A57C36]" /> Role, Department &amp; Work Schedule
            </h2>
            <div className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700 dark:text-slate-300">
                  System Role / Persona <span className="text-red-500">*</span>
                </label>
                <select
                  value={form.assignedRoleCode}
                  onChange={(e) => setForm({ ...form, assignedRoleCode: e.target.value })}
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                >
                  {Object.values(ROLES)
                    .filter((r) => r !== 'CUSTOMER')
                    .map((r) => (
                      <option key={r} value={r}>{formatLabel(r)}</option>
                    ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700 dark:text-slate-300">
                  Department <span className="text-red-500">*</span>
                </label>
                <select
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                >
                  {departments.map((d: DepartmentDTO) => (
                    <option key={d._id} value={d.name}>{d.name}</option>
                  ))}
                  {form.department && !departments.some((d: DepartmentDTO) => d.name === form.department) && (
                    <option value={form.department}>{form.department}</option>
                  )}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700 dark:text-slate-300">
                  Job Title / Designation <span className="text-red-500">*</span>
                </label>
                <input
                  list="hrm-designation-options"
                  value={form.designation}
                  onChange={(e) => setForm({ ...form, designation: e.target.value })}
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
                <datalist id="hrm-designation-options">
                  {designations.map((d: DesignationDTO) => (
                    <option key={d._id} value={d.name} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700 dark:text-slate-300">
                  Employment Status
                </label>
                <select
                  value={form.employmentStatus}
                  onChange={(e) => setForm({ ...form, employmentStatus: e.target.value })}
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                >
                  {EMPLOYMENT_STATUSES.map((s) => (
                    <option key={s} value={s}>{formatLabel(s)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700 dark:text-slate-300">
                  Employment Type
                </label>
                <select
                  value={form.employmentType}
                  onChange={(e) => setForm({ ...form, employmentType: e.target.value })}
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                >
                  {EMPLOYMENT_TYPES.map((t) => (
                    <option key={t} value={t}>{formatLabel(t)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700 dark:text-slate-300">
                  Joining Date
                </label>
                <input
                  type="date"
                  value={form.joiningDate}
                  onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700 dark:text-slate-300">
                  Reporting Manager
                </label>
                <select
                  value={form.reportingManagerId}
                  onChange={(e) => setForm({ ...form, reportingManagerId: e.target.value })}
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                >
                  <option value="">No Manager Assigned</option>
                  {allEmployees
                    .filter((m: EmployeeDTO) => m._id !== employee._id)
                    .map((m: EmployeeDTO) => (
                      <option key={m.userId} value={m.userId}>
                        {m.fullName} ({formatLabel(m.assignedRoleCode)})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700 dark:text-slate-300">
                  Assigned Team
                </label>
                <input
                  list="hrm-team-options"
                  value={form.teamName}
                  onChange={(e) => setForm({ ...form, teamName: e.target.value })}
                  placeholder="Select or type team name"
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
                <datalist id="hrm-team-options">
                  {teams.map((t: TeamDTO) => (
                    <option key={t._id} value={t.name} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700 dark:text-slate-300">
                  Work Shift
                </label>
                <select
                  value={form.shiftId}
                  onChange={(e) => setForm({ ...form, shiftId: e.target.value })}
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                >
                  <option value="">Default Company Shift</option>
                  {shifts.map((s: WorkShiftDTO) => (
                    <option key={s._id} value={s._id}>
                      {s.name} ({s.startTime} - {s.endTime})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Region, Territory, Sales & Emergency Details */}
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
            <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
              <MapPin className="h-4 w-4 text-[#A57C36]" /> Location, Territory &amp; Emergency Contact
            </h2>
            <div className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700 dark:text-slate-300">Region</label>
                <input
                  value={form.region}
                  onChange={(e) => setForm({ ...form, region: e.target.value })}
                  placeholder="e.g. North / Punjab"
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700 dark:text-slate-300">Area</label>
                <input
                  value={form.area}
                  onChange={(e) => setForm({ ...form, area: e.target.value })}
                  placeholder="e.g. Ludhiana"
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700 dark:text-slate-300">Territory</label>
                <input
                  value={form.territory}
                  onChange={(e) => setForm({ ...form, territory: e.target.value })}
                  placeholder="e.g. Punjab Central"
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700 dark:text-slate-300">Work Location / Office</label>
                <input
                  value={form.workLocation}
                  onChange={(e) => setForm({ ...form, workLocation: e.target.value })}
                  placeholder="e.g. New Chandigarh HQ"
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700 dark:text-slate-300">Emergency Contact Name</label>
                <input
                  value={form.emergencyName}
                  onChange={(e) => setForm({ ...form, emergencyName: e.target.value })}
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700 dark:text-slate-300">Emergency Phone</label>
                <input
                  value={form.emergencyPhone}
                  onChange={(e) => setForm({ ...form, emergencyPhone: e.target.value })}
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700 dark:text-slate-300">Relation</label>
                <input
                  value={form.emergencyRelation}
                  onChange={(e) => setForm({ ...form, emergencyRelation: e.target.value })}
                  placeholder="e.g. Spouse / Father"
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-700 dark:text-slate-300">HR Remarks / Notes</label>
                <input
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Internal notes"
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-5 border-t border-[#EFE9D8] pt-4 text-sm dark:border-[#242E38]">
              <label className="inline-flex cursor-pointer items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={form.isSalesman}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      isSalesman: e.target.checked,
                      crmAssignmentEligible: e.target.checked ? form.crmAssignmentEligible : false,
                    })
                  }
                />
                Enable in Sales / Telecalling Team
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={form.crmAssignmentEligible}
                  onChange={(e) => setForm({ ...form, crmAssignmentEligible: e.target.checked })}
                />
                Eligible for Automatic Lead Assignment
              </label>
            </div>
          </div>
        </div>

        {/* Right Column: File Document Upload + Leave Balances + Profile History (4 cols) */}
        <div className="space-y-5 lg:col-span-4">
          {/* Document Upload Box */}
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
            <h2 className="mb-1 flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
              <FileUp className="h-4 w-4 text-[#A57C36]" /> Employee Documents ({employee.documents?.length || 0})
            </h2>
            <p className="mb-4 text-xs text-gray-500 dark:text-slate-400">
              Upload ID proofs, offer letters, or licenses (PDF, Word, PNG, JPG up to 10 MB).
            </p>

            <div className="space-y-3 rounded-xl border border-[#EFE9D8] bg-[#FAF8F3] p-3.5 text-xs dark:border-[#242E38] dark:bg-[#192028]">
              <div>
                <label className="mb-1 block font-bold text-gray-700 dark:text-slate-300">Document Type</label>
                <select
                  value={docCategory}
                  onChange={(e) => setDocCategory(e.target.value)}
                  className="w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 dark:border-[#2D3844] dark:bg-[#141A20]"
                >
                  {DOC_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold text-gray-700 dark:text-slate-300">
                  Document Title (optional)
                </label>
                <input
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder={`e.g. ${employee.fullName} ${docCategory}`}
                  className="w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 dark:border-[#2D3844] dark:bg-[#141A20]"
                />
              </div>

              <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#C89F4E] to-[#A67C36] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:opacity-95">
                <FileUp className="h-4 w-4" />
                {uploadingDoc ? 'Uploading Document...' : 'Choose File & Upload Document'}
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.txt,image/png,image/jpeg,image/webp"
                  className="hidden"
                  disabled={uploadingDoc}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleDocumentFileUpload(file);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            <div className="mt-4 space-y-2">
              {(employee.documents || []).length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#E6DEC8] py-5 text-center text-xs text-gray-400 dark:border-[#2D3844]">
                  No documents uploaded yet.
                </p>
              ) : (
                (employee.documents || []).map((doc, idx) => (
                  <div
                    key={`${doc.url}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#EFE9D8] bg-[#FAF8F3] px-3 py-2.5 text-xs dark:border-[#242E38] dark:bg-[#192028]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 font-bold text-gray-900 dark:text-white">
                        <FileText className="h-3.5 w-3.5 shrink-0 text-[#A57C36]" />
                        <span className="truncate">{doc.name}</span>
                      </div>
                      <div className="text-[11px] text-gray-500">
                        {doc.category} • {doc.uploadedAt ? formatDate(doc.uploadedAt) : 'Uploaded'}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <a
                        href={doc.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-500/15 dark:text-blue-300"
                      >
                        <ExternalLink className="h-3 w-3" /> Open
                      </a>
                      <button
                        type="button"
                        onClick={() => deleteDocumentMutation.mutate(idx)}
                        title="Remove Document"
                        className="rounded-lg bg-red-50 p-1.5 text-red-600 hover:bg-red-100 dark:bg-red-500/15 dark:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Leave Balances */}
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
              <Calendar className="h-4 w-4 text-[#A57C36]" /> Leave Balance Summary
            </h2>
            {leaveBalanceList.length === 0 ? (
              <p className="text-xs text-gray-400">Standard leave quotas apply.</p>
            ) : (
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                {leaveBalanceList.map(([code, bal]) => (
                  <div
                    key={code}
                    className="rounded-xl border border-[#EFE9D8] bg-[#FAF8F3] p-2.5 dark:border-[#242E38] dark:bg-[#192028]"
                  >
                    <div className="font-bold text-[#A57C36]">{code}</div>
                    <div className="mt-1 text-lg font-extrabold text-gray-900 dark:text-white">
                      {bal.available ?? Math.max(0, bal.total - bal.used)}
                    </div>
                    <div className="text-[10px] text-gray-500">
                      {bal.used} used / {bal.total}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Profile History */}
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
              <History className="h-4 w-4 text-[#A57C36]" /> Activity Timeline
            </h2>
            <div className="max-h-56 space-y-2 overflow-y-auto pr-1 text-xs">
              {(employee.history || []).length === 0 ? (
                <p className="text-gray-400">No history events recorded.</p>
              ) : (
                [...(employee.history || [])].reverse().map((h, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-[#EFE9D8] bg-[#FAF8F3] px-3 py-2 dark:border-[#242E38] dark:bg-[#192028]"
                  >
                    <div className="flex items-center justify-between font-bold text-gray-800 dark:text-white">
                      <span className="inline-flex items-center gap-1">
                        <Check className="h-3 w-3 text-[#1E5B32]" /> {formatLabel(h.action)}
                      </span>
                      <span className="text-[10px] font-normal text-gray-500">
                        {formatDate(h.at, true)}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-gray-600 dark:text-slate-300">
                      {h.detail} {h.byName ? `— by ${h.byName}` : ''}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

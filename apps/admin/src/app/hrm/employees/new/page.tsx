'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Save, UserPlus } from 'lucide-react';
import { EMPLOYMENT_TYPES, ROLES } from '@holstein/constants';
import type { DepartmentDTO, DesignationDTO, EmployeeDTO, TeamDTO } from '@holstein/shared-types';
import { adminApiClient } from '@/lib/api';
import { formatLabel } from '@/lib/formatLabel';
import { normalizeIndianPhone, validateHrmEmployeeForm } from '@/lib/validation';

export default function NewEmployeePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [empForm, setEmpForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    alternateContact: '',
    password: 'Password@123',
    dateOfBirth: '',
    gender: 'MALE',
    department: 'Sales & Distribution',
    designation: 'Sales Officer',
    reportingManagerId: '',
    teamName: '',
    region: 'Punjab',
    area: '',
    territory: '',
    workLocation: 'New Chandigarh HQ',
    employmentStatus: 'ACTIVE',
    employmentType: 'FULL_TIME',
    assignedRoleCode: ROLES.EMPLOYEE as string,
    address: '',
    isSalesman: false,
    crmAssignmentEligible: false,
  });

  const { data: employees = [] } = useQuery({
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

  const createEmp = useMutation({
    mutationFn: () => {
      validateHrmEmployeeForm(empForm);
      return adminApiClient.hrm.createEmployee({
        ...empForm,
        fullName: empForm.fullName.trim(),
        email: empForm.email.trim().toLowerCase(),
        mobile: normalizeIndianPhone(empForm.mobile),
        department: empForm.department.trim(),
        designation: empForm.designation.trim(),
        dateOfBirth: empForm.dateOfBirth || undefined,
        reportingManagerId: empForm.reportingManagerId || undefined,
      });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-employees'] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['crm-sales-team'] });
      router.push(`/hrm/employees/${res.data._id}`);
    },
    onError: (e: Error) => setErrorMsg(e.message || 'Could not create employee record.'),
  });

  return (
    <div className="flex flex-1 flex-col space-y-5">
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
            <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900 dark:text-white">
              <UserPlus className="h-5 w-5 text-[#A57C36]" /> Add New Employee
            </h1>
            <p className="text-xs text-gray-500 dark:text-slate-400">
              Creates a unified staff account with role access, attendance profile &amp; optional CRM team link.
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={createEmp.isPending}
          onClick={() => createEmp.mutate()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#1E5B32] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#174826] disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {createEmp.isPending ? 'Saving...' : 'Create Employee & Open Profile'}
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      <div className="rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-xs dark:border-[#242E38] dark:bg-[#141A20]">
        <div className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold">Full Name <span className="text-red-500">*</span></label>
            <input
              placeholder="e.g.Gurpreet Singh"
              value={empForm.fullName}
              onChange={(e) => setEmpForm({ ...empForm, fullName: e.target.value })}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Email Address <span className="text-red-500">*</span></label>
            <input
              type="email"
              placeholder="name@holstein.in"
              value={empForm.email}
              onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Mobile Number <span className="text-red-500">*</span></label>
            <input
              placeholder="10-digit mobile"
              value={empForm.mobile}
              onChange={(e) => setEmpForm({ ...empForm, mobile: e.target.value })}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Initial Password <span className="text-red-500">*</span></label>
            <input
              type="password"
              value={empForm.password}
              onChange={(e) => setEmpForm({ ...empForm, password: e.target.value })}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Date of Birth</label>
            <input
              type="date"
              value={empForm.dateOfBirth}
              onChange={(e) => setEmpForm({ ...empForm, dateOfBirth: e.target.value })}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Gender</label>
            <select
              value={empForm.gender}
              onChange={(e) => setEmpForm({ ...empForm, gender: e.target.value })}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            >
              {['MALE', 'FEMALE', 'OTHER'].map((g) => (
                <option key={g} value={g}>{formatLabel(g)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Department <span className="text-red-500">*</span></label>
            <select
              value={empForm.department}
              onChange={(e) => setEmpForm({ ...empForm, department: e.target.value })}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            >
              {departments.map((d: DepartmentDTO) => (
                <option key={d._id} value={d.name}>{d.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Designation <span className="text-red-500">*</span></label>
            <input
              list="new-emp-desig"
              value={empForm.designation}
              onChange={(e) => setEmpForm({ ...empForm, designation: e.target.value })}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
            <datalist id="new-emp-desig">
              {designations.map((d: DesignationDTO) => <option key={d._id} value={d.name} />)}
            </datalist>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">System Role / Persona <span className="text-red-500">*</span></label>
            <select
              value={empForm.assignedRoleCode}
              onChange={(e) => setEmpForm({ ...empForm, assignedRoleCode: e.target.value })}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            >
              {Object.values(ROLES)
                .filter((r) => r !== 'CUSTOMER' && r !== 'DEALER')
                .map((r) => (
                  <option key={r} value={r}>{formatLabel(r)}</option>
                ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Employment Type</label>
            <select
              value={empForm.employmentType}
              onChange={(e) => setEmpForm({ ...empForm, employmentType: e.target.value })}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            >
              {EMPLOYMENT_TYPES.map((t) => <option key={t} value={t}>{formatLabel(t)}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Reporting Manager</label>
            <select
              value={empForm.reportingManagerId}
              onChange={(e) => setEmpForm({ ...empForm, reportingManagerId: e.target.value })}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            >
              <option value="">No Manager Assigned</option>
              {employees.map((e: EmployeeDTO) => (
                <option key={e.userId} value={e.userId}>
                  {e.fullName} ({formatLabel(e.assignedRoleCode)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Team Name</label>
            <input
              list="new-emp-teams"
              value={empForm.teamName}
              onChange={(e) => setEmpForm({ ...empForm, teamName: e.target.value })}
              placeholder="Optional team"
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
            <datalist id="new-emp-teams">
              {teams.map((t: TeamDTO) => <option key={t._id} value={t.name} />)}
            </datalist>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Region</label>
            <input
              value={empForm.region}
              onChange={(e) => setEmpForm({ ...empForm, region: e.target.value })}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Area</label>
            <input
              value={empForm.area}
              onChange={(e) => setEmpForm({ ...empForm, area: e.target.value })}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Territory</label>
            <input
              value={empForm.territory}
              onChange={(e) => setFormTerritory(empForm, setEmpForm, e.target.value)}
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="mb-1 block text-xs font-bold">Address</label>
            <input
              value={empForm.address}
              onChange={(e) => setEmpForm({ ...empForm, address: e.target.value })}
              placeholder="Full residential address"
              className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
            />
          </div>
        </div>

        <label className="mt-5 inline-flex cursor-pointer items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={empForm.isSalesman}
            onChange={(e) =>
              setEmpForm({
                ...empForm,
                isSalesman: e.target.checked,
                crmAssignmentEligible: e.target.checked,
              })
            }
          />
          Enable Sales / Telecalling Profile &amp; Lead Auto-Assignment
        </label>
      </div>
    </div>
  );
}

function setFormTerritory<T extends { territory: string }>(
  form: T,
  setter: React.Dispatch<React.SetStateAction<T>>,
  val: string,
) {
  setter({ ...form, territory: val });
}

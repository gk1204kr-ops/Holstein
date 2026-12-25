'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CheckSquare, RotateCcw, Save, ShieldCheck, Square, Trash2, Users, X } from 'lucide-react';
import {
  DEFAULT_ROLE_PERMISSIONS,
  MODULES,
  ModuleCode,
  PERMISSION_ACTIONS,
  PermissionAction,
  ROLES,
  RoleCode,
} from '@holstein/constants';
import type { RoleDTO } from '@holstein/shared-types';
import { adminApiClient } from '@/lib/api';
import { useAdminAuthStore } from '@/store/adminAuthStore';
import { formatCodeLabel, formatLabel } from '@/lib/formatLabel';

const ALL_MODULES = Object.values(MODULES) as ModuleCode[];
const ALL_ACTIONS = Object.values(PERMISSION_ACTIONS) as PermissionAction[];

const MODULE_GROUPS: Array<{ title: string; modules: ModuleCode[] }> = [
  {
    title: 'Core & Organization',
    modules: [
      MODULES.DASHBOARD,
      MODULES.USERS,
      MODULES.ROLES,
      MODULES.PERMISSIONS,
      MODULES.ORGANIZATIONS,
      MODULES.BRANCHES,
      MODULES.REGIONS,
      MODULES.EMPLOYEES,
      MODULES.SETTINGS,
      MODULES.AUDIT_LOGS,
      MODULES.NOTIFICATIONS,
      MODULES.REPORTS,
    ],
  },
  {
    title: 'E-Commerce, Catalog & Orders',
    modules: [
      MODULES.PRODUCTS,
      MODULES.CATEGORIES,
      MODULES.INVENTORY,
      MODULES.STOCK_MOVEMENTS,
      MODULES.ORDERS,
      MODULES.PAYMENTS,
      MODULES.REFUNDS,
      MODULES.INVOICES,
      MODULES.PROMOTIONS,
      MODULES.CUSTOMERS,
      MODULES.DEALERS,
    ],
  },
  {
    title: 'Dairy, Veterinary & Milk Operations',
    modules: [
      MODULES.FARMS,
      MODULES.ANIMALS,
      MODULES.PEDIGREE,
      MODULES.BREEDING,
      MODULES.VETERINARY,
      MODULES.MEDICINES,
      MODULES.MILK_COLLECTION,
      MODULES.MILK_QUALITY,
    ],
  },
  {
    title: 'Sales CRM, HRM & Website CMS',
    modules: [
      MODULES.SALES_CRM,
      MODULES.ADVANCED_CRM,
      MODULES.LEADS,
      MODULES.CRM_TASKS,
      MODULES.SALES_PLANS,
      MODULES.SALES_TARGETS,
      MODULES.SALES_VISITS,
      MODULES.ENQUIRIES,
      MODULES.HRMS,
      MODULES.ATTENDANCE,
      MODULES.LEAVES,
      MODULES.HOLIDAYS,
      MODULES.CMS,
      MODULES.TESTIMONIALS,
      MODULES.BANNERS,
    ],
  },
];

type PermissionMap = Partial<Record<ModuleCode, PermissionAction[]>>;

function roleToMap(role: RoleDTO): PermissionMap {
  const map: PermissionMap = {};
  for (const grant of role.permissions || []) {
    if (grant.actions && grant.actions.length > 0) {
      map[grant.module] = [...grant.actions];
    }
  }
  return map;
}

export default function UsersAndRolesPage() {
  const queryClient = useQueryClient();
  const currentUser = useAdminAuthStore((s) => s.user);
  const isSuperAdmin = currentUser?.roleCode === ROLES.SUPER_ADMIN;

  const [activeTab, setActiveTab] = useState<'RBAC' | 'USERS'>('RBAC');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [moduleFilter, setModuleFilter] = useState('');

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: 'Password@123',
    roleCode: ROLES.SALESMAN as string,
  });

  const {
    data: usersRes,
    isLoading: usersLoading,
    isError: usersError,
  } = useQuery({
    queryKey: ['admin-users'],
    queryFn: async () => adminApiClient.erp.getUsers({ limit: 100 }),
  });

  const {
    data: roles = [],
    isLoading: rolesLoading,
    isError: rolesError,
  } = useQuery({
    queryKey: ['admin-roles'],
    queryFn: async () => (await adminApiClient.erp.getRoles()).data,
  });

  const { data: branches = [] } = useQuery({
    queryKey: ['admin-branches'],
    queryFn: async () => (await adminApiClient.erp.getBranches()).data,
  });

  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [draftMap, setDraftMap] = useState<PermissionMap>({});

  const selectedRole = useMemo(
    () => roles.find((r) => r._id === selectedRoleId) || roles.find((r) => r.code !== ROLES.SUPER_ADMIN) || roles[0],
    [roles, selectedRoleId],
  );

  useEffect(() => {
    if (!selectedRole) return;
    if (!selectedRoleId) {
      setSelectedRoleId(selectedRole._id);
    }
    setDraftMap(roleToMap(selectedRole));
  }, [selectedRole?._id]);

  const selectRole = (role: RoleDTO) => {
    setSelectedRoleId(role._id);
    setDraftMap(roleToMap(role));
    setFeedback(null);
  };

  const toggleModuleAccess = (mod: ModuleCode) => {
    if (!selectedRole || selectedRole.code === ROLES.SUPER_ADMIN) return;
    setDraftMap((prev) => {
      const current = prev[mod] || [];
      if (current.length > 0) {
        const next = { ...prev };
        delete next[mod];
        return next;
      }
      return {
        ...prev,
        [mod]: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE],
      };
    });
  };

  const toggleModuleAction = (mod: ModuleCode, action: PermissionAction) => {
    if (!selectedRole || selectedRole.code === ROLES.SUPER_ADMIN) return;
    setDraftMap((prev) => {
      const current = new Set<PermissionAction>(prev[mod] || []);
      if (current.has(action)) {
        current.delete(action);
        // Removing VIEW revokes dependent mutations so UI & API stay consistent
        if (action === PERMISSION_ACTIONS.VIEW) {
          current.clear();
        }
      } else {
        current.add(action);
        if (action !== PERMISSION_ACTIONS.VIEW) {
          current.add(PERMISSION_ACTIONS.VIEW);
        }
      }
      const next = { ...prev };
      if (current.size === 0) {
        delete next[mod];
      } else {
        next[mod] = ALL_ACTIONS.filter((a) => current.has(a));
      }
      return next;
    });
  };

  const applyPreset = (mode: 'FULL' | 'VIEW_ONLY' | 'DEFAULT' | 'CLEAR') => {
    if (!selectedRole || selectedRole.code === ROLES.SUPER_ADMIN) return;
    if (mode === 'CLEAR') {
      setDraftMap({});
      return;
    }
    if (mode === 'VIEW_ONLY') {
      const next: PermissionMap = {};
      ALL_MODULES.forEach((m) => {
        next[m] = [PERMISSION_ACTIONS.VIEW];
      });
      setDraftMap(next);
      return;
    }
    if (mode === 'FULL') {
      const next: PermissionMap = {};
      ALL_MODULES.forEach((m) => {
        next[m] = [...ALL_ACTIONS];
      });
      setDraftMap(next);
      return;
    }
    const defaults = DEFAULT_ROLE_PERMISSIONS[selectedRole.code as RoleCode] || {};
    const cloned: PermissionMap = {};
    Object.entries(defaults).forEach(([k, v]) => {
      if (v && v.length > 0) cloned[k as ModuleCode] = [...v];
    });
    setDraftMap(cloned);
  };

  const savePermissions = useMutation({
    mutationFn: () => {
      if (!selectedRole) throw new Error('Select a role persona first');
      const permissionsPayload = Object.entries(draftMap)
        .filter(([, actions]) => actions && actions.length > 0)
        .map(([module, actions]) => ({ module, actions }));
      return adminApiClient.erp.updateRolePermissions(selectedRole._id, permissionsPayload);
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin-roles'] });
      setFeedback({
        type: 'success',
        text: `Saved module permissions for persona "${res.data.name}" (${res.data.permissions.length} modules granted).`,
      });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message || 'Failed to update role permissions' });
    },
  });

  const createUser = useMutation({
    mutationFn: () => {
      const name = form.name.trim();
      const email = form.email.trim().toLowerCase();
      const normalizedPhone = form.phone
        .replace(/[\s()-]/g, '')
        .replace(/^\+?91(?=\d{10}$)/, '')
        .replace(/^0(?=\d{10}$)/, '');
      const password = form.password.trim() || 'Password@123';

      if (name.length < 2) {
        throw new Error('Please enter the employee full name (at least 2 characters).');
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new Error('Please enter a valid email address.');
      }
      if (!/^[6-9]\d{9}$/.test(normalizedPhone)) {
        throw new Error('Please enter a valid 10-digit Indian mobile number.');
      }
      if (password.length < 8) {
        throw new Error('Password must be at least 8 characters.');
      }
      return adminApiClient.erp.createUser({
        name,
        email,
        phone: normalizedPhone,
        password,
        roleCode: form.roleCode,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-employees'] });
      queryClient.invalidateQueries({ queryKey: ['crm-sales-team'] });
      setForm({ ...form, name: '', email: '', phone: '', password: 'Password@123' });
      setFeedback({ type: 'success', text: 'Enterprise employee account created successfully.' });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message || 'Failed to create employee account' });
    },
  });

  const updateUserRole = useMutation({
    mutationFn: ({ id, roleCode, isActive }: { id: string; roleCode?: string; isActive?: boolean }) =>
      adminApiClient.erp.updateUser(id, { ...(roleCode ? { roleCode } : {}), ...(typeof isActive === 'boolean' ? { isActive } : {}) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      setFeedback({ type: 'success', text: 'User persona assignment updated.' });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message || 'Failed to update user role' });
    },
  });

  const deleteUserMutation = useMutation({
    mutationFn: (id: string) => adminApiClient.erp.deleteUser(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-employees'] });
      queryClient.invalidateQueries({ queryKey: ['crm-sales-team'] });
      queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
      setFeedback({
        type: 'success',
        text: 'User account removed. You can restore it within 30 days from Audit Logs.',
      });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message || 'Failed to delete user' });
    },
  });

  const grantedModulesCount = Object.keys(draftMap).length;
  const queryError = usersError || rolesError;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Users &amp; Access Permissions</h1>
          <p className="text-xs text-gray-600 dark:text-slate-400">
            Manage team accounts, branch locations, and control which sections each staff role can view or update.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('RBAC')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === 'RBAC'
                ? 'bg-gradient-to-r from-[#C89F4E] to-[#A67C36] text-white shadow-xs'
                : 'border border-[#E6DEC8] bg-white text-gray-700'
            }`}
          >
            <ShieldCheck className="h-4 w-4" /> Role Permissions ({roles.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('USERS')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === 'USERS'
                ? 'bg-gradient-to-r from-[#C89F4E] to-[#A67C36] text-white shadow-xs'
                : 'border border-[#E6DEC8] bg-white text-gray-700'
            }`}
          >
            <Users className="h-4 w-4" /> Team Accounts &amp; Branches ({usersRes?.data?.length ?? 0})
          </button>
        </div>
      </div>

      {queryError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          Unable to load users or role permissions. Please refresh or check that the server is running.
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl px-4 py-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'border border-green-200 bg-green-50 text-green-800'
              : 'border border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="ml-4 opacity-70 hover:opacity-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {activeTab === 'RBAC' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Persona List */}
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-sm lg:col-span-4">
            <h2 className="mb-1 text-sm font-bold text-gray-900">
              All Personas ({roles.length})
            </h2>
            <p className="mb-4 text-[11px] text-gray-500">
              Select a persona below to configure which modules and actions it can access.
            </p>

            {rolesLoading ? (
              <div className="py-8 text-center text-xs text-gray-500">Loading RBAC roles...</div>
            ) : (
              <div className="space-y-1.5">
                {roles.map((role) => {
                  const isSelected = selectedRole?._id === role._id;
                  const isRootRole = role.code === ROLES.SUPER_ADMIN;
                  return (
                    <button
                      key={role._id}
                      type="button"
                      onClick={() => selectRole(role)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                        isSelected
                          ? 'border-[#C89F4E] bg-gradient-to-r from-[#C89F4E] to-[#A67C36] font-bold text-white shadow-xs'
                          : 'border-[#EFE9D8] bg-[#FAF8F3] text-gray-800 hover:border-[#C89F4E]/60'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-bold">{role.name}</div>
                        <div
                          className={`text-[10px] ${
                            isSelected ? 'text-[#FFFBF2]/90' : 'text-gray-500'
                          }`}
                        >
                          {role.code}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : 'bg-[#FDF3DB] text-[#8F6828]'
                        }`}
                      >
                        {isRootRole ? 'Full Access' : `${role.permissions.length} modules`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Module Permission Matrix Editor */}
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-sm lg:col-span-8">
            {!selectedRole ? (
              <div className="py-12 text-center text-xs text-gray-500">
                Select a persona on the left to assign module access.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFE9D8] pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold text-gray-900">
                        Module Access: {selectedRole.name}
                      </h2>
                      <span className="rounded-full bg-[#FDF3DB] px-2.5 py-0.5 text-[10px] font-bold text-[#8F6828]">
                        {grantedModulesCount} / {ALL_MODULES.length} Modules
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-gray-500">
                      {selectedRole.code === ROLES.SUPER_ADMIN
                        ? 'Super Admin always retains full unrestricted access to every system module.'
                        : isSuperAdmin
                          ? 'Toggle module access or individual actions below, then click Save Permissions.'
                          : 'Viewing persona grants. Sign in as Super Admin to modify permissions.'}
                    </p>
                  </div>

                  {selectedRole.code !== ROLES.SUPER_ADMIN && isSuperAdmin && (
                    <button
                      type="button"
                      onClick={() => savePermissions.mutate()}
                      disabled={savePermissions.isPending}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5B32] px-4 py-2 text-xs font-bold text-white shadow-xs hover:opacity-95 disabled:opacity-50"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {savePermissions.isPending ? 'Saving...' : 'Save Permissions'}
                    </button>
                  )}
                </div>

                {/* Controls & Presets */}
                <div className="my-4 flex flex-wrap items-center justify-between gap-3">
                  <input
                    value={moduleFilter}
                    onChange={(e) => setModuleFilter(e.target.value)}
                    placeholder="Filter modules (e.g. PRODUCTS, ORDERS, FARMS)..."
                    className="w-full max-w-xs rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-3 py-1.5 text-xs outline-none focus:border-[#C89F4E]"
                  />

                  {selectedRole.code !== ROLES.SUPER_ADMIN && isSuperAdmin && (
                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => applyPreset('VIEW_ONLY')}
                        className="rounded-lg border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-1 font-semibold text-gray-700 hover:border-[#C89F4E]"
                      >
                        View All
                      </button>
                      <button
                        type="button"
                        onClick={() => applyPreset('FULL')}
                        className="rounded-lg border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-1 font-semibold text-gray-700 hover:border-[#C89F4E]"
                      >
                        Grant Full
                      </button>
                      <button
                        type="button"
                        onClick={() => applyPreset('DEFAULT')}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-1 font-semibold text-[#8F6828] hover:border-[#C89F4E]"
                      >
                        <RotateCcw className="h-3 w-3" /> Reset Default
                      </button>
                      <button
                        type="button"
                        onClick={() => applyPreset('CLEAR')}
                        className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 font-semibold text-red-700 hover:bg-red-100"
                      >
                        Clear All
                      </button>
                    </div>
                  )}
                </div>

                {/* Module Matrix by Group */}
                <div className="max-h-[540px] space-y-5 overflow-y-auto pr-1">
                  {MODULE_GROUPS.map((group) => {
                    const mods = group.modules.filter((m) =>
                      m.toLowerCase().includes(moduleFilter.trim().toLowerCase()),
                    );
                    if (mods.length === 0) return null;

                    return (
                      <div key={group.title} className="overflow-hidden rounded-xl border border-[#EFE9D8]">
                        <div className="bg-[#FDF3DB]/70 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-[#8F6828]">
                          {group.title}
                        </div>
                        <div className="divide-y divide-[#EFE9D8]">
                          {mods.map((mod) => {
                            const actions =
                              selectedRole.code === ROLES.SUPER_ADMIN
                                ? ALL_ACTIONS
                                : draftMap[mod] || [];
                            const isEnabled = actions.length > 0;
                            const disabled = selectedRole.code === ROLES.SUPER_ADMIN || !isSuperAdmin;

                            return (
                              <div
                                key={mod}
                                className="flex flex-col gap-2.5 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                              >
                                <button
                                  type="button"
                                  disabled={disabled}
                                  onClick={() => toggleModuleAccess(mod)}
                                  className="flex items-center gap-2.5 text-left disabled:cursor-default"
                                >
                                  {isEnabled ? (
                                    <CheckSquare className="h-4 w-4 shrink-0 text-[#A57C36]" />
                                  ) : (
                                    <Square className="h-4 w-4 shrink-0 text-gray-400" />
                                  )}
                                  <span
                                    className={`font-semibold ${
                                      isEnabled ? 'text-gray-900' : 'text-gray-500'
                                    }`}
                                  >
                                    {formatLabel(mod)}
                                  </span>
                                </button>

                                <div className="flex flex-wrap gap-1.5">
                                  {ALL_ACTIONS.map((action) => {
                                    const checked = actions.includes(action);
                                    return (
                                      <button
                                        key={action}
                                        type="button"
                                        disabled={disabled}
                                        onClick={() => toggleModuleAction(mod, action)}
                                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold transition disabled:opacity-75 ${
                                          checked
                                            ? 'border-[#C89F4E] bg-[#C89F4E] text-white'
                                            : 'border-[#E6DEC8] bg-[#FAF8F3] text-gray-500 hover:border-[#C89F4E]'
                                        }`}
                                      >
                                        {checked && <Check className="h-2.5 w-2.5" />}
                                        {action}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {activeTab === 'USERS' && (
        <div className="space-y-6">
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              setFeedback(null);
              createUser.mutate();
            }}
            className="grid items-end gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs shadow-sm sm:grid-cols-2 lg:grid-cols-6 dark:border-[#242E38] dark:bg-[#141A20]"
          >
            <div>
              <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                placeholder="e.g. Neha Sharma"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-gray-900 dark:border-[#242E38] dark:bg-[#0D1117] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                Email Address <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                placeholder="name@holstein.in"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-gray-900 dark:border-[#242E38] dark:bg-[#0D1117] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                Mobile Number <span className="text-red-500">*</span>
              </label>
              <input
                placeholder="10-digit mobile"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-gray-900 dark:border-[#242E38] dark:bg-[#0D1117] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                Password <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                placeholder="Min 8 characters"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-gray-900 dark:border-[#242E38] dark:bg-[#0D1117] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-gray-700 dark:text-slate-300">
                Staff Role
              </label>
              <select
                value={form.roleCode}
                onChange={(e) => setForm({ ...form, roleCode: e.target.value })}
                className="w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-gray-900 dark:border-[#242E38] dark:bg-[#0D1117] dark:text-white"
              >
                {Object.values(ROLES)
                  .filter((r) => r !== 'CUSTOMER')
                  .map((r) => (
                    <option key={r} value={r}>
                      {formatLabel(r)}
                    </option>
                  ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={createUser.isPending}
              className="rounded-xl bg-gradient-to-r from-[#C89F4E] to-[#A67C36] px-4 py-2.5 font-bold text-white shadow-xs disabled:opacity-50"
            >
              {createUser.isPending ? 'Creating...' : '+ Create Account'}
            </button>
          </form>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-sm dark:border-[#242E38] dark:bg-[#141A20] lg:col-span-2">
              <h2 className="mb-3 text-base font-bold text-gray-900 dark:text-white">
                Enterprise Users ({usersRes?.data?.length ?? 0})
              </h2>
              {usersLoading ? (
                <div className="py-8 text-center text-xs text-gray-500 dark:text-slate-400">
                  Loading enterprise accounts...
                </div>
              ) : (
                <div className="divide-y divide-[#EFE9D8] text-xs dark:divide-[#242E38]">
                  {(usersRes?.data || []).map((u) => (
                    <div
                      key={u._id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div>
                        <div className="font-bold text-gray-900 dark:text-white">{u.name}</div>
                        <div className="text-gray-500 dark:text-slate-400">
                          {u.email} • {u.phone}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {isSuperAdmin && u.roleCode !== ROLES.SUPER_ADMIN ? (
                          <select
                            aria-label={`Assign role for ${u.name}`}
                            value={u.roleCode}
                            onChange={(e) =>
                              updateUserRole.mutate({ id: u._id, roleCode: e.target.value })
                            }
                            className="rounded-lg border border-[#E6DEC8] bg-[#FDF3DB] px-2.5 py-1 text-[11px] font-bold text-[#8F6828] dark:border-[#3A301D] dark:bg-[#2A2213] dark:text-[#E5C17B]"
                          >
                            {Object.values(ROLES)
                              .filter((r) => r !== 'CUSTOMER')
                              .map((r) => (
                                <option key={r} value={r}>
                                  {formatLabel(r)}
                                </option>
                              ))}
                          </select>
                        ) : (
                          <span className="rounded-full bg-[#FDF3DB] px-2.5 py-0.5 font-semibold text-[#8F6828] dark:bg-[#2A2213] dark:text-[#E5C17B]">
                            {formatLabel(u.roleCode)}
                          </span>
                        )}
                        {u._id !== currentUser?._id && u.roleCode !== ROLES.SUPER_ADMIN && (
                          <button
                            type="button"
                            disabled={deleteUserMutation.isPending}
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Delete user "${u.name}"? You can revert this deletion within 30 days from Audit Logs.`,
                                )
                              ) {
                                deleteUserMutation.mutate(u._id);
                              }
                            }}
                            title="Delete user (recoverable 30 days)"
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                          >
                            <Trash2 className="h-3 w-3" /> Delete
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
              <h2 className="mb-3 text-base font-bold text-gray-900 dark:text-white">
                Active Branches ({branches.length})
              </h2>
              <div className="space-y-2 text-xs">
                {branches.map((b) => (
                  <div
                    key={b._id}
                    className="flex justify-between border-b border-[#EFE9D8] py-2 dark:border-[#242E38]"
                  >
                    <span className="font-semibold text-gray-900 dark:text-white">
                      {b.name} ({formatCodeLabel(b.code)})
                    </span>
                    <span className="text-gray-500 dark:text-slate-400">
                      {b.city}, {b.state}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

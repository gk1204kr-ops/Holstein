'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { Sparkles } from 'lucide-react';

export default function ComingSoonModulePage() {
  const { module } = useParams<{ module: string }>();
  const isHrms = module === 'hrms';

  const plannedCapabilities = isHrms
    ? [
        'Employee Lifecycle Records & Departments',
        'Attendance & Field Geo-Check-in',
        'Leave Management & Approvals',
        'Payroll Processing & Compliance',
        'Designations & Employee Documents Vault',
      ]
    : [
        'Customer Segmentation & RFM Cohorts',
        'Omnichannel Communication History',
        'Automated WhatsApp / SMS Campaigns',
        'Visual Sales Pipelines & Forecasting',
        'Dealer & Farm Retention Analytics',
      ];

  return (
    <div className="mx-auto max-w-3xl rounded-3xl border border-[#E6DEC8] bg-white p-8 shadow-sm">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF3DB] px-3 py-1 text-xs font-bold text-[#A57C36]">
        <Sparkles className="h-3.5 w-3.5" /> Roadmap Extension Module
      </span>
      <h1 className="mt-3 text-2xl font-bold text-gray-900">
        {isHrms ? 'HRMS Suite — Coming Soon' : 'Advanced CRM — Coming Soon'}
      </h1>
      <p className="mt-2 text-sm text-gray-600">
        This extension point is reserved in the Holstein RBAC & modular backend architecture for Phase 2 rollout.
      </p>
      <ul className="mt-6 space-y-2 text-sm text-gray-700">
        {plannedCapabilities.map((cap) => (
          <li key={cap} className="rounded-xl bg-[#FAF8F3] px-4 py-2.5 font-medium">
            • {cap}
          </li>
        ))}
      </ul>
    </div>
  );
}

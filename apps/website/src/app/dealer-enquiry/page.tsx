'use client';

import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { webApiClient } from '@/lib/api';

export default function DealerEnquiryPage() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    companyOrFarm: '',
    city: '',
    state: 'Punjab',
    message: '',
  });
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: () => webApiClient.erp.submitEnquiry({ ...form, type: 'DEALERSHIP' }),
    onSuccess: () => {
      setSubmitted(true);
      setError('');
    },
    onError: (err: Error) => setError(err.message),
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <span className="text-xs font-bold uppercase tracking-wider text-[#A57C36]">
        Authorized Partner Network
      </span>
      <h1 className="mt-1 text-3xl font-bold text-gray-900">Dealership & Distributorship Enquiry</h1>
      <p className="mt-2 text-sm text-gray-600">
        Submit your dealership application. All enquiries route directly to the Holstein Enterprise CRM & Admin Panel.
      </p>

      {submitted ? (
        <div className="mt-8 rounded-2xl border border-green-200 bg-green-50 p-6 text-green-800">
          Thank you! Your dealership enquiry has been recorded and assigned to our regional team.
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
          className="mt-8 space-y-4 rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-sm"
        >
          {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}
          <div className="grid gap-4 sm:grid-cols-2">
            <input
              required
              placeholder="Contact Person Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="rounded-xl border border-[#E6DEC8] px-3.5 py-2.5 text-sm"
            />
            <input
              required
              placeholder="Business / Agency Name"
              value={form.companyOrFarm}
              onChange={(e) => setForm({ ...form, companyOrFarm: e.target.value })}
              className="rounded-xl border border-[#E6DEC8] px-3.5 py-2.5 text-sm"
            />
            <input
              required
              type="email"
              placeholder="Email Address"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="rounded-xl border border-[#E6DEC8] px-3.5 py-2.5 text-sm"
            />
            <input
              required
              placeholder="10-digit Mobile Number"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="rounded-xl border border-[#E6DEC8] px-3.5 py-2.5 text-sm"
            />
            <input
              required
              placeholder="City / Tehsil"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="rounded-xl border border-[#E6DEC8] px-3.5 py-2.5 text-sm"
            />
            <input
              required
              placeholder="State"
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
              className="rounded-xl border border-[#E6DEC8] px-3.5 py-2.5 text-sm"
            />
          </div>
          <textarea
            required
            rows={4}
            placeholder="Describe your current distribution network, warehouse space, and monthly tonnage potential..."
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            className="w-full rounded-xl border border-[#E6DEC8] px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={mutation.isPending}
            className="rounded-xl bg-[#1E5B32] px-6 py-3 text-sm font-bold text-white hover:bg-[#164626]"
          >
            {mutation.isPending ? 'Submitting...' : 'Submit Dealership Enquiry'}
          </button>
        </form>
      )}
    </div>
  );
}

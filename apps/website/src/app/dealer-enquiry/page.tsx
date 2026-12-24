'use client';

import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { enquirySchema } from '@holstein/shared-validation';
import { webApiClient } from '@/lib/api';

type DealerFieldErrors = Partial<
  Record<'name' | 'companyOrFarm' | 'email' | 'phone' | 'city' | 'state' | 'message', string>
>;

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
  const [fieldErrors, setFieldErrors] = useState<DealerFieldErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: () =>
      webApiClient.erp.submitEnquiry({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        companyOrFarm: form.companyOrFarm.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        message: form.message.trim(),
        type: 'DEALERSHIP',
      }),
    onSuccess: () => {
      setSubmitted(true);
      setError('');
    },
    onError: (err: Error) => setError(err.message),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const parsed = enquirySchema.safeParse({ ...form, type: 'DEALERSHIP' });
    const next: DealerFieldErrors = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const k = issue.path[0] as keyof DealerFieldErrors;
        if (k && !next[k]) next[k] = issue.message;
      }
    }
    if (!form.companyOrFarm.trim() || form.companyOrFarm.trim().length < 2) {
      next.companyOrFarm = 'Business / agency name is required';
    }
    if (!form.city.trim() || form.city.trim().length < 2) {
      next.city = 'City / tehsil is required';
    }
    if (!form.state.trim() || form.state.trim().length < 2) {
      next.state = 'State is required';
    }
    if (Object.keys(next).length > 0) {
      setFieldErrors(next);
      return;
    }
    setFieldErrors({});
    mutation.mutate();
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <span className="text-xs font-bold uppercase tracking-wider text-[#A57C36]">
        Authorized Partner Network
      </span>
      <h1 className="mt-1 text-3xl font-bold text-gray-900">Dealership &amp; Distributorship Enquiry</h1>
      <p className="mt-2 text-sm text-gray-600">
        Submit your dealership application. All enquiries route directly to the Holstein Enterprise CRM &amp; Admin Panel.
      </p>

      {submitted ? (
        <div className="mt-8 rounded-2xl border border-green-200 bg-green-50 p-6 text-green-800">
          Thank you! Your dealership enquiry has been recorded and assigned to our regional team.
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="mt-8 space-y-4 rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-sm"
        >
          {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <input
                placeholder="Contact Person Name"
                value={form.name}
                onChange={(e) => {
                  setForm({ ...form, name: e.target.value });
                  if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }));
                }}
                className="w-full rounded-xl border border-[#E6DEC8] px-3.5 py-2.5 text-sm outline-none focus:border-[#1E5B32]"
              />
              {fieldErrors.name && <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>}
            </div>
            <div>
              <input
                placeholder="Business / Agency Name"
                value={form.companyOrFarm}
                onChange={(e) => {
                  setForm({ ...form, companyOrFarm: e.target.value });
                  if (fieldErrors.companyOrFarm) setFieldErrors((p) => ({ ...p, companyOrFarm: undefined }));
                }}
                className="w-full rounded-xl border border-[#E6DEC8] px-3.5 py-2.5 text-sm outline-none focus:border-[#1E5B32]"
              />
              {fieldErrors.companyOrFarm && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.companyOrFarm}</p>
              )}
            </div>
            <div>
              <input
                type="email"
                placeholder="Email Address"
                value={form.email}
                onChange={(e) => {
                  setForm({ ...form, email: e.target.value });
                  if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
                }}
                className="w-full rounded-xl border border-[#E6DEC8] px-3.5 py-2.5 text-sm outline-none focus:border-[#1E5B32]"
              />
              {fieldErrors.email && <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>}
            </div>
            <div>
              <input
                type="tel"
                maxLength={10}
                placeholder="10-digit Mobile Number"
                value={form.phone}
                onChange={(e) => {
                  setForm({ ...form, phone: e.target.value.replace(/\D/g, '') });
                  if (fieldErrors.phone) setFieldErrors((p) => ({ ...p, phone: undefined }));
                }}
                className="w-full rounded-xl border border-[#E6DEC8] px-3.5 py-2.5 text-sm outline-none focus:border-[#1E5B32]"
              />
              {fieldErrors.phone && <p className="mt-1 text-xs text-red-600">{fieldErrors.phone}</p>}
            </div>
            <div>
              <input
                placeholder="City / Tehsil"
                value={form.city}
                onChange={(e) => {
                  setForm({ ...form, city: e.target.value });
                  if (fieldErrors.city) setFieldErrors((p) => ({ ...p, city: undefined }));
                }}
                className="w-full rounded-xl border border-[#E6DEC8] px-3.5 py-2.5 text-sm outline-none focus:border-[#1E5B32]"
              />
              {fieldErrors.city && <p className="mt-1 text-xs text-red-600">{fieldErrors.city}</p>}
            </div>
            <div>
              <input
                placeholder="State"
                value={form.state}
                onChange={(e) => {
                  setForm({ ...form, state: e.target.value });
                  if (fieldErrors.state) setFieldErrors((p) => ({ ...p, state: undefined }));
                }}
                className="w-full rounded-xl border border-[#E6DEC8] px-3.5 py-2.5 text-sm outline-none focus:border-[#1E5B32]"
              />
              {fieldErrors.state && <p className="mt-1 text-xs text-red-600">{fieldErrors.state}</p>}
            </div>
          </div>
          <div>
            <textarea
              rows={4}
              placeholder="Describe your current distribution network, warehouse space, and monthly tonnage potential (min 10 characters)..."
              value={form.message}
              onChange={(e) => {
                setForm({ ...form, message: e.target.value });
                if (fieldErrors.message) setFieldErrors((p) => ({ ...p, message: undefined }));
              }}
              className="w-full rounded-xl border border-[#E6DEC8] px-3.5 py-2.5 text-sm outline-none focus:border-[#1E5B32]"
            />
            {fieldErrors.message && <p className="mt-1 text-xs text-red-600">{fieldErrors.message}</p>}
          </div>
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

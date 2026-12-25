'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { Eye, EyeOff } from 'lucide-react';
import {
  isValidAuthenticPhoneNumber,
  isValidVerifiedDomainEmail,
  PHONE_VALIDATION_ERROR_MESSAGE,
  websiteCustomerRegisterSchema,
} from '@holstein/shared-validation';
import { webApiClient } from '@/lib/api';

type FieldErrors = Partial<
  Record<'name' | 'username' | 'email' | 'phone' | 'password' | 'confirmPassword', string>
>;

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: '',
    username: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [checkingDomain, setCheckingDomain] = useState(false);
  const [domainVerifiedFor, setDomainVerifiedFor] = useState<string>('');

  const mutation = useMutation({
    mutationFn: () =>
      webApiClient.auth.registerCustomer({
        name: form.name.trim(),
        username: form.username.trim().toLowerCase(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        password: form.password,
      }),
    onSuccess: () => {
      router.push(`/login?registered=1&email=${encodeURIComponent(form.email.trim().toLowerCase())}`);
    },
    onError: (err: Error) => {
      const msg = err.message || 'Unable to create account';
      if (msg.toLowerCase().includes('email') || msg.toLowerCase().includes('domain')) {
        setFieldErrors((p) => ({ ...p, email: msg }));
      } else if (msg.toLowerCase().includes('phone') || msg.toLowerCase().includes('mobile')) {
        setFieldErrors((p) => ({ ...p, phone: msg }));
      }
      setApiError(msg);
    },
  });

  const verifyEmailDomainLive = async (rawEmail: string): Promise<boolean> => {
    const clean = rawEmail.trim().toLowerCase();
    if (!clean || !isValidVerifiedDomainEmail(clean)) return false;
    if (domainVerifiedFor === clean) return true;
    setCheckingDomain(true);
    try {
      await webApiClient.auth.verifyEmailDomain(clean);
      setDomainVerifiedFor(clean);
      setFieldErrors((p) => ({ ...p, email: undefined }));
      return true;
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'This email domain could not be verified. Please enter a real email address.';
      setDomainVerifiedFor('');
      setFieldErrors((p) => ({ ...p, email: msg }));
      return false;
    } finally {
      setCheckingDomain(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError('');

    const parsed = websiteCustomerRegisterSchema.safeParse({
      name: form.name,
      username: form.username,
      email: form.email,
      phone: form.phone,
      password: form.password,
    });

    const nextErrors: FieldErrors = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof FieldErrors;
        if (key && !nextErrors[key]) nextErrors[key] = issue.message;
      }
    }
    if (!nextErrors.phone && !isValidAuthenticPhoneNumber(form.phone)) {
      nextErrors.phone = PHONE_VALIDATION_ERROR_MESSAGE;
    }
    if (!form.confirmPassword) {
      nextErrors.confirmPassword = 'Please confirm your password';
    } else if (form.password !== form.confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match';
    }

    const cleanEmail = form.email.trim().toLowerCase();
    if (!nextErrors.email && fieldErrors.email && domainVerifiedFor !== cleanEmail) {
      nextErrors.email = fieldErrors.email;
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      if (!nextErrors.email && cleanEmail && isValidVerifiedDomainEmail(cleanEmail)) {
        void verifyEmailDomainLive(cleanEmail);
      }
      return;
    }

    const domainOk = await verifyEmailDomainLive(form.email);
    if (!domainOk) return;

    setFieldErrors({});
    mutation.mutate();
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-3xl border border-[#E6DEC8] bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-gray-900">Create Customer Account</h1>
        <p className="mt-1 text-sm text-gray-600">
          Register your account to order Holstein feeds online with GST invoicing.
        </p>

        {apiError && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {apiError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label className="text-xs font-semibold text-gray-700">
              Full Name / Farm Name (min 6 characters)
            </label>
            <input
              placeholder="e.g. Harpreet Dairy Farm"
              value={form.name}
              onChange={(e) => {
                setForm({ ...form, name: e.target.value });
                if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }));
              }}
              className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3.5 py-2.5 text-sm outline-none focus:border-[#1E5B32]"
            />
            {fieldErrors.name && <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>}
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-700">Username (min 6 characters)</label>
            <input
              placeholder="e.g. harpreet_dairy"
              value={form.username}
              onChange={(e) => {
                setForm({ ...form, username: e.target.value });
                if (fieldErrors.username) setFieldErrors((p) => ({ ...p, username: undefined }));
              }}
              className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3.5 py-2.5 text-sm outline-none focus:border-[#1E5B32]"
            />
            {fieldErrors.username && <p className="mt-1 text-xs text-red-600">{fieldErrors.username}</p>}
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-700">Email Address (Verified Domain Required)</label>
            <input
              type="email"
              placeholder="you@gmail.com"
              value={form.email}
              onChange={(e) => {
                setForm({ ...form, email: e.target.value });
                setDomainVerifiedFor('');
                if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
              }}
              onBlur={() => {
                if (!form.email.trim()) return;
                if (!isValidVerifiedDomainEmail(form.email)) {
                  setFieldErrors((p) => ({
                    ...p,
                    email: 'Enter a valid, authentic email address from a real domain (e.g. name@gmail.com).',
                  }));
                  return;
                }
                void verifyEmailDomainLive(form.email);
              }}
              className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3.5 py-2.5 text-sm outline-none focus:border-[#1E5B32]"
            />
            {fieldErrors.email ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
            ) : checkingDomain ? (
              <p className="mt-1 text-[11px] text-amber-700">Verifying email domain...</p>
            ) : domainVerifiedFor && domainVerifiedFor === form.email.trim().toLowerCase() ? (
              <p className="mt-1 text-[11px] font-medium text-[#1E5B32]">Verified active email domain</p>
            ) : null}
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-700">Mobile Number (Active 10-digit Indian Mobile)</label>
            <input
              type="tel"
              maxLength={10}
              placeholder="e.g. 9815012345"
              value={form.phone}
              onChange={(e) => {
                setForm({ ...form, phone: e.target.value.replace(/\D/g, '') });
                if (fieldErrors.phone) setFieldErrors((p) => ({ ...p, phone: undefined }));
              }}
              onBlur={() => {
                if (form.phone.trim() && !isValidAuthenticPhoneNumber(form.phone)) {
                  setFieldErrors((p) => ({ ...p, phone: PHONE_VALIDATION_ERROR_MESSAGE }));
                }
              }}
              className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3.5 py-2.5 text-sm outline-none focus:border-[#1E5B32]"
            />
            {fieldErrors.phone && <p className="mt-1 text-xs text-red-600">{fieldErrors.phone}</p>}
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-700">Password</label>
            <div className="relative mt-1">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Letters, numbers & special char (min 8)"
                value={form.password}
                onChange={(e) => {
                  setForm({ ...form, password: e.target.value });
                  if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
                }}
                className="w-full rounded-xl border border-[#E6DEC8] py-2.5 pl-3.5 pr-10 text-sm outline-none focus:border-[#1E5B32]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                aria-label="Toggle Password Visibility"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {fieldErrors.password ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.password}</p>
            ) : (
              <p className="mt-1 text-[11px] text-gray-500">
                Use at least 8 characters including letters, numbers, and one special character (e.g. @, #, $).
              </p>
            )}
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-700">Confirm Password</label>
            <div className="relative mt-1">
              <input
                type={showConfirm ? 'text' : 'password'}
                placeholder="Re-enter your password"
                value={form.confirmPassword}
                onChange={(e) => {
                  setForm({ ...form, confirmPassword: e.target.value });
                  if (fieldErrors.confirmPassword) {
                    setFieldErrors((p) => ({ ...p, confirmPassword: undefined }));
                  }
                }}
                className="w-full rounded-xl border border-[#E6DEC8] py-2.5 pl-3.5 pr-10 text-sm outline-none focus:border-[#1E5B32]"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                aria-label="Toggle Confirm Password Visibility"
              >
                {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {fieldErrors.confirmPassword && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.confirmPassword}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={mutation.isPending || checkingDomain}
            className="w-full rounded-xl bg-[#1E5B32] py-3 text-sm font-bold text-white transition hover:bg-[#164626] disabled:opacity-60"
          >
            {checkingDomain
              ? 'Verifying Email Domain...'
              : mutation.isPending
                ? 'Creating Account...'
                : 'Create Account'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-gray-600">
          Already registered?{' '}
          <Link href="/login" className="font-bold text-[#1E5B32] hover:underline">
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}

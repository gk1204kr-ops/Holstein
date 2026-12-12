'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { Eye, EyeOff } from 'lucide-react';
import { resetPasswordSchema } from '@holstein/shared-validation';
import { webApiClient } from '@/lib/api';

function ResetForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get('token') || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ newPassword?: string; confirmPassword?: string }>({});
  const [apiError, setApiError] = useState('');

  const mutation = useMutation({
    mutationFn: () => webApiClient.auth.resetPassword({ token, newPassword }),
    onSuccess: () => {
      router.push('/login?reset=1');
    },
    onError: (err: Error) => setApiError(err.message || 'Reset token is invalid or expired'),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setApiError('');

    const parsed = resetPasswordSchema.safeParse({ token, newPassword });
    const nextErrors: { newPassword?: string; confirmPassword?: string } = {};

    if (!token || token.length < 10) {
      setApiError('Missing or invalid password reset token. Please request a new reset link.');
      return;
    }

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'newPassword' && !nextErrors.newPassword) {
          nextErrors.newPassword = issue.message;
        }
      }
    }

    if (!confirmPassword) {
      nextErrors.confirmPassword = 'Please confirm your new password';
    } else if (newPassword !== confirmPassword) {
      nextErrors.confirmPassword = 'New password and confirmation do not match';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    mutation.mutate();
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
      {apiError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {apiError}
        </div>
      )}

      <div>
        <label className="text-xs font-semibold text-gray-700">New Password</label>
        <div className="relative mt-1">
          <input
            type={showNew ? 'text' : 'password'}
            placeholder="Min 8 chars, uppercase, lowercase & number"
            value={newPassword}
            onChange={(e) => {
              setNewPassword(e.target.value);
              if (fieldErrors.newPassword) setFieldErrors((p) => ({ ...p, newPassword: undefined }));
            }}
            className="w-full rounded-xl border border-[#E6DEC8] py-2.5 pl-3.5 pr-10 text-sm outline-none focus:border-[#1E5B32]"
          />
          <button
            type="button"
            onClick={() => setShowNew((v) => !v)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
            aria-label="Toggle New Password Visibility"
          >
            {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {fieldErrors.newPassword && (
          <p className="mt-1 text-xs text-red-600">{fieldErrors.newPassword}</p>
        )}
      </div>

      <div>
        <label className="text-xs font-semibold text-gray-700">Confirm New Password</label>
        <div className="relative mt-1">
          <input
            type={showConfirm ? 'text' : 'password'}
            placeholder="Re-enter new password"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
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
            aria-label="Toggle Confirm New Password Visibility"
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
        disabled={mutation.isPending}
        className="w-full rounded-xl bg-[#1E5B32] py-3 text-sm font-bold text-white transition hover:bg-[#164626] disabled:opacity-60"
      >
        {mutation.isPending ? 'Updating Password...' : 'Reset Password'}
      </button>

      <div className="text-center">
        <Link href="/login" className="text-xs font-semibold text-gray-600 hover:text-[#1E5B32]">
          Back to Login
        </Link>
      </div>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-3xl border border-[#E6DEC8] bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-gray-900">Reset Password</h1>
        <p className="mt-1 text-sm text-gray-600">Enter your new password below.</p>
        <Suspense fallback={<p className="mt-4 text-sm">Loading...</p>}>
          <ResetForm />
        </Suspense>
      </div>
    </div>
  );
}

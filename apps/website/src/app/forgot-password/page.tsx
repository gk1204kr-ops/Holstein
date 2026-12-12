'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMutation } from '@tanstack/react-query';
import { forgotPasswordSchema } from '@holstein/shared-validation';
import { webApiClient } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [apiError, setApiError] = useState('');
  const [resultMsg, setResultMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const mutation = useMutation({
    mutationFn: () => webApiClient.auth.forgotPassword(email.trim().toLowerCase()),
    onSuccess: (res) => {
      const data = res.data;
      if (data.emailDelivered === false && data.reason) {
        setResultMsg({
          ok: false,
          text: `Reset token generated, but email could not be sent via SMTP: ${data.reason}`,
        });
        return;
      }
      setResultMsg({
        ok: true,
        text: data.deliveryProvider
          ? `Password reset link sent via ${data.deliveryProvider} to ${email.trim().toLowerCase()}. Please check your inbox.`
          : `If an account exists for ${email.trim().toLowerCase()}, a password reset link has been sent via SMTP.`,
      });
    },
    onError: (err: Error) => setApiError(err.message || 'Unable to process reset request'),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setApiError('');
    setResultMsg(null);
    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message || 'Enter a valid email address');
      return;
    }
    setFieldError('');
    mutation.mutate();
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-3xl border border-[#E6DEC8] bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-gray-900">Forgot Password</h1>
        <p className="mt-1 text-sm text-gray-600">
          Enter your registered email and we will send a password reset link via SMTP.
        </p>

        {apiError && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {apiError}
          </div>
        )}

        {resultMsg ? (
          <div className="mt-5 space-y-4">
            <div
              className={`rounded-xl border p-4 text-sm ${
                resultMsg.ok
                  ? 'border-green-200 bg-green-50 text-green-800'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              {resultMsg.text}
            </div>
            <Link
              href="/login"
              className="block w-full rounded-xl bg-[#1E5B32] py-3 text-center text-sm font-bold text-white"
            >
              Back to Login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <label className="text-xs font-semibold text-gray-700">Registered Email Address</label>
              <input
                type="email"
                placeholder="customer@holstein.in"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldError) setFieldError('');
                }}
                className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3.5 py-2.5 text-sm outline-none focus:border-[#1E5B32]"
              />
              {fieldError && <p className="mt-1 text-xs text-red-600">{fieldError}</p>}
            </div>

            <button
              type="submit"
              disabled={mutation.isPending}
              className="w-full rounded-xl bg-[#1E5B32] py-3 text-sm font-bold text-white transition hover:bg-[#164626] disabled:opacity-60"
            >
              {mutation.isPending ? 'Sending Reset Link...' : 'Send Reset Link'}
            </button>

            <div className="text-center">
              <Link href="/login" className="text-xs font-semibold text-gray-600 hover:text-[#1E5B32]">
                Remembered your password? Back to Login
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

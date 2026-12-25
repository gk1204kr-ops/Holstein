'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { Eye, EyeOff } from 'lucide-react';
import {
  EMAIL_DOMAIN_ERROR_MESSAGE,
  isValidVerifiedDomainEmail,
  loginSchema,
} from '@holstein/shared-validation';
import { webApiClient } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';

type LoginFieldErrors = Partial<Record<'email' | 'password', string>>;

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setSession = useAuthStore((s) => s.setSession);

  const registered = searchParams.get('registered') === '1';
  const resetDone = searchParams.get('reset') === '1';
  const prefillEmail = searchParams.get('email') || '';
  const nextPath = searchParams.get('next') || '/';

  const [email, setEmail] = useState(prefillEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    if (prefillEmail) setEmail(prefillEmail);
  }, [prefillEmail]);

  const loginMutation = useMutation({
    mutationFn: () =>
      webApiClient.auth.login({
        email: email.trim().toLowerCase(),
        password,
        portal: 'CUSTOMER',
      }),
    onSuccess: (res) => {
      setSession(res.data);
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem('holstein_just_logged_in', '1');
      }
      router.push(nextPath.startsWith('/') ? nextPath : '/');
    },
    onError: (err: Error) => setApiError(err.message || 'Invalid email or password'),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setApiError('');

    const parsed = loginSchema.safeParse({
      email,
      password,
      portal: 'CUSTOMER',
    });

    const nextErrors: LoginFieldErrors = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof LoginFieldErrors;
        if (key && !nextErrors[key]) nextErrors[key] = issue.message;
      }
    }
    if (!nextErrors.password && password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    loginMutation.mutate();
  };

  return (
    <div className="rounded-3xl border border-[#E6DEC8] bg-white p-8 shadow-sm">
      <h1 className="text-2xl font-bold text-gray-900">Customer Login</h1>
      <p className="mt-1 text-sm text-gray-600">Sign in to manage orders, cart, and addresses.</p>

      {registered && (
        <div className="mt-4 rounded-xl border border-green-200 bg-green-50 p-3 text-sm font-medium text-green-800">
          Account created successfully! Please sign in to continue to the website.
        </div>
      )}

      {resetDone && (
        <div className="mt-4 rounded-xl border border-green-200 bg-green-50 p-3 text-sm font-medium text-green-800">
          Your password has been updated. Please sign in with your new password.
        </div>
      )}

      {apiError && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {apiError}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        <div>
          <label className="text-xs font-semibold text-gray-700">Email Address</label>
          <input
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
            }}
            onBlur={() => {
              if (email.trim() && !isValidVerifiedDomainEmail(email)) {
                setFieldErrors((p) => ({ ...p, email: EMAIL_DOMAIN_ERROR_MESSAGE }));
              }
            }}
            placeholder="customer@holstein.in"
            className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3.5 py-2.5 text-sm outline-none focus:border-[#1E5B32]"
          />
          {fieldErrors.email && <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>}
        </div>

        <div>
          <label className="text-xs font-semibold text-gray-700">Password</label>
          <div className="relative mt-1">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
              }}
              placeholder="Enter your password"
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
          {fieldErrors.password && <p className="mt-1 text-xs text-red-600">{fieldErrors.password}</p>}
        </div>

        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-xs font-semibold text-[#1E5B32] hover:underline">
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={loginMutation.isPending}
          className="w-full rounded-xl bg-[#1E5B32] py-3 text-sm font-bold text-white transition hover:bg-[#164626] disabled:opacity-60"
        >
          {loginMutation.isPending ? 'Signing in...' : 'Login'}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-gray-600">
        New to Holstein?{' '}
        <Link href="/register" className="font-bold text-[#1E5B32] hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <Suspense
        fallback={
          <div className="rounded-3xl border border-[#E6DEC8] bg-white p-8 text-center text-sm text-gray-500">
            Loading login...
          </div>
        }
      >
        <LoginFormContent />
      </Suspense>
    </div>
  );
}

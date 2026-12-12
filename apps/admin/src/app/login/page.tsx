'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { adminApiClient } from '@/lib/api';
import { useAdminAuthStore } from '@/store/adminAuthStore';
import { HolsteinAdminLogo } from '@/components/HolsteinAdminLogo';

export default function AdminLoginPage() {
  const router = useRouter();
  const setSession = useAdminAuthStore((s) => s.setSession);
  const [email, setEmail] = useState('admin@holstein.in');
  const [password, setPassword] = useState('Password@123');
  const [error, setError] = useState('');

  const loginMutation = useMutation({
    mutationFn: () => adminApiClient.auth.login({ email, password, portal: 'EMPLOYEE' }),
    onSuccess: (res) => {
      setSession(res.data);
      router.replace('/');
    },
    onError: (err: Error) => setError(err.message),
  });

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7EED8] px-4">
      <div className="w-full max-w-md rounded-3xl border border-[#E6DEC8] bg-white p-8 shadow-md">
        <div className="mb-6 flex flex-col gap-1">
          <HolsteinAdminLogo variant="light" />
          <p className="mt-1 text-xs text-gray-500">Unified Employee &amp; Admin Login</p>
        </div>

        {error && <div className="mb-4 rounded-xl bg-red-50 p-3 text-xs text-red-700">{error}</div>}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loginMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="text-xs font-semibold text-gray-600">Employee Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={loginMutation.isPending}
            className="w-full rounded-xl bg-[#A57C36] py-3 text-sm font-bold text-white hover:bg-[#8D682B]"
          >
            {loginMutation.isPending ? 'Signing in...' : 'Sign In to Admin Panel'}
          </button>
        </form>

        <div className="mt-6 rounded-xl bg-[#FAF8F3] p-3 text-[11px] text-gray-600">
          Seeded accounts (Password: <code>Password@123</code>): <code>admin@holstein.in</code>,{' '}
          <code>vet@holstein.in</code>, <code>farmmanager@holstein.in</code>,{' '}
          <code>collector@holstein.in</code>
        </div>
      </div>
    </div>
  );
}

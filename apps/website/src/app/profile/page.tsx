'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { changePasswordSchema } from '@holstein/shared-validation';
import { webApiClient } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';

export default function ProfilePage() {
  const { user, hydrate } = useAuthStore();
  const queryClient = useQueryClient();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [savedMsg, setSavedMsg] = useState('');

  // Password & New Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  const { data: addresses } = useQuery({
    queryKey: ['addresses', user?._id],
    queryFn: async () => (await webApiClient.commerce.getAddresses()).data,
    enabled: Boolean(user),
  });

  const updateProfile = useMutation({
    mutationFn: () => webApiClient.request('/auth/me', { method: 'PATCH', body: JSON.stringify({ name, phone }) }),
    onSuccess: async () => {
      await hydrate();
      queryClient.invalidateQueries({ queryKey: ['addresses'] });
      setSavedMsg('Profile updated successfully.');
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: () =>
      webApiClient.auth.changePassword({
        currentPassword,
        newPassword,
      }),
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPwError('');
      setPwSuccess('Password updated successfully.');
    },
    onError: (err: Error) => {
      setPwSuccess('');
      setPwError(err.message || 'Failed to update password');
    },
  });

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');

    const parsed = changePasswordSchema.safeParse({ currentPassword, newPassword });
    if (!parsed.success) {
      setPwError(parsed.error.issues[0]?.message || 'Check password fields');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwError('New password and confirmation do not match');
      return;
    }
    changePasswordMutation.mutate();
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-sm text-gray-600">Please login to manage your profile.</p>
        <Link href="/login" className="mt-4 inline-block rounded-xl bg-[#1E5B32] px-5 py-2.5 text-sm font-bold text-white">
          Go to Login
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold text-gray-900">Customer Profile</h1>
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-6">
          <h2 className="text-lg font-bold text-gray-900">Account Details</h2>
          <div className="mt-4 space-y-3">
            <div>
              <label className="text-xs font-semibold text-gray-600">Full Name</label>
              <input
                value={name || user.name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-600">Email</label>
              <input
                value={user.email}
                disabled
                className="mt-1 w-full rounded-xl border bg-gray-50 px-3 py-2 text-sm text-gray-500"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-600">Mobile Phone</label>
              <input
                value={phone || user.phone || ''}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => updateProfile.mutate()}
              className="rounded-xl bg-[#1E5B32] px-5 py-2.5 text-sm font-semibold text-white"
            >
              Save Changes
            </button>
            {savedMsg && <p className="text-xs text-[#1E5B32]">{savedMsg}</p>}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-gray-900">Password &amp; New Password</h2>
            <Link href="/forgot-password" className="text-xs font-semibold text-[#1E5B32] hover:underline">
              Forgot Password?
            </Link>
          </div>
          <form onSubmit={handlePasswordSubmit} noValidate className="mt-4 space-y-3">
            {pwError && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                {pwError}
              </div>
            )}
            {pwSuccess && (
              <div className="rounded-xl border border-green-200 bg-green-50 p-2.5 text-xs text-green-800">
                {pwSuccess}
              </div>
            )}
            <div>
              <label className="text-xs font-semibold text-gray-600">Current Password</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-600">New Password</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 8 chars, uppercase, lowercase & number"
                className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-600">Confirm New Password</label>
              <input
                type="password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={changePasswordMutation.isPending}
              className="rounded-xl bg-[#1E5B32] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {changePasswordMutation.isPending ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>

        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-6 md:col-span-2">
          <h2 className="text-lg font-bold text-gray-900">Saved Addresses</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {(addresses || []).map((a) => (
              <div key={a._id} className="rounded-xl border border-[#EFE9D8] p-3 text-sm">
                <div className="font-semibold text-gray-900">
                  {a.label} — {a.recipientName}
                </div>
                <div className="text-xs text-gray-600">
                  {a.line1}, {a.city}, {a.state} - {a.pincode}
                </div>
              </div>
            ))}
            {(!addresses || addresses.length === 0) && (
              <p className="text-xs text-gray-500">No saved delivery addresses yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

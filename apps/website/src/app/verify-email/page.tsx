'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { webApiClient } from '@/lib/api';

function VerifyRunner() {
  const params = useSearchParams();
  const token = params.get('token') || '';
  const [status, setStatus] = useState('Verifying email...');

  useEffect(() => {
    if (!token) {
      setStatus('Missing verification token.');
      return;
    }
    webApiClient.auth
      .verifyEmail(token)
      .then(() => setStatus('Your email is now verified!'))
      .catch((err) => setStatus(err.message || 'Verification failed.'));
  }, [token]);

  return <p className="mt-4 text-sm text-gray-700">{status}</p>;
}

export default function VerifyEmailPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-3xl border border-[#E6DEC8] bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-gray-900">Email Verification</h1>
        <Suspense fallback={<p className="mt-4 text-sm">Loading...</p>}>
          <VerifyRunner />
        </Suspense>
      </div>
    </div>
  );
}

'use client';

import React, { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';

export default function LegacyModuleRedirectPage() {
  const { module } = useParams<{ module: string }>();
  const router = useRouter();

  useEffect(() => {
    if (module === 'hrms') router.replace('/hrm');
    else router.replace('/crm');
  }, [module, router]);

  return (
    <div className="p-8 text-center text-sm text-gray-600 dark:text-slate-300">
      Redirecting to upgraded workspace...
    </div>
  );
}

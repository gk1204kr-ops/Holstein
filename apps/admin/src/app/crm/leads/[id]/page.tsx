'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { LeadDetailView } from '@/components/crm/LeadDetailView';

export default function LeadDetailPage() {
  const params = useParams<{ id: string }>();
  return <LeadDetailView leadId={params?.id || ''} />;
}

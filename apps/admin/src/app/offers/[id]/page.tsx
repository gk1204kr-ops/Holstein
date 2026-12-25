'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { OfferCampaignForm } from '@/components/offers/OfferCampaignForm';

export default function EditOfferPage() {
  const params = useParams<{ id: string }>();
  return <OfferCampaignForm offerId={params?.id} />;
}

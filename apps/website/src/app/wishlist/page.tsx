'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { webApiClient } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import { ProductCard } from '@/components/ProductCard';

export default function WishlistPage() {
  const user = useAuthStore((s) => s.user);
  const { data: items, isLoading } = useQuery({
    queryKey: ['wishlist', user?._id],
    queryFn: async () => (await webApiClient.commerce.getWishlist()).data,
    enabled: Boolean(user),
  });

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-gray-700">Please login to view your wishlist.</p>
        <Link href="/login" className="mt-4 inline-block rounded-xl bg-[#1E5B32] px-5 py-2.5 text-sm font-semibold text-white">
          Login
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold text-gray-900">My Wishlist</h1>
      {isLoading ? (
        <div className="mt-6 h-40 animate-pulse rounded-2xl bg-white" />
      ) : (items || []).length === 0 ? (
        <div className="mt-6 rounded-2xl border border-[#E6DEC8] bg-white p-10 text-center text-gray-500">
          No saved items yet.
        </div>
      ) : (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {(items || []).map((p) => (
            <ProductCard key={p._id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}

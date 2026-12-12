'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { webApiClient } from '@/lib/api';

export default function CategoriesPage() {
  const { data: categories, isLoading } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await webApiClient.catalog.getCategories()).data,
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold text-gray-900">Dairy Feed Categories</h1>
      <p className="mt-1 text-sm text-gray-600">
        Browse specialized cattle & buffalo nutrition lines across every stage of herd growth.
      </p>

      {isLoading ? (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {(categories || []).map((cat) => (
            <Link
              key={cat._id}
              href={`/products?categoryId=${cat._id}`}
              className="flex flex-col justify-between rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-sm transition hover:border-[#1E5B32] hover:shadow-md"
            >
              <div>
                <span className="inline-block rounded-lg bg-[#FDF3DB] px-2.5 py-1 text-xs font-bold text-[#A57C36]">
                  Holstein Range
                </span>
                <h2 className="mt-3 text-lg font-bold text-gray-900">{cat.name}</h2>
                <p className="mt-2 text-sm text-gray-600">{cat.description}</p>
              </div>
              <span className="mt-4 text-sm font-semibold text-[#1E5B32]">Explore Feeds →</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

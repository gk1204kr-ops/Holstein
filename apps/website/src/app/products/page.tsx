'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { webApiClient } from '@/lib/api';
import { PageHeroBanner } from '@/components/PageHeroBanner';
import { ProductCard } from '@/components/ProductCard';

export default function ProductsPage() {
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');

  const { data: cmsData } = useQuery({
    queryKey: ['cms-public'],
    queryFn: async () => (await webApiClient.cms.getPublicSiteData()).data,
  });

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await webApiClient.catalog.getCategories()).data,
  });

  const { data: productsRes, isLoading, isError } = useQuery({
    queryKey: ['products', search, categoryId],
    queryFn: async () =>
      webApiClient.catalog.getProducts({
        search: search || undefined,
        categoryId: categoryId || undefined,
        limit: 50,
      }),
  });

  const productSection = cmsData?.sections?.['PRODUCT_GALLERY'];
  const bannerUrl =
    productSection?.imageUrl || 'https://holstein-ecommerce.vercel.app/Image/Products.png';

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-indigo-100">
      {/* Pure responsive hero banner without overlapping text */}
      <PageHeroBanner
        imageUrl={bannerUrl}
        alt={productSection?.title || 'Our Products'}
      />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-12">
        <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-center">
          {/* Horizontal Category Filter Pills */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCategoryId('')}
              className={`rounded-full px-6 py-2.5 text-xs font-semibold capitalize transition-all duration-300 md:text-sm ${
                categoryId === ''
                  ? 'scale-105 border border-indigo-600 bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                  : 'border border-gray-200 bg-white/70 text-gray-600 backdrop-blur-sm hover:bg-white'
              }`}
            >
              All
            </button>
            {(categories || []).map((c) => {
              const active = categoryId === c._id;
              return (
                <button
                  key={c._id}
                  type="button"
                  onClick={() => setCategoryId(c._id)}
                  className={`rounded-full px-6 py-2.5 text-xs font-semibold capitalize transition-all duration-300 md:text-sm ${
                    active
                      ? 'scale-105 border border-indigo-600 bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                      : 'border border-gray-200 bg-white/70 text-gray-600 backdrop-blur-sm hover:bg-white'
                  }`}
                >
                  {c.name}
                </button>
              );
            })}
          </div>

          <div className="relative">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search feed, SKU..."
              className="w-full rounded-full border border-gray-200 bg-white/90 py-2.5 pl-10 pr-4 text-sm outline-none backdrop-blur focus:border-indigo-500 md:w-64"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-80 animate-pulse rounded-3xl bg-white/80" />
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
            Unable to load products from the backend API. Please verify server connectivity.
          </div>
        ) : (productsRes?.data || []).length === 0 ? (
          <div className="rounded-3xl border border-gray-100 bg-white p-12 text-center text-gray-500 shadow-sm">
            No matching products found in this category.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6 lg:grid-cols-4">
            {(productsRes?.data || []).map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

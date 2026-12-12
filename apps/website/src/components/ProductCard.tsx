'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Tag } from 'lucide-react';
import type { ProductDTO } from '@holstein/shared-types';
import { formatCurrency } from '@holstein/shared-utils';

export function ProductCard({ product }: { product: ProductDTO }) {
  const discountPct =
    product.mrp > product.sellingPrice && product.mrp > 0
      ? Math.round(((product.mrp - product.sellingPrice) / product.mrp) * 100)
      : 0;

  const stageBadge = product.animalTypes?.[0] || product.categoryName || 'FEED';

  return (
    <Link
      href={`/products/${product.slug}`}
      className="group relative flex h-full w-full flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition-all duration-500 hover:-translate-y-1.5 hover:shadow-xl md:rounded-3xl"
    >
      <div className="relative aspect-square overflow-hidden bg-white p-4">
        {discountPct > 0 && (
          <span className="absolute left-2 top-2 z-10 flex items-center gap-1 rounded-full bg-red-500 px-2 py-0.5 text-[9px] font-bold text-white shadow-lg shadow-red-500/30 md:left-4 md:top-4 md:px-2.5 md:py-1 md:text-[10px]">
            <Tag className="h-3 w-3" />
            {discountPct}% OFF
          </span>
        )}
        <img
          src={
            product.images?.[0] ||
            'https://res.cloudinary.com/dcqeyhiu8/image/upload/v1770377625/wxtq0qibfdxx4h3ytzkd.webp'
          }
          alt={product.name}
          className="h-full w-full object-contain transition duration-500 group-hover:scale-105"
        />
      </div>

      <div className="flex flex-1 flex-col justify-between border-t border-gray-50 p-4 md:p-5">
        <div>
          <h2 className="mb-1 line-clamp-1 text-sm font-bold text-gray-900 transition-colors group-hover:text-indigo-600 sm:text-base md:mb-2 md:text-lg">
            {product.name}
          </h2>
          <span className="mb-2 inline-block rounded-lg bg-indigo-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-indigo-600 md:text-[10px]">
            {stageBadge}
          </span>
        </div>

        <div className="mt-2 space-y-3">
          <div>
            {product.sellingPrice > 0 ? (
              <div className="flex items-baseline gap-2">
                <span className="text-base font-extrabold text-gray-900 md:text-lg">
                  {formatCurrency(product.sellingPrice)}
                </span>
                {product.mrp > product.sellingPrice && (
                  <span className="text-xs text-gray-400 line-through">
                    {formatCurrency(product.mrp)}
                  </span>
                )}
              </div>
            ) : (
              <div className="text-sm font-bold text-indigo-600">Contact for Bulk Price</div>
            )}
            <span className="mt-0.5 block text-[10px] font-medium text-gray-400">
              {product.packSize} {product.unit === 'KG' ? 'Kg' : product.unit}
            </span>
          </div>

          <div className="flex w-full items-center justify-center gap-2 rounded-xl bg-gray-900 px-4 py-2.5 text-xs font-bold text-white shadow-xl shadow-gray-900/5 transition-all duration-300 group-hover:bg-indigo-600 group-hover:shadow-indigo-600/20 md:rounded-2xl md:py-3 md:text-sm">
            Details <ArrowRight className="h-4 w-4" />
          </div>
        </div>
      </div>
    </Link>
  );
}

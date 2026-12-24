'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Check, ShoppingCart, Tag } from 'lucide-react';
import type { ProductDTO } from '@holstein/shared-types';
import { formatCurrency } from '@holstein/shared-utils';
import { webApiClient } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';

export function ProductCard({ product }: { product: ProductDTO }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [statusNote, setStatusNote] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const { data: cart } = useQuery({
    queryKey: ['cart', user?._id],
    queryFn: async () => (await webApiClient.commerce.getCart()).data,
    enabled: Boolean(user),
  });

  const existingQty = cart?.items?.find((i) => i.productId === product._id)?.quantity || 0;
  const availableStock = Math.max(0, (product.stockQuantity || 0) - (product.reservedQuantity || 0));

  const addMutation = useMutation({
    mutationFn: () => webApiClient.commerce.upsertCartItem(product._id, existingQty + 1),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      setStatusNote({ type: 'success', text: 'Added to cart' });
      setTimeout(() => setStatusNote(null), 2500);
    },
    onError: (err: Error) => {
      setStatusNote({ type: 'error', text: err.message || 'Unable to add item' });
      setTimeout(() => setStatusNote(null), 3000);
    },
  });

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/products/${product.slug}`)}`);
      return;
    }

    if (availableStock <= 0) {
      setStatusNote({ type: 'error', text: 'Currently out of stock' });
      setTimeout(() => setStatusNote(null), 3000);
      return;
    }

    addMutation.mutate();
  };

  const discountPct =
    product.mrp > product.sellingPrice && product.mrp > 0
      ? Math.round(((product.mrp - product.sellingPrice) / product.mrp) * 100)
      : 0;

  const stageBadge = product.animalTypes?.[0] || product.categoryName || 'FEED';

  return (
    <div className="group relative flex h-full w-full flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition-all duration-500 hover:-translate-y-1.5 hover:shadow-xl md:rounded-3xl">
      <Link href={`/products/${product.slug}`} className="relative aspect-square overflow-hidden bg-white p-4">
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
      </Link>

      <div className="flex flex-1 flex-col justify-between border-t border-gray-50 p-4 text-center md:p-5">
        <div className="flex flex-col items-center">
          <Link href={`/products/${product.slug}`} className="w-full">
            <h2 className="mb-1 line-clamp-1 text-center text-sm font-bold text-gray-900 transition-colors hover:text-[#1E5B32] sm:text-base md:mb-2 md:text-lg">
              {product.name}
            </h2>
          </Link>
          <span className="mb-2 inline-block rounded-lg bg-indigo-50 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-indigo-600 md:text-[10px]">
            {stageBadge}
          </span>
        </div>

        <div className="mt-2 space-y-3 text-center">
          <div className="flex flex-col items-center">
            {product.sellingPrice > 0 ? (
              <div className="flex items-baseline justify-center gap-2">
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
              <div className="text-center text-sm font-bold text-indigo-600">
                Contact for Bulk Price
              </div>
            )}
            <span className="mt-0.5 block text-center text-[10px] font-medium text-gray-400">
              {product.packSize} {product.unit === 'KG' ? 'Kg' : product.unit}
              {availableStock <= 0 && <span className="ml-2 font-semibold text-red-500">• Out of Stock</span>}
            </span>
          </div>

          {statusNote && (
            <div
              className={`rounded-lg px-2.5 py-1.5 text-center text-[11px] font-semibold ${
                statusNote.type === 'success'
                  ? 'bg-green-50 text-green-700'
                  : 'bg-red-50 text-red-700'
              }`}
            >
              {statusNote.text}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={addMutation.isPending || availableStock <= 0}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1E5B32] px-3 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#164626] disabled:cursor-not-allowed disabled:bg-gray-300"
            >
              {statusNote?.type === 'success' ? (
                <>
                  <Check className="h-3.5 w-3.5" /> Added
                </>
              ) : (
                <>
                  <ShoppingCart className="h-3.5 w-3.5" />
                  {addMutation.isPending ? 'Adding...' : 'Add to Cart'}
                </>
              )}
            </button>

            <Link
              href={`/products/${product.slug}`}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-gray-200 bg-gray-900 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-[#A37835]"
            >
              Details <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

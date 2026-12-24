'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2, ShoppingBag, Tag } from 'lucide-react';
import { formatCurrency } from '@holstein/shared-utils';
import { webApiClient } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';

export default function CartPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [coupon, setCoupon] = useState('');
  const [couponStatus, setCouponStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const { data: cart, isLoading } = useQuery({
    queryKey: ['cart', user?._id],
    queryFn: async () => (await webApiClient.commerce.getCart()).data,
    enabled: Boolean(user),
  });

  const updateQty = useMutation({
    mutationFn: ({ productId, quantity }: { productId: string; quantity: number }) =>
      webApiClient.commerce.upsertCartItem(productId, quantity),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cart'] }),
  });

  const removeItem = useMutation({
    mutationFn: (productId: string) => webApiClient.commerce.removeCartItem(productId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cart'] }),
  });

  const applyCoupon = useMutation({
    mutationFn: (code: string) => webApiClient.commerce.applyCoupon(code),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      setCouponStatus({
        type: 'success',
        text: `Coupon ${res.data.couponCode} applied! Saved ${formatCurrency(res.data.discountAmount)}.`,
      });
    },
    onError: (err: Error) => {
      setCouponStatus({
        type: 'error',
        text: err.message || 'Coupon is invalid or cannot be applied.',
      });
    },
  });

  const removeCoupon = useMutation({
    mutationFn: () => webApiClient.commerce.removeCoupon(),
    onSuccess: () => {
      setCoupon('');
      setCouponStatus(null);
      queryClient.invalidateQueries({ queryKey: ['cart'] });
    },
  });

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <ShoppingBag className="mx-auto h-12 w-12 text-[#A57C36]" />
        <h1 className="mt-4 text-2xl font-bold text-gray-900">Sign in to view your cart</h1>
        <p className="mt-2 text-sm text-gray-600">
          Your cart, saved addresses, and GST invoices are synced securely with your Holstein account.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-block rounded-xl bg-[#1E5B32] px-6 py-3 text-sm font-semibold text-white"
        >
          Login to Continue
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold text-gray-900">Shopping Cart</h1>

      {isLoading ? (
        <div className="mt-8 h-48 animate-pulse rounded-2xl bg-white" />
      ) : !cart || cart.items.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-[#E6DEC8] bg-white p-12 text-center">
          <p className="text-gray-600">Your cart is empty.</p>
          <Link
            href="/products"
            className="mt-4 inline-block rounded-xl bg-[#1E5B32] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Browse Dairy Feeds
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            {cart.items.map((item) => (
              <div
                key={item.productId}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E6DEC8] bg-white p-5 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="text-xs font-mono text-gray-500">SKU: {item.sku}</div>
                  <h3 className="text-base font-bold text-gray-900">{item.name}</h3>
                  <div className="mt-1 text-sm text-gray-600">
                    {formatCurrency(item.unitPrice)} / {item.packSize} {item.unit} • GST {item.gstPercent}%
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="flex items-center rounded-xl border border-[#E6DEC8] bg-[#FAF8F3]">
                    <button
                      type="button"
                      disabled={item.quantity <= 1 || updateQty.isPending}
                      onClick={() => {
                        if (item.quantity > 1) {
                          updateQty.mutate({ productId: item.productId, quantity: item.quantity - 1 });
                        }
                      }}
                      aria-label="Decrease quantity"
                      className="px-3 py-1.5 text-sm font-bold text-gray-800 transition hover:bg-[#EFE9D8] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      -
                    </button>
                    <span className="px-3 text-sm font-semibold">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateQty.mutate({ productId: item.productId, quantity: item.quantity + 1 })
                      }
                      className="px-3 py-1.5 text-sm font-bold"
                    >
                      +
                    </button>
                  </div>

                  <div className="w-24 text-right font-bold text-[#1E5B32]">
                    {formatCurrency(item.lineTotal)}
                  </div>

                  <button
                    type="button"
                    onClick={() => removeItem.mutate(item.productId)}
                    className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-600"
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="h-fit rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-gray-900">Order Summary</h2>

            <div className="mt-4 flex gap-2">
              <div className="relative flex-1">
                <Tag className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  value={coupon}
                  onChange={(e) => setCoupon(e.target.value.toUpperCase())}
                  placeholder="Coupon (e.g. HOLSTEIN10)"
                  className="w-full rounded-xl border border-[#E6DEC8] py-2 pl-9 pr-3 text-xs uppercase outline-none focus:border-[#1E5B32]"
                />
              </div>
              {cart.couponCode ? (
                <button
                  type="button"
                  onClick={() => removeCoupon.mutate()}
                  className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700"
                >
                  Remove
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => coupon && applyCoupon.mutate(coupon)}
                  disabled={applyCoupon.isPending}
                  className="rounded-xl bg-[#FDF3DB] px-4 py-2 text-xs font-bold text-[#A57C36] hover:bg-[#f7e6bd]"
                >
                  {applyCoupon.isPending ? '...' : 'Apply'}
                </button>
              )}
            </div>
            {couponStatus && (
              <p
                className={`mt-2 text-xs font-medium ${
                  couponStatus.type === 'success' ? 'text-[#1E5B32]' : 'text-red-600'
                }`}
              >
                {couponStatus.text}
              </p>
            )}

            <div className="mt-6 space-y-2.5 border-t border-[#EFE9D8] pt-4 text-sm">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal</span>
                <span>{formatCurrency(cart.subtotal)}</span>
              </div>
              {cart.discountAmount > 0 && (
                <div className="flex justify-between text-green-700">
                  <span>Discount ({cart.couponCode})</span>
                  <span>-{formatCurrency(cart.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-gray-600">
                <span>GST Tax</span>
                <span>{formatCurrency(cart.taxAmount)}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Shipping</span>
                <span>{cart.shippingFee === 0 ? 'FREE' : formatCurrency(cart.shippingFee)}</span>
              </div>
              <div className="flex justify-between border-t border-[#EFE9D8] pt-3 text-base font-bold text-gray-900">
                <span>Grand Total</span>
                <span className="text-[#1E5B32]">{formatCurrency(cart.grandTotal)}</span>
              </div>
            </div>

            <Link
              href="/checkout"
              className="mt-6 block w-full rounded-xl bg-[#1E5B32] py-3 text-center text-sm font-bold text-white transition hover:bg-[#164626]"
            >
              Proceed to Checkout →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

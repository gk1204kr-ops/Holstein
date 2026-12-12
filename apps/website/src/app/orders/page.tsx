'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { formatCurrency, formatDate } from '@holstein/shared-utils';
import { webApiClient } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';

export default function OrdersPage() {
  const user = useAuthStore((s) => s.user);
  const { data: ordersRes, isLoading } = useQuery({
    queryKey: ['my-orders', user?._id],
    queryFn: async () => webApiClient.commerce.getMyOrders(),
    enabled: Boolean(user),
  });

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-gray-700">Please login to view your orders.</p>
        <Link href="/login" className="mt-4 inline-block rounded-xl bg-[#1E5B32] px-5 py-2.5 text-sm font-semibold text-white">
          Login
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold text-gray-900">My Orders</h1>
      <p className="mt-1 text-sm text-gray-600">Track your dairy feed orders, payment status, and invoices.</p>

      {isLoading ? (
        <div className="mt-8 h-40 animate-pulse rounded-2xl bg-white" />
      ) : (ordersRes?.data || []).length === 0 ? (
        <div className="mt-8 rounded-2xl border border-[#E6DEC8] bg-white p-10 text-center text-gray-500">
          You have not placed any orders yet.
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {(ordersRes?.data || []).map((order) => (
            <Link
              key={order._id}
              href={`/orders/${order._id}`}
              className="block rounded-2xl border border-[#E6DEC8] bg-white p-5 transition hover:border-[#1E5B32]"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-bold text-gray-900">{order.orderNumber}</div>
                  <div className="text-xs text-gray-500">Placed on {formatDate(order.createdAt, true)}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-[#E8F3EC] px-3 py-1 text-xs font-semibold text-[#1E5B32]">
                    {order.orderStatus}
                  </span>
                  <span className="rounded-full bg-[#FDF3DB] px-3 py-1 text-xs font-semibold text-[#A57C36]">
                    Payment: {order.paymentStatus}
                  </span>
                  <span className="text-base font-bold text-gray-900">
                    {formatCurrency(order.grandTotal)}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

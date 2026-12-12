'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { formatCurrency, formatDate } from '@holstein/shared-utils';
import { webApiClient } from '@/lib/api';

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: order, isLoading } = useQuery({
    queryKey: ['order', id],
    queryFn: async () => (await webApiClient.commerce.getOrderById(id)).data,
  });

  if (isLoading) return <div className="mx-auto max-w-5xl px-4 py-10 text-sm">Loading order...</div>;
  if (!order) return <div className="mx-auto max-w-5xl px-4 py-10 text-red-600">Order not found.</div>;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <Link href="/orders" className="text-sm font-semibold text-[#1E5B32]">
        ← Back to Orders
      </Link>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Order {order.orderNumber}</h1>
          <p className="text-xs text-gray-500">Created {formatDate(order.createdAt, true)}</p>
        </div>
        <div className="flex gap-2">
          <span className="rounded-full bg-[#E8F3EC] px-3 py-1 text-xs font-bold text-[#1E5B32]">
            Status: {order.orderStatus}
          </span>
          <span className="rounded-full bg-[#FDF3DB] px-3 py-1 text-xs font-bold text-[#A57C36]">
            Payment: {order.paymentStatus}
          </span>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-6">
            <h2 className="mb-4 text-base font-bold">Order Items</h2>
            <div className="divide-y divide-[#EFE9D8]">
              {order.items.map((item, i) => (
                <div key={i} className="flex justify-between py-3 text-sm">
                  <div>
                    <div className="font-semibold text-gray-900">{item.name}</div>
                    <div className="text-xs text-gray-500">
                      SKU: {item.sku} • Qty: {item.quantity} × {formatCurrency(item.unitPrice)}
                    </div>
                  </div>
                  <div className="font-bold text-gray-900">{formatCurrency(item.lineTotal)}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-6">
            <h2 className="mb-4 text-base font-bold">Fulfillment & Status Timeline</h2>
            <div className="space-y-3">
              {order.statusHistory.map((h, i) => (
                <div key={i} className="flex items-start justify-between border-l-2 border-[#1E5B32] pl-3 text-sm">
                  <div>
                    <div className="font-semibold text-gray-900">{h.status}</div>
                    {h.note && <div className="text-xs text-gray-600">{h.note}</div>}
                  </div>
                  <div className="text-xs text-gray-500">{formatDate(h.updatedAt, true)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-6 text-sm">
            <h2 className="mb-3 text-base font-bold">Delivery Address</h2>
            <p className="font-semibold text-gray-900">{order.shippingAddress.recipientName}</p>
            <p className="text-gray-600">
              {order.shippingAddress.line1}, {order.shippingAddress.city}, {order.shippingAddress.state} -{' '}
              {order.shippingAddress.pincode}
            </p>
            <p className="mt-1 text-gray-500">Phone: {order.shippingAddress.phone}</p>
          </div>

          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-6 text-sm">
            <h2 className="mb-3 text-base font-bold">Totals</h2>
            <div className="space-y-2">
              <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(order.subtotal)}</span></div>
              <div className="flex justify-between"><span>GST</span><span>{formatCurrency(order.taxAmount)}</span></div>
              <div className="flex justify-between"><span>Shipping</span><span>{formatCurrency(order.shippingFee)}</span></div>
              <div className="flex justify-between border-t pt-2 font-bold text-[#1E5B32]">
                <span>Grand Total</span>
                <span>{formatCurrency(order.grandTotal)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

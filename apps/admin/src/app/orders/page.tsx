'use client';

import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import type { OrderDTO } from '@holstein/shared-types';
import { ORDER_STATUSES } from '@holstein/constants';
import { formatCurrency, formatDate } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';
import { DataTable } from '@/components/DataTable';

export default function AdminOrdersPage() {
  const queryClient = useQueryClient();

  const { data: ordersRes } = useQuery({
    queryKey: ['admin-orders'],
    queryFn: async () => adminApiClient.commerce.getOrders({ limit: 50 }),
  });

  const { data: paymentsRes } = useQuery({
    queryKey: ['admin-payments'],
    queryFn: async () => adminApiClient.commerce.getPayments({ limit: 20 }),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      adminApiClient.commerce.updateOrderStatus(id, { status, note: `Updated to ${status} by Admin` }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-orders'] }),
  });

  const columns: ColumnDef<OrderDTO>[] = [
    { accessorKey: 'orderNumber', header: 'Order #' },
    { accessorKey: 'customerName', header: 'Customer' },
    { accessorKey: 'orderSource', header: 'Source' },
    {
      accessorKey: 'grandTotal',
      header: 'Total',
      cell: ({ row }) => <strong>{formatCurrency(row.original.grandTotal)}</strong>,
    },
    { accessorKey: 'paymentStatus', header: 'Payment' },
    {
      accessorKey: 'orderStatus',
      header: 'Order Status',
      cell: ({ row }) => (
        <select
          value={row.original.orderStatus}
          onChange={(e) => updateStatus.mutate({ id: row.original._id, status: e.target.value })}
          className="rounded-lg border border-[#E6DEC8] bg-[#FAF8F3] px-2 py-1 text-[11px] font-semibold"
        >
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      ),
    },
    {
      accessorKey: 'createdAt',
      header: 'Created',
      cell: ({ row }) => formatDate(row.original.createdAt, true),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Orders, Payments & Fulfillment</h1>
        <p className="text-xs text-gray-600">
          Review paid orders, confirm inventory deduction (single-deduction guarantee), and track Razorpay reconciliation.
        </p>
      </div>

      <DataTable columns={columns} data={ordersRes?.data || []} />

      <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5">
        <h2 className="mb-3 text-base font-bold">Immutable Payment Transactions</h2>
        <div className="space-y-2 text-xs">
          {(paymentsRes?.data || []).map((p) => (
            <div key={p._id} className="flex flex-wrap items-center justify-between border-b border-[#EFE9D8] py-2">
              <span><strong>{p.orderNumber}</strong> • {p.provider} {p.razorpayPaymentId ? `(${p.razorpayPaymentId})` : ''}</span>
              <span><strong>{formatCurrency(p.amount)}</strong> • {p.status}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

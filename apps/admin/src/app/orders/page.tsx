'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import { Download } from 'lucide-react';
import type { OrderDTO, PaymentDTO } from '@holstein/shared-types';
import { ORDER_STATUSES, PAYMENT_STATUSES } from '@holstein/constants';
import { formatCurrency, formatDate } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';
import { DataTable } from '@/components/DataTable';
import { downloadCsvExport } from '@/lib/exportCsv';
import { formatCodeLabel, formatLabel } from '@/lib/formatLabel';

export default function AdminOrdersPage() {
  const queryClient = useQueryClient();
  const [orderStatusFilter, setOrderStatusFilter] = useState('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const { data: ordersRes } = useQuery({
    queryKey: ['admin-orders', orderStatusFilter, paymentStatusFilter, sourceFilter, startDate, endDate],
    queryFn: async () =>
      adminApiClient.commerce.getOrders({
        limit: 200,
        orderStatus: orderStatusFilter || undefined,
        paymentStatus: paymentStatusFilter || undefined,
        orderSource: sourceFilter || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      }),
  });

  const { data: paymentsRes } = useQuery({
    queryKey: ['admin-payments'],
    queryFn: async () => adminApiClient.commerce.getPayments({ limit: 100 }),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      adminApiClient.commerce.updateOrderStatus(id, { status, note: `Updated to ${status} by Admin` }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-orders'] }),
  });

  const columns: ColumnDef<OrderDTO>[] = [
    {
      accessorKey: 'orderNumber',
      header: 'Order ID',
      cell: ({ row }) => (
        <span className="font-bold text-[#8F6828] dark:text-[#E5C17B]">
          {formatCodeLabel(row.original.orderNumber)}
        </span>
      ),
    },
    {
      accessorKey: 'customerName',
      header: 'Customer',
      cell: ({ row }) => (
        <div>
          <div className="font-semibold text-gray-900 dark:text-white">{row.original.customerName || 'Customer'}</div>
          <div className="text-[10px] text-gray-500">{row.original.customerEmail}</div>
        </div>
      ),
    },
    { accessorKey: 'orderSource', header: 'Source' },
    {
      accessorKey: 'couponCode',
      header: 'Coupon / Disc.',
      cell: ({ row }) =>
        row.original.couponCode ? (
          <span className="rounded bg-[#FDF3DB] px-2 py-0.5 text-[10px] font-bold text-[#8F6828]">
            {row.original.couponCode} (-{formatCurrency(row.original.discountAmount || 0)})
          </span>
        ) : (
          <span className="text-gray-400">—</span>
        ),
    },
    {
      accessorKey: 'grandTotal',
      header: 'Total',
      cell: ({ row }) => <strong>{formatCurrency(row.original.grandTotal)}</strong>,
    },
    {
      accessorKey: 'paymentStatus',
      header: 'Payment',
      cell: ({ row }) => <span>{formatLabel(row.original.paymentStatus)}</span>,
    },
    {
      accessorKey: 'orderStatus',
      header: 'Order Status',
      cell: ({ row }) => (
        <select
          aria-label={`Order status for ${row.original.orderNumber}`}
          value={row.original.orderStatus}
          onChange={(e) => updateStatus.mutate({ id: row.original._id, status: e.target.value })}
          className="rounded-lg border border-[#E6DEC8] bg-[#FAF8F3] px-2 py-1 text-[11px] font-semibold"
        >
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {formatLabel(s)}
            </option>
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

  const paymentColumns: ColumnDef<PaymentDTO>[] = [
    {
      accessorKey: 'orderNumber',
      header: 'Order ID',
      cell: ({ row }) => (
        <span className="font-bold text-[#8F6828] dark:text-[#E5C17B]">
          {formatCodeLabel(row.original.orderNumber)}
        </span>
      ),
    },
    { accessorKey: 'provider', header: 'Provider' },
    {
      accessorKey: 'razorpayPaymentId',
      header: 'Payment Ref',
      cell: ({ row }) => row.original.razorpayPaymentId || row.original.razorpayOrderId || '—',
    },
    {
      accessorKey: 'amount',
      header: 'Amount',
      cell: ({ row }) => <strong>{formatCurrency(row.original.amount)}</strong>,
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => <span>{formatLabel(row.original.status)}</span>,
    },
    {
      accessorKey: 'createdAt',
      header: 'Date',
      cell: ({ row }) => formatDate(row.original.createdAt, true),
    },
  ];

  return (
    <div className="flex flex-1 flex-col space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Orders, Payments &amp; Fulfillment
        </h1>
        <p className="text-xs text-gray-600 dark:text-slate-400">
          Filter orders by status, source, or date range, manage fulfillment, and reconcile Razorpay payments.
        </p>
      </div>

      <DataTable
        columns={columns}
        data={ordersRes?.data || []}
        fillHeight={false}
        searchPlaceholder="Search order #, customer name or email..."
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by Order Status"
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value)}
              className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-2 text-xs font-semibold"
            >
              <option value="">All Order Statuses</option>
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {formatLabel(s)}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by Payment Status"
              value={paymentStatusFilter}
              onChange={(e) => setPaymentStatusFilter(e.target.value)}
              className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-2 text-xs font-semibold"
            >
              <option value="">All Payment Statuses</option>
              {PAYMENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {formatLabel(s)}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by Channel"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-2 text-xs font-semibold"
            >
              <option value="">All Channels</option>
              {['WEBSITE', 'ANDROID', 'ADMIN', 'DEALER'].map((src) => (
                <option key={src} value={src}>
                  {formatLabel(src)}
                </option>
              ))}
            </select>
            <input
              type="date"
              aria-label="Orders From"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-1.5 text-xs"
            />
            <input
              type="date"
              aria-label="Orders Until"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] px-2.5 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={() =>
                downloadCsvExport(
                  `holstein-orders-${new Date().toISOString().slice(0, 10)}.csv`,
                  [
                    { header: 'Order Number', accessor: (o) => o.orderNumber },
                    { header: 'Customer', accessor: (o) => o.customerName || '' },
                    { header: 'Email', accessor: (o) => o.customerEmail || '' },
                    { header: 'Source', accessor: (o) => o.orderSource },
                    { header: 'Coupon', accessor: (o) => o.couponCode || '' },
                    { header: 'Discount (INR)', accessor: (o) => o.discountAmount },
                    { header: 'Grand Total (INR)', accessor: (o) => o.grandTotal },
                    { header: 'Payment Status', accessor: (o) => o.paymentStatus },
                    { header: 'Order Status', accessor: (o) => o.orderStatus },
                    { header: 'Created Date', accessor: (o) => formatDate(o.createdAt, true) },
                  ],
                  ordersRes?.data || [],
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5B32] px-3 py-2 text-xs font-bold text-white"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
          </div>
        }
      />

      <div className="flex flex-1 flex-col space-y-3">
        <h2 className="text-base font-bold text-gray-900 dark:text-white">
          Immutable Payment Transactions
        </h2>
        <DataTable
          columns={paymentColumns}
          data={paymentsRes?.data || []}
          searchPlaceholder="Search payment ref or order #..."
          initialPageSize={10}
        />
      </div>
    </div>
  );
}

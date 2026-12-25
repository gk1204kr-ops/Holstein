'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Droplets,
  IndianRupee,
  Package,
  ShoppingCart,
  Stethoscope,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency, formatDate } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';

const PIE_COLORS = ['#C89F4E', '#1F2937', '#10B981', '#8B5CF6', '#D97706', '#64748B'];

export default function AdminDashboardPage() {
  const { data: metrics, isLoading, isError } = useQuery({
    queryKey: ['admin-dashboard-metrics'],
    queryFn: async () => (await adminApiClient.erp.getDashboardMetrics()).data,
  });

  if (isLoading) {
    return <div className="p-6 text-sm text-gray-600">Loading real-time enterprise metrics...</div>;
  }

  if (isError || !metrics) {
    return (
      <div className="rounded-2xl border border-red-200 bg-white p-6 text-sm text-red-700">
        Unable to load dashboard analytics from the backend API. Verify MongoDB & Express server connectivity.
      </div>
    );
  }

  const { kpis } = metrics;

  const kpiCards = [
    { label: 'Total Revenue', value: formatCurrency(kpis.totalRevenue), sub: `${kpis.totalOrders} total orders`, icon: IndianRupee },
    { label: 'Pending Review Orders', value: String(kpis.pendingReviewOrders), sub: `${kpis.lowStockProducts} low-stock SKUs`, icon: ShoppingCart },
    { label: 'Total Animals', value: String(kpis.totalAnimals), sub: `${kpis.healthyAnimalsPercent}% healthy`, icon: Activity },
    { label: "Today's Milk", value: `${kpis.todayMilkLitres} L`, sub: `Avg FAT ${kpis.avgFatPercent}% • SNF ${kpis.avgSnfPercent}%`, icon: Droplets },
    { label: 'Vet Follow-ups', value: String(kpis.pendingVetFollowUps), sub: `${kpis.totalFarms} active farms`, icon: Stethoscope },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Welcome Back !</h1>
          <p className="text-xs text-gray-600">
            Live database-driven overview of Holstein Nutrition e-commerce, dairy farms, milk collection & veterinary operations.
          </p>
        </div>
        <div className="flex gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 font-semibold text-gray-700 shadow-sm">
            <Users className="h-4 w-4 text-[#A57C36]" /> {kpis.totalCustomers} Customers • {kpis.totalDealers} Dealers
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 font-semibold text-gray-700 shadow-sm">
            <Package className="h-4 w-4 text-[#1E5B32]" /> {kpis.totalProducts} SKUs • {kpis.openLeads} Open Leads
          </span>
        </div>
      </div>

      {/* KPI Row matching gold circular icon card design */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-sm transition hover:shadow-md">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#D6AC57] to-[#A67C36] text-white shadow-xs">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="text-xs font-semibold text-gray-500">{card.label}</div>
              </div>
              <div className="mt-3 text-2xl font-extrabold text-gray-900">{card.value}</div>
              <div className="mt-1 text-[11px] font-semibold text-emerald-600">{card.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-sm lg:col-span-2">
          <h2 className="mb-4 text-base font-bold text-gray-900">Milk Collection Trend (Last 7 Days)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.milkTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE9D8" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="farmsLitres" name="Farms (L)" fill="#C89F4E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="centersLitres" name="Centers (L)" fill="#2D3748" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-base font-bold text-gray-900">Animal Distribution</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={metrics.animalDistribution}
                  dataKey="count"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={3}
                >
                  {metrics.animalDistribution.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Revenue + Alerts + Recent Orders */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-base font-bold text-gray-900">Revenue Trend (INR)</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={metrics.revenueTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE9D8" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Line type="monotone" dataKey="revenue" stroke="#C89F4E" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-gray-900">Recent Veterinary Alerts</h2>
            <Link href="/veterinary" className="text-xs font-semibold text-[#1D4ED8]">
              View All →
            </Link>
          </div>
          <div className="space-y-2.5">
            {metrics.recentAlerts.length === 0 ? (
              <p className="text-xs text-gray-500">No active alerts.</p>
            ) : (
              metrics.recentAlerts.map((alert) => (
                <div key={alert.id} className="flex items-center justify-between rounded-xl border border-[#EFE9D8] p-3 text-xs">
                  <div className="flex items-center gap-2.5">
                    <div className="rounded-lg bg-[#FDF3DB] p-1.5 text-[#A57C36]">
                      <AlertTriangle className="h-3.5 w-3.5" />
                    </div>
                    <span className="font-medium text-gray-800">{alert.title}</span>
                  </div>
                  <span className="text-[10px] text-gray-500">{formatDate(alert.createdAt)}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-gray-900">Recent Website Orders</h2>
            <Link href="/orders" className="text-xs font-semibold text-[#1D4ED8]">
              Manage →
            </Link>
          </div>
          <div className="space-y-2.5">
            {metrics.recentOrders.length === 0 ? (
              <p className="text-xs text-gray-500">No orders placed yet.</p>
            ) : (
              metrics.recentOrders.map((o) => (
                <div key={o._id} className="flex items-center justify-between rounded-xl border border-[#EFE9D8] p-3 text-xs">
                  <div>
                    <div className="font-bold text-gray-900">{o.orderNumber}</div>
                    <div className="text-[11px] text-gray-500">{o.customerName}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-[#1E5B32]">{formatCurrency(o.grandTotal)}</div>
                    <div className="text-[10px] font-semibold text-[#A57C36]">{o.orderStatus.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase())}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Bottom Enterprise Impact Showcase Banner matching mockup */}
      <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-sm md:flex-row md:items-center">
        <div className="flex flex-wrap items-center gap-4">
          <img
            src="https://hihello-iota.vercel.app/images/pillars/animal-health.png"
            alt="Holstein Nutrition"
            className="h-16 w-28 rounded-xl border border-[#E6DEC8] object-cover"
          />
          <div>
            <div className="text-sm font-extrabold text-gray-900">
              Better Feed &nbsp;|&nbsp; Better Health &nbsp;|&nbsp; More Milk Production
            </div>
            <p className="mt-0.5 text-xs text-gray-600">
              {kpis.totalFarms} Partner Farms &bull; {kpis.totalAnimals} Registered Cattle &bull; {kpis.totalProducts} Active Nutrition SKUs
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/orders"
            className="rounded-full bg-gradient-to-r from-[#C89F4E] to-[#A67C36] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:opacity-95"
          >
            View Orders &amp; Reports →
          </Link>
        </div>
      </div>
    </div>
  );
}

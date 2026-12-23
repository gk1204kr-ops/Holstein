import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Package } from 'lucide-react-native';
import { colors } from '@holstein/design-tokens';
import { ORDER_STATUSES } from '@holstein/constants';
import { formatCurrency, formatDate } from '@holstein/shared-utils';
import { mobileApiClient } from '../../src/lib/api';
import { toFriendlyError } from '../../src/lib/errors';
import { ACTIONS, canAccessModule, isStaffPersona, MODULE_CODES } from '../../src/lib/rbac';
import { useMobileAuthStore } from '../../src/store/mobileAuthStore';
import {
  AccessDeniedCard,
  AppCard,
  EmptyState,
  ErrorBanner,
  FilterChips,
  LoadingState,
  OutlineButton,
  PaginationBar,
  PrimaryButton,
  ScreenContainer,
  SearchBar,
  StatusBadge,
} from '../../src/components/AppUI';
import { CsvImportModal, shareCsvExport } from '../../src/components/CsvToolsModal';

const PAGE_SIZE = 10;

export default function MobileOrdersScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useMobileAuthStore((s) => s.user);
  const isStaff = isStaffPersona(user);

  const canViewOrders = !isStaff || canAccessModule(user, MODULE_CODES.ORDERS);
  const canCreateOrder = isStaff && canAccessModule(user, MODULE_CODES.ORDERS, ACTIONS.CREATE);
  const canExport = isStaff && canAccessModule(user, MODULE_CODES.ORDERS, ACTIONS.EXPORT);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [csvImportOpen, setCsvImportOpen] = useState(false);

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['mobile-orders', user?._id, isStaff],
    queryFn: () =>
      (isStaff
        ? mobileApiClient.commerce.getOrders({ limit: 100 })
        : mobileApiClient.commerce.getMyOrders({ limit: 100 })
      ).then((r) => r.data),
    enabled: canViewOrders,
  });

  const reorderMut = useMutation({
    mutationFn: (id: string) => mobileApiClient.commerce.reorderOrder(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-cart'] });
      queryClient.invalidateQueries({ queryKey: ['mobile-cart-badge'] });
      Alert.alert('Added to Cart', 'Items added to your cart.', [
        { text: 'Open Cart', onPress: () => router.push('/(tabs)/cart') },
      ]);
    },
    onError: (err) => Alert.alert('Reorder Notice', toFriendlyError(err)),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data || []).filter((ord) => {
      if (statusFilter !== 'ALL' && ord.orderStatus !== statusFilter) return false;
      if (q) {
        const hay = `${ord.orderNumber} ${ord.customerName || ''} ${ord.customerEmail || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, statusFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  if (!canViewOrders) {
    return (
      <ScreenContainer title="Orders">
        <AccessDeniedCard />
      </ScreenContainer>
    );
  }

  const statusChips = [
    { label: 'All', value: 'ALL' },
    ...ORDER_STATUSES.map((s) => ({ label: s.replace(/_/g, ' '), value: s })),
  ];

  const handleExportCsv = () => {
    shareCsvExport(
      'Holstein Orders Export',
      [
        { key: 'orderNumber', label: 'Order Number' },
        { key: 'customerName', label: 'Customer Name' },
        { key: 'customerEmail', label: 'Customer Email' },
        { key: 'orderStatus', label: 'Order Status' },
        { key: 'paymentStatus', label: 'Payment Status' },
        { key: 'grandTotal', label: 'Grand Total' },
        { key: 'createdAt', label: 'Order Date' },
      ],
      filtered.map((o) => ({
        orderNumber: o.orderNumber,
        customerName: o.customerName || '',
        customerEmail: o.customerEmail || '',
        orderStatus: o.orderStatus,
        paymentStatus: o.paymentStatus,
        grandTotal: o.grandTotal,
        createdAt: o.createdAt,
      })),
    );
  };

  return (
    <ScreenContainer
      title={isStaff ? 'Orders Management' : 'My Orders'}
      subtitle={`${filtered.length} order(s)`}
      refreshing={isRefetching}
      onRefresh={refetch}
      headerRight={
        canCreateOrder ? (
          <PrimaryButton
            label="+ Order"
            onPress={() =>
              router.push({ pathname: '/ops/crm', params: { section: 'ORDERS' } })
            }
            style={{ paddingVertical: 8, paddingHorizontal: 12 }}
          />
        ) : undefined
      }
    >
      <SearchBar
        value={search}
        onChangeText={(v) => {
          setSearch(v);
          setPage(1);
        }}
        placeholder={isStaff ? 'Search order #, customer...' : 'Search order number...'}
      />

      <FilterChips
        options={statusChips}
        selected={statusFilter}
        onSelect={(v) => {
          setStatusFilter(v);
          setPage(1);
        }}
      />

      {isStaff ? (
        <View style={styles.csvBar}>
          {canExport ? (
            <OutlineButton
              label="Export CSV"
              onPress={handleExportCsv}
              style={{ flex: 1, paddingVertical: 8 }}
            />
          ) : null}
          {canCreateOrder ? (
            <OutlineButton
              label="Import Orders CSV"
              onPress={() => setCsvImportOpen(true)}
              style={{ flex: 1, paddingVertical: 8 }}
            />
          ) : null}
        </View>
      ) : null}

      {isError ? <ErrorBanner message={toFriendlyError(error)} onRetry={refetch} /> : null}

      {isLoading ? (
        <LoadingState message="Loading orders..." />
      ) : paged.length === 0 ? (
        <EmptyState
          title="No orders found"
          message={
            isStaff
              ? 'No orders match your current filters.'
              : 'Your Holstein nutrition orders will appear here once placed.'
          }
          icon={<Package size={34} color={colors.primary} />}
          actionLabel={!isStaff ? 'Shop Now' : undefined}
          onAction={!isStaff ? () => router.push('/(tabs)/catalog') : undefined}
        />
      ) : (
        <>
          {paged.map((order) => (
            <AppCard
              key={order._id}
              onPress={() => router.push(`/order/${order._id}`)}
            >
              <View style={styles.topRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.orderNo}>{order.orderNumber}</Text>
                  <Text style={styles.date}>{formatDate(order.createdAt, true)}</Text>
                </View>
                <Text style={styles.amount}>{formatCurrency(order.grandTotal)}</Text>
              </View>

              {isStaff && order.customerName ? (
                <Text style={styles.customerName}>
                  {order.customerName} • {order.items.length} item(s)
                </Text>
              ) : (
                <Text style={styles.customerName}>
                  {order.items.length} item(s) • {order.orderSource}
                </Text>
              )}

              <View style={styles.badgeRow}>
                <StatusBadge label={order.orderStatus} />
                <StatusBadge label={`Pay: ${order.paymentStatus}`} tone="info" />
              </View>

              <View style={styles.cardActions}>
                <OutlineButton
                  label="View Details"
                  onPress={() => router.push(`/order/${order._id}`)}
                  style={{ flex: 1, paddingVertical: 8 }}
                />
                {!isStaff ? (
                  <PrimaryButton
                    label="Reorder"
                    onPress={() => reorderMut.mutate(order._id)}
                    style={{ flex: 1, paddingVertical: 8 }}
                  />
                ) : null}
              </View>
            </AppCard>
          ))}

          <PaginationBar
            page={page}
            totalPages={totalPages}
            totalItems={filtered.length}
            onPageChange={setPage}
          />
        </>
      )}

      <CsvImportModal
        visible={csvImportOpen}
        title="Bulk Import Orders CSV"
        columns={[
          { key: 'customerEmail', label: 'Customer Email', required: true },
          { key: 'sku', label: 'SKU', required: true },
          { key: 'quantity', label: 'Quantity', required: true },
          { key: 'recipientName', label: 'Recipient Name' },
          { key: 'phone', label: 'Phone' },
          { key: 'line1', label: 'Address' },
          { key: 'city', label: 'City' },
          { key: 'state', label: 'State' },
          { key: 'pincode', label: 'Pincode' },
          { key: 'notes', label: 'Notes' },
        ]}
        onClose={() => setCsvImportOpen(false)}
        onImportRows={async (rows) => {
          const payload = rows.map((r) => ({
            customerEmail: r.customerEmail,
            sku: r.sku,
            quantity: Number(r.quantity) || 1,
            recipientName: r.recipientName,
            phone: r.phone,
            line1: r.line1,
            city: r.city,
            state: r.state,
            pincode: r.pincode,
            notes: r.notes,
          }));
          const res = await mobileApiClient.crm.bulkImportOrders(payload);
          queryClient.invalidateQueries({ queryKey: ['mobile-orders'] });
          return {
            importedCount: res.data.createdCount,
            errors: (res.data.errors || []).map((e) => ({
              row: e.row,
              message: e.reason,
            })),
          };
        }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  csvBar: {
    flexDirection: 'row',
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  orderNo: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  date: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  amount: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primary,
  },
  customerName: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 6,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
});

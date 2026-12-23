import React, { useState } from 'react';
import { Alert, Share, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { colors } from '@holstein/design-tokens';
import { ORDER_STATUSES } from '@holstein/constants';
import { formatCurrency, formatDate } from '@holstein/shared-utils';
import { mobileApiClient } from '../../src/lib/api';
import { toFriendlyError } from '../../src/lib/errors';
import { ACTIONS, canAccessModule, isStaffPersona, MODULE_CODES } from '../../src/lib/rbac';
import { useMobileAuthStore } from '../../src/store/mobileAuthStore';
import {
  AppCard,
  ErrorBanner,
  LoadingState,
  OutlineButton,
  PickerField,
  PrimaryButton,
  ScreenContainer,
  StatusBadge,
} from '../../src/components/AppUI';

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useMobileAuthStore((s) => s.user);
  const isStaff = isStaffPersona(user);
  const canUpdateStatus = isStaff && canAccessModule(user, MODULE_CODES.ORDERS, ACTIONS.UPDATE);

  const [nextStatus, setNextStatus] = useState('');

  const { data: order, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['mobile-order-detail', id],
    queryFn: () => mobileApiClient.commerce.getOrderById(String(id)).then((r) => r.data),
    enabled: Boolean(id),
  });

  const cancelMut = useMutation({
    mutationFn: () =>
      mobileApiClient.commerce.cancelOrder(String(id), 'Cancelled from mobile app'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-order-detail', id] });
      queryClient.invalidateQueries({ queryKey: ['mobile-orders'] });
      Alert.alert('Order Cancelled', 'Your order has been cancelled.');
    },
    onError: (err) => Alert.alert('Cancel Failed', toFriendlyError(err)),
  });

  const reorderMut = useMutation({
    mutationFn: () => mobileApiClient.commerce.reorderOrder(String(id)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-cart'] });
      queryClient.invalidateQueries({ queryKey: ['mobile-cart-badge'] });
      Alert.alert('Added to Cart', 'Available items from this order were added to your cart.', [
        { text: 'Open Cart', onPress: () => router.push('/(tabs)/cart') },
      ]);
    },
    onError: (err) => Alert.alert('Reorder Notice', toFriendlyError(err)),
  });

  const statusMut = useMutation({
    mutationFn: (status: string) =>
      mobileApiClient.commerce.updateOrderStatus(String(id), { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-order-detail', id] });
      queryClient.invalidateQueries({ queryKey: ['mobile-orders'] });
      Alert.alert('Updated', 'Order status updated.');
    },
    onError: (err) => Alert.alert('Update Failed', toFriendlyError(err)),
  });

  const handleShareInvoice = async () => {
    if (!order) return;
    const lines = [
      `HOLSTEIN NUTRITION PRIVATE LIMITED`,
      `ORDER INVOICE SUMMARY`,
      `Order No: ${order.orderNumber}`,
      `Date: ${formatDate(order.createdAt, true)}`,
      `Status: ${order.orderStatus} | Payment: ${order.paymentStatus}`,
      ``,
      `Items:`,
      ...order.items.map(
        (it) =>
          `- ${it.name} (${it.sku}) x ${it.quantity} = ${formatCurrency(it.lineTotal)}`,
      ),
      ``,
      `Subtotal: ${formatCurrency(order.subtotal)}`,
      `Discount: -${formatCurrency(order.discountAmount)}`,
      `Tax (GST): ${formatCurrency(order.taxAmount)}`,
      `Shipping: ${formatCurrency(order.shippingFee)}`,
      `Grand Total: ${formatCurrency(order.grandTotal)}`,
      ``,
      `Ship To: ${order.shippingAddress.recipientName}, ${order.shippingAddress.line1}, ${order.shippingAddress.city}, ${order.shippingAddress.state} - ${order.shippingAddress.pincode}`,
    ];
    await Share.share({
      title: `Invoice ${order.orderNumber}`,
      message: lines.join('\n'),
    });
  };

  if (isLoading) {
    return (
      <ScreenContainer title="Order Details" onBack={() => router.back()}>
        <LoadingState message="Loading order..." />
      </ScreenContainer>
    );
  }

  if (isError || !order) {
    return (
      <ScreenContainer title="Order Details" onBack={() => router.back()}>
        <ErrorBanner message={toFriendlyError(error)} onRetry={refetch} />
      </ScreenContainer>
    );
  }

  const canCustomerCancel =
    !isStaff &&
    ['PENDING_PAYMENT', 'PENDING_REVIEW', 'CONFIRMED'].includes(order.orderStatus);

  return (
    <ScreenContainer
      title={order.orderNumber}
      subtitle={`Placed on ${formatDate(order.createdAt, true)}`}
      onBack={() => router.back()}
      refreshing={isRefetching}
      onRefresh={refetch}
    >
      <AppCard>
        <View style={styles.badgeRow}>
          <StatusBadge label={order.orderStatus} />
          <StatusBadge label={`Payment: ${order.paymentStatus}`} tone="info" />
          <StatusBadge label={order.orderSource} tone="gold" />
        </View>
        {order.customerName ? (
          <Text style={styles.metaText}>
            Customer: {order.customerName} ({order.customerEmail})
          </Text>
        ) : null}
        {order.couponCode ? (
          <Text style={styles.metaText}>Coupon Applied: {order.couponCode}</Text>
        ) : null}
      </AppCard>

      {/* Items */}
      <AppCard>
        <Text style={styles.sectionTitle}>Order Items ({order.items.length})</Text>
        {order.items.map((item, idx) => (
          <View key={`${item.productId}-${idx}`} style={styles.itemRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemName}>{item.name}</Text>
              <Text style={styles.itemMeta}>
                SKU: {item.sku} • Qty {item.quantity} × {formatCurrency(item.unitPrice)} (+{item.gstPercent}% GST)
              </Text>
            </View>
            <Text style={styles.itemTotal}>{formatCurrency(item.lineTotal)}</Text>
          </View>
        ))}

        <View style={styles.divider} />
        <View style={styles.sumRow}>
          <Text style={styles.sumLabel}>Subtotal</Text>
          <Text style={styles.sumVal}>{formatCurrency(order.subtotal)}</Text>
        </View>
        {order.discountAmount > 0 ? (
          <View style={styles.sumRow}>
            <Text style={styles.sumLabel}>Discount</Text>
            <Text style={[styles.sumVal, { color: colors.success }]}>
              -{formatCurrency(order.discountAmount)}
            </Text>
          </View>
        ) : null}
        <View style={styles.sumRow}>
          <Text style={styles.sumLabel}>GST Tax</Text>
          <Text style={styles.sumVal}>{formatCurrency(order.taxAmount)}</Text>
        </View>
        <View style={styles.sumRow}>
          <Text style={styles.sumLabel}>Shipping</Text>
          <Text style={styles.sumVal}>{formatCurrency(order.shippingFee)}</Text>
        </View>
        <View style={styles.sumRow}>
          <Text style={styles.grandLabel}>Grand Total</Text>
          <Text style={styles.grandVal}>{formatCurrency(order.grandTotal)}</Text>
        </View>
      </AppCard>

      {/* Shipping Address */}
      <AppCard>
        <Text style={styles.sectionTitle}>Shipping Address</Text>
        <Text style={styles.addrName}>
          {order.shippingAddress.recipientName} • {order.shippingAddress.phone}
        </Text>
        <Text style={styles.addrBody}>
          {order.shippingAddress.line1}
          {order.shippingAddress.line2 ? `, ${order.shippingAddress.line2}` : ''}
          {'\n'}
          {order.shippingAddress.city}, {order.shippingAddress.state} - {order.shippingAddress.pincode}
        </Text>
      </AppCard>

      {/* Status Timeline */}
      {order.statusHistory?.length > 0 ? (
        <AppCard>
          <Text style={styles.sectionTitle}>Status Timeline</Text>
          {order.statusHistory.map((h, i) => (
            <View key={i} style={styles.timelineRow}>
              <Text style={styles.timelineStatus}>{h.status.replace(/_/g, ' ')}</Text>
              <Text style={styles.timelineTime}>{formatDate(h.updatedAt, true)}</Text>
              {h.note ? <Text style={styles.timelineNote}>{h.note}</Text> : null}
            </View>
          ))}
        </AppCard>
      ) : null}

      {/* Staff Status Control */}
      {canUpdateStatus ? (
        <AppCard>
          <Text style={styles.sectionTitle}>Update Fulfillment Status</Text>
          <PickerField
            label="Order Status"
            value={nextStatus || order.orderStatus}
            options={ORDER_STATUSES.map((s) => ({
              label: s.replace(/_/g, ' '),
              value: s,
            }))}
            onSelect={setNextStatus}
          />
          <PrimaryButton
            label="Update Status"
            loading={statusMut.isPending}
            onPress={() => statusMut.mutate(nextStatus || order.orderStatus)}
          />
        </AppCard>
      ) : null}

      {/* Customer / Shared Actions */}
      <View style={{ gap: 10 }}>
        <OutlineButton label="View / Share Invoice Summary" onPress={handleShareInvoice} />
        {!isStaff ? (
          <PrimaryButton
            label="Reorder Items"
            loading={reorderMut.isPending}
            onPress={() => reorderMut.mutate()}
          />
        ) : null}
        {canCustomerCancel ? (
          <OutlineButton
            label={cancelMut.isPending ? 'Cancelling...' : 'Cancel Order'}
            danger
            onPress={() =>
              Alert.alert('Cancel Order', 'Are you sure you want to cancel this order?', [
                { text: 'Keep Order', style: 'cancel' },
                { text: 'Cancel Order', style: 'destructive', onPress: () => cancelMut.mutate() },
              ])
            }
          />
        ) : null}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  metaText: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 3,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 10,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 6,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  itemMeta: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  itemTotal: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
    marginVertical: 10,
  },
  sumRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  sumLabel: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  sumVal: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  grandLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  grandVal: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.primary,
  },
  addrName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  addrBody: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 4,
    lineHeight: 19,
  },
  timelineRow: {
    borderLeftWidth: 2,
    borderLeftColor: colors.primary,
    paddingLeft: 10,
    paddingBottom: 10,
    marginLeft: 4,
  },
  timelineStatus: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  timelineTime: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
  },
  timelineNote: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
});

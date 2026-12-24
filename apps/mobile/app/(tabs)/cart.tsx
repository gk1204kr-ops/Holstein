import React, { useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShoppingBag, Tag, Trash2 } from 'lucide-react-native';
import { colors, radius } from '@holstein/design-tokens';
import { formatCurrency } from '@holstein/shared-utils';
import { mobileApiClient } from '../../src/lib/api';
import { toFriendlyError } from '../../src/lib/errors';
import {
  AppCard,
  brandTheme,
  EmptyState,
  ErrorBanner,
  LoadingState,
  OutlineButton,
  PrimaryButton,
  ScreenContainer,
} from '../../src/components/AppUI';

export default function MobileCartScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [couponInput, setCouponInput] = useState('');

  const { data: cart, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['mobile-cart'],
    queryFn: () => mobileApiClient.commerce.getCart().then((r) => r.data),
  });

  const promosQuery = useQuery({
    queryKey: ['mobile-cart-promos'],
    queryFn: () => mobileApiClient.catalog.getPromotions().then((r) => r.data),
  });

  const invalidateCart = () => {
    queryClient.invalidateQueries({ queryKey: ['mobile-cart'] });
    queryClient.invalidateQueries({ queryKey: ['mobile-cart-badge'] });
  };

  const qtyMutation = useMutation({
    mutationFn: ({ productId, qty }: { productId: string; qty: number }) =>
      qty <= 0
        ? mobileApiClient.commerce.removeCartItem(productId)
        : mobileApiClient.commerce.upsertCartItem(productId, qty),
    onSuccess: invalidateCart,
    onError: (err) => Alert.alert('Cart Update Failed', toFriendlyError(err)),
  });

  const applyCouponMut = useMutation({
    mutationFn: (code: string) => mobileApiClient.commerce.applyCoupon(code),
    onSuccess: () => {
      setCouponInput('');
      invalidateCart();
      Alert.alert('Coupon Applied', 'Discount applied to your cart.');
    },
    onError: (err) => Alert.alert('Invalid Coupon', toFriendlyError(err)),
  });

  const removeCouponMut = useMutation({
    mutationFn: () => mobileApiClient.commerce.removeCoupon(),
    onSuccess: invalidateCart,
  });

  const clearCartMut = useMutation({
    mutationFn: () => mobileApiClient.commerce.clearCart(),
    onSuccess: invalidateCart,
  });

  const activeOffers = (promosQuery.data || []).filter((p) => p.isActive);

  return (
    <ScreenContainer
      title="Shopping Cart"
      subtitle={
        cart?.items?.length
          ? `${cart.items.length} item(s) ready for order`
          : 'Review items & coupons'
      }
      refreshing={isRefetching}
      onRefresh={refetch}
      headerRight={
        cart?.items?.length ? (
          <Pressable
            onPress={() =>
              Alert.alert('Clear Cart', 'Remove all items from your cart?', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Clear', style: 'destructive', onPress: () => clearCartMut.mutate() },
              ])
            }
          >
            <Text style={styles.clearText}>Clear</Text>
          </Pressable>
        ) : undefined
      }
    >
      {isError ? <ErrorBanner message={toFriendlyError(error)} onRetry={refetch} /> : null}

      {isLoading ? (
        <LoadingState message="Loading cart..." />
      ) : !cart || cart.items.length === 0 ? (
        <EmptyState
          title="Your cart is empty"
          message="Add science-backed Holstein cattle nutrition products to begin your order."
          icon={<ShoppingBag size={36} color={colors.primary} />}
          actionLabel="Browse Shop"
          onAction={() => router.push('/(tabs)/catalog')}
        />
      ) : (
        <>
          {cart.items.map((item) => (
            <AppCard key={item.productId} style={styles.itemCard}>
              <View style={styles.itemRow}>
                {item.imageUrl ? (
                  <Image source={{ uri: item.imageUrl }} style={styles.itemImg} />
                ) : (
                  <View style={styles.itemPlaceholder}>
                    <Text style={styles.itemInitial}>H</Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <View style={styles.itemTop}>
                    <Text style={styles.itemTitle} numberOfLines={2}>
                      {item.name}
                    </Text>
                    <Pressable
                      onPress={() =>
                        qtyMutation.mutate({ productId: item.productId, qty: 0 })
                      }
                      hitSlop={8}
                    >
                      <Trash2 size={17} color={colors.error} />
                    </Pressable>
                  </View>
                  <Text style={styles.itemMeta}>
                    {item.packSize} {item.unit} • {formatCurrency(item.unitPrice)} + {item.gstPercent}% GST
                  </Text>
                  <View style={styles.qtyRow}>
                    <View style={styles.qtyControls}>
                      <Pressable
                        disabled={item.quantity <= 1 || qtyMutation.isPending}
                        onPress={() => {
                          if (item.quantity > 1) {
                            qtyMutation.mutate({
                              productId: item.productId,
                              qty: item.quantity - 1,
                            });
                          }
                        }}
                        style={[
                          styles.qtyBtn,
                          item.quantity <= 1 && { opacity: 0.4 },
                        ]}
                      >
                        <Text style={styles.qtyBtnText}>-</Text>
                      </Pressable>
                      <Text style={styles.qtyVal}>{item.quantity}</Text>
                      <Pressable
                        onPress={() =>
                          qtyMutation.mutate({
                            productId: item.productId,
                            qty: item.quantity + 1,
                          })
                        }
                        style={styles.qtyBtn}
                      >
                        <Text style={styles.qtyBtnText}>+</Text>
                      </Pressable>
                    </View>
                    <Text style={styles.lineTotal}>
                      {formatCurrency(item.lineTotal)}
                    </Text>
                  </View>
                </View>
              </View>
            </AppCard>
          ))}

          {/* Coupon Card */}
          <AppCard>
            <View style={styles.couponHeader}>
              <Tag size={16} color={colors.secondary} />
              <Text style={styles.cardHeading}>Promo Code & Discounts</Text>
            </View>
            {cart.couponCode ? (
              <View style={styles.appliedCoupon}>
                <View>
                  <Text style={styles.appliedCode}>{cart.couponCode} Applied</Text>
                  <Text style={styles.appliedSave}>
                    Saving {formatCurrency(cart.discountAmount)}
                  </Text>
                </View>
                <OutlineButton
                  label="Remove"
                  danger
                  onPress={() => removeCouponMut.mutate()}
                  style={{ paddingVertical: 6, paddingHorizontal: 12 }}
                />
              </View>
            ) : (
              <View style={styles.couponRow}>
                <TextInput
                  value={couponInput}
                  onChangeText={setCouponInput}
                  placeholder="Enter coupon code"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="characters"
                  style={styles.couponInput}
                />
                <PrimaryButton
                  label="Apply"
                  onPress={() => {
                    if (couponInput.trim()) applyCouponMut.mutate(couponInput.trim());
                  }}
                  loading={applyCouponMut.isPending}
                />
              </View>
            )}

            {activeOffers.length > 0 && !cart.couponCode ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8, marginTop: 10 }}
              >
                {activeOffers.map((p) => (
                  <Pressable
                    key={p._id}
                    onPress={() => applyCouponMut.mutate(p.code)}
                    style={styles.offerPill}
                  >
                    <Text style={styles.offerPillCode}>{p.code}</Text>
                    <Text style={styles.offerPillSub}>
                      {p.discountType === 'PERCENT'
                        ? `${p.discountValue}% off`
                        : `${formatCurrency(p.discountValue)} off`}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}
          </AppCard>

          {/* Summary Card */}
          <AppCard>
            <Text style={styles.cardHeading}>Order Breakdown</Text>
            <View style={styles.sumRow}>
              <Text style={styles.sumLabel}>Subtotal</Text>
              <Text style={styles.sumVal}>{formatCurrency(cart.subtotal)}</Text>
            </View>
            {cart.discountAmount > 0 ? (
              <View style={styles.sumRow}>
                <Text style={styles.sumLabel}>Coupon Discount</Text>
                <Text style={[styles.sumVal, { color: colors.success }]}>
                  -{formatCurrency(cart.discountAmount)}
                </Text>
              </View>
            ) : null}
            <View style={styles.sumRow}>
              <Text style={styles.sumLabel}>GST Tax</Text>
              <Text style={styles.sumVal}>{formatCurrency(cart.taxAmount)}</Text>
            </View>
            <View style={styles.sumRow}>
              <Text style={styles.sumLabel}>Shipping Fee</Text>
              <Text style={styles.sumVal}>{formatCurrency(cart.shippingFee)}</Text>
            </View>
            <View style={[styles.sumRow, styles.totalRow]}>
              <Text style={styles.totalLabel}>Grand Total</Text>
              <Text style={styles.totalVal}>{formatCurrency(cart.grandTotal)}</Text>
            </View>

            <PrimaryButton
              label="Proceed to Checkout"
              onPress={() => router.push('/checkout')}
              style={{ marginTop: 12 }}
            />
          </AppCard>
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  clearText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.error,
  },
  itemCard: {
    padding: 12,
  },
  itemRow: {
    flexDirection: 'row',
    gap: 12,
  },
  itemImg: {
    width: 68,
    height: 68,
    borderRadius: radius.sm,
  },
  itemPlaceholder: {
    width: 68,
    height: 68,
    borderRadius: radius.sm,
    backgroundColor: brandTheme.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemInitial: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.primary,
  },
  itemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  itemMeta: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  qtyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  qtyControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  qtyBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primary,
  },
  qtyVal: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    minWidth: 20,
    textAlign: 'center',
  },
  lineTotal: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.primary,
  },
  couponHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  cardHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 6,
  },
  couponRow: {
    flexDirection: 'row',
    gap: 8,
  },
  couponInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    height: 44,
    backgroundColor: colors.background,
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  appliedCoupon: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: brandTheme.greenSoft,
    padding: 12,
    borderRadius: radius.sm,
  },
  appliedCode: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
  },
  appliedSave: {
    fontSize: 12,
    color: colors.success,
    marginTop: 2,
  },
  offerPill: {
    backgroundColor: brandTheme.goldSoft,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  offerPillCode: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.secondary,
  },
  offerPillSub: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  sumRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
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
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    marginTop: 8,
    paddingTop: 10,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  totalVal: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.primary,
  },
});

import React, { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, CreditCard, MapPin, Truck } from 'lucide-react-native';
import { colors, radius } from '@holstein/design-tokens';
import { formatCurrency, generateIdempotencyKey } from '@holstein/shared-utils';
import { mobileApiClient } from '../src/lib/api';
import { toFriendlyError } from '../src/lib/errors';
import {
  AppCard,
  brandTheme,
  ErrorBanner,
  FormModal,
  LabeledInput,
  LoadingState,
  OutlineButton,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
} from '../src/components/AppUI';

export default function MobileCheckoutScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [paymentProvider, setPaymentProvider] = useState<'OFFLINE' | 'RAZORPAY'>('OFFLINE');
  const [addAddrModal, setAddAddrModal] = useState(false);

  const [label, setLabel] = useState('Farm Address');
  const [recipientName, setRecipientName] = useState('');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Punjab');
  const [pincode, setPincode] = useState('');

  const cartQuery = useQuery({
    queryKey: ['mobile-cart'],
    queryFn: () => mobileApiClient.commerce.getCart().then((r) => r.data),
  });

  const addressesQuery = useQuery({
    queryKey: ['mobile-addresses'],
    queryFn: () => mobileApiClient.commerce.getAddresses().then((r) => r.data),
  });

  useEffect(() => {
    const list = addressesQuery.data || [];
    if (list.length > 0 && !selectedAddressId) {
      const def = list.find((a) => a.isDefault) || list[0];
      setSelectedAddressId(def._id);
    }
  }, [addressesQuery.data, selectedAddressId]);

  const quotationQuery = useQuery({
    queryKey: ['mobile-quotation', selectedAddressId, cartQuery.data?.couponCode],
    queryFn: () =>
      mobileApiClient.commerce
        .requestQuotation({
          addressId: selectedAddressId || undefined,
          couponCode: cartQuery.data?.couponCode,
        })
        .then((r) => r.data),
    enabled: Boolean(cartQuery.data?.items?.length),
  });

  const createAddrMut = useMutation({
    mutationFn: () =>
      mobileApiClient.commerce.createAddress({
        label: label.trim() || 'Farm',
        recipientName: recipientName.trim(),
        phone: phone.trim(),
        line1: line1.trim(),
        city: city.trim(),
        state: stateName.trim(),
        pincode: pincode.trim(),
        country: 'India',
        isDefault: true,
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['mobile-addresses'] });
      setSelectedAddressId(res.data._id);
      setAddAddrModal(false);
      setRecipientName('');
      setPhone('');
      setLine1('');
      setCity('');
      setPincode('');
    },
    onError: (err) => Alert.alert('Address Error', toFriendlyError(err)),
  });

  const placeOrderMut = useMutation({
    mutationFn: () =>
      mobileApiClient.commerce.createOrder({
        addressId: selectedAddressId,
        paymentProvider,
        couponCode: cartQuery.data?.couponCode,
        orderSource: 'ANDROID',
        idempotencyKey: generateIdempotencyKey('android'),
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['mobile-cart'] });
      queryClient.invalidateQueries({ queryKey: ['mobile-cart-badge'] });
      queryClient.invalidateQueries({ queryKey: ['mobile-orders'] });
      const { order, razorpay } = res.data;

      if (paymentProvider === 'RAZORPAY' && razorpay) {
        Alert.alert(
          'Order Created — Online Payment Pending',
          `Order ${order.orderNumber} reserved (${formatCurrency(order.grandTotal)}).\nReference: ${razorpay.orderId}\n\nComplete Razorpay payment on the web portal or contact accounts for verification.`,
          [
            {
              text: 'View Order',
              onPress: () => router.replace(`/order/${order._id}`),
            },
          ],
        );
      } else {
        Alert.alert(
          'Order Placed Successfully',
          `Order ${order.orderNumber} has been submitted for fulfillment.`,
          [
            {
              text: 'Track Order',
              onPress: () => router.replace(`/order/${order._id}`),
            },
          ],
        );
      }
    },
    onError: (err) => Alert.alert('Checkout Failed', toFriendlyError(err)),
  });

  const cart = cartQuery.data;
  const quote = quotationQuery.data;
  const addresses = addressesQuery.data || [];

  if (cartQuery.isLoading || addressesQuery.isLoading) {
    return (
      <ScreenContainer title="Checkout" onBack={() => router.back()}>
        <LoadingState message="Preparing checkout..." />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer title="Checkout" subtitle="Verify delivery address & payment" onBack={() => router.back()}>
      {cartQuery.isError ? (
        <ErrorBanner message={toFriendlyError(cartQuery.error)} onRetry={() => cartQuery.refetch()} />
      ) : null}

      {/* Delivery Address */}
      <SectionHeader
        title="Delivery Address"
        actionLabel="+ Add New"
        onAction={() => setAddAddrModal(true)}
      />

      {addresses.length === 0 ? (
        <AppCard>
          <Text style={styles.emptyText}>No saved delivery addresses yet.</Text>
          <PrimaryButton
            label="Add Shipping Address"
            onPress={() => setAddAddrModal(true)}
            style={{ marginTop: 10 }}
          />
        </AppCard>
      ) : (
        addresses.map((addr) => {
          const selected = addr._id === selectedAddressId;
          return (
            <AppCard
              key={addr._id}
              onPress={() => setSelectedAddressId(addr._id)}
              style={[
                styles.addrCard,
                selected && { borderColor: colors.primary, backgroundColor: brandTheme.greenSoft },
              ]}
            >
              <View style={styles.addrTop}>
                <View style={styles.addrTitleRow}>
                  <MapPin size={16} color={selected ? colors.primary : colors.textMuted} />
                  <Text style={styles.addrLabel}>{addr.label}</Text>
                </View>
                {selected ? <CheckCircle2 size={18} color={colors.primary} /> : null}
              </View>
              <Text style={styles.addrText}>
                {addr.recipientName} • {addr.phone}
              </Text>
              <Text style={styles.addrSub}>
                {addr.line1}
                {addr.line2 ? `, ${addr.line2}` : ''}, {addr.city}, {addr.state} - {addr.pincode}
              </Text>
            </AppCard>
          );
        })
      )}

      <OutlineButton
        label="Manage All Addresses"
        onPress={() => router.push('/addresses')}
      />

      {/* Payment Method */}
      <SectionHeader title="Payment Method" />
      <View style={{ gap: 8 }}>
        <Pressable
          onPress={() => setPaymentProvider('OFFLINE')}
          style={[
            styles.payCard,
            paymentProvider === 'OFFLINE' && styles.payCardActive,
          ]}
        >
          <Truck
            size={20}
            color={paymentProvider === 'OFFLINE' ? colors.primary : colors.textMuted}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.payTitle}>Cash / Bank Transfer on Delivery</Text>
            <Text style={styles.payDesc}>Pay upon feed delivery or direct NEFT</Text>
          </View>
          {paymentProvider === 'OFFLINE' ? (
            <CheckCircle2 size={18} color={colors.primary} />
          ) : null}
        </Pressable>

        <Pressable
          onPress={() => setPaymentProvider('RAZORPAY')}
          style={[
            styles.payCard,
            paymentProvider === 'RAZORPAY' && styles.payCardActive,
          ]}
        >
          <CreditCard
            size={20}
            color={paymentProvider === 'RAZORPAY' ? colors.primary : colors.textMuted}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.payTitle}>Razorpay Online Payment</Text>
            <Text style={styles.payDesc}>Creates Razorpay payment reference on order</Text>
          </View>
          {paymentProvider === 'RAZORPAY' ? (
            <CheckCircle2 size={18} color={colors.primary} />
          ) : null}
        </Pressable>
      </View>

      {/* Final Total */}
      <AppCard>
        <Text style={styles.cardHeading}>Final Summary ({cart?.items?.length || 0} items)</Text>
        <View style={styles.sumRow}>
          <Text style={styles.sumLabel}>Subtotal</Text>
          <Text style={styles.sumVal}>
            {formatCurrency(quote?.subtotal ?? cart?.subtotal ?? 0)}
          </Text>
        </View>
        {(quote?.discountAmount ?? cart?.discountAmount ?? 0) > 0 ? (
          <View style={styles.sumRow}>
            <Text style={styles.sumLabel}>Coupon ({cart?.couponCode})</Text>
            <Text style={[styles.sumVal, { color: colors.success }]}>
              -{formatCurrency(quote?.discountAmount ?? cart?.discountAmount ?? 0)}
            </Text>
          </View>
        ) : null}
        <View style={styles.sumRow}>
          <Text style={styles.sumLabel}>Tax (GST)</Text>
          <Text style={styles.sumVal}>
            {formatCurrency(quote?.taxAmount ?? cart?.taxAmount ?? 0)}
          </Text>
        </View>
        <View style={styles.sumRow}>
          <Text style={styles.sumLabel}>Shipping Fee</Text>
          <Text style={styles.sumVal}>
            {formatCurrency(quote?.shippingFee ?? cart?.shippingFee ?? 0)}
          </Text>
        </View>
        <View style={[styles.sumRow, styles.totalRow]}>
          <Text style={styles.totalLabel}>Payable Amount</Text>
          <Text style={styles.totalVal}>
            {formatCurrency(quote?.grandTotal ?? cart?.grandTotal ?? 0)}
          </Text>
        </View>

        <PrimaryButton
          label="Place Order Now"
          disabled={!selectedAddressId || !cart?.items?.length}
          loading={placeOrderMut.isPending}
          onPress={() => placeOrderMut.mutate()}
          style={{ marginTop: 14 }}
        />
      </AppCard>

      {/* Add Address Modal */}
      <FormModal
        visible={addAddrModal}
        title="Add Delivery Address"
        onClose={() => setAddAddrModal(false)}
        submitLabel="Save Address"
        submitting={createAddrMut.isPending}
        onSubmit={() => {
          if (!recipientName.trim() || !phone.trim() || !line1.trim() || !city.trim() || !pincode.trim()) {
            Alert.alert('Required Fields', 'Please complete recipient, phone, street, city, and pincode.');
            return;
          }
          createAddrMut.mutate();
        }}
      >
        <LabeledInput label="Label" value={label} onChangeText={setLabel} placeholder="e.g. Main Dairy Farm" />
        <LabeledInput label="Recipient Name" required value={recipientName} onChangeText={setRecipientName} placeholder="Full name" />
        <LabeledInput label="Phone Number" required value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="10-digit mobile" />
        <LabeledInput label="Address Line" required value={line1} onChangeText={setLine1} placeholder="Village / Plot / Road" />
        <LabeledInput label="City / Tehsil" required value={city} onChangeText={setCity} placeholder="City" />
        <LabeledInput label="State" required value={stateName} onChangeText={setStateName} placeholder="State" />
        <LabeledInput label="Pincode" required value={pincode} onChangeText={setPincode} keyboardType="numeric" placeholder="6-digit pincode" />
      </FormModal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  emptyText: {
    fontSize: 13,
    color: colors.textMuted,
  },
  addrCard: {
    padding: 12,
  },
  addrTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  addrTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  addrLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  addrText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
    marginTop: 5,
  },
  addrSub: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    lineHeight: 17,
  },
  payCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 14,
  },
  payCardActive: {
    borderColor: colors.primary,
    backgroundColor: brandTheme.greenSoft,
  },
  payTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  payDesc: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  cardHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 8,
  },
  sumRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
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
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  totalVal: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.primary,
  },
});

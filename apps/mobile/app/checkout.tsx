import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, TextInput } from 'react-native-paper';
import { colors } from '@holstein/design-tokens';
import { formatCurrency, generateIdempotencyKey } from '@holstein/shared-utils';
import { mobileApiClient } from '../src/lib/api';

export default function MobileCheckoutScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [idemKey] = useState(() => generateIdempotencyKey('mob_order'));
  const [recipientName, setRecipientName] = useState('');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const { data: addresses = [] } = useQuery({
    queryKey: ['mobile-addresses'],
    queryFn: async () => (await mobileApiClient.commerce.getAddresses()).data,
  });

  const { data: quotation } = useQuery({
    queryKey: ['mobile-quotation'],
    queryFn: async () => (await mobileApiClient.commerce.requestQuotation({})).data,
  });

  const placeOrderMutation = useMutation({
    mutationFn: async () => {
      let addressId = addresses[0]?._id;
      if (!addressId) {
        const addrRes = await mobileApiClient.commerce.createAddress({
          label: 'Farm',
          recipientName,
          phone,
          line1,
          city,
          state: 'Punjab',
          pincode,
          isDefault: true,
        });
        addressId = addrRes.data._id;
      }
      return mobileApiClient.commerce.createOrder({
        addressId,
        idempotencyKey: idemKey,
        orderSource: 'ANDROID',
        paymentMethod: 'RAZORPAY',
      });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['mobile-cart'] });
      queryClient.invalidateQueries({ queryKey: ['mobile-orders'] });
      setStatusMsg(
        `Order ${res.data.order.orderNumber} created (${res.data.order.orderStatus}).`,
      );
      setTimeout(() => router.replace('/(tabs)/orders'), 1500);
    },
    onError: (err: Error) => setStatusMsg(err.message),
  });

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {statusMsg ? <Text style={styles.msg}>{statusMsg}</Text> : null}

      {addresses.length === 0 ? (
        <Card style={styles.card}>
          <Card.Title title="Delivery Address" />
          <Card.Content style={{ gap: 8 }}>
            <TextInput label="Recipient Name" value={recipientName} onChangeText={setRecipientName} mode="outlined" />
            <TextInput label="10-digit Mobile" value={phone} onChangeText={setPhone} keyboardType="phone-pad" mode="outlined" />
            <TextInput label="Address Line 1" value={line1} onChangeText={setLine1} mode="outlined" />
            <TextInput label="City" value={city} onChangeText={setCity} mode="outlined" />
            <TextInput label="6-digit Pincode" value={pincode} onChangeText={setPincode} keyboardType="numeric" mode="outlined" />
          </Card.Content>
        </Card>
      ) : (
        <Card style={styles.card}>
          <Card.Title title="Delivering To" subtitle={addresses[0].recipientName} />
          <Card.Content>
            <Text>{addresses[0].line1}, {addresses[0].city} - {addresses[0].pincode}</Text>
          </Card.Content>
        </Card>
      )}

      <Card style={styles.card}>
        <Card.Title title="Order Quotation" />
        <Card.Content style={{ gap: 4 }}>
          <Text>Subtotal: {formatCurrency(quotation?.subtotal ?? 0)}</Text>
          <Text>GST: {formatCurrency(quotation?.taxAmount ?? 0)}</Text>
          <Text>Shipping: {formatCurrency(quotation?.shippingFee ?? 0)}</Text>
          <Text style={styles.total}>Payable: {formatCurrency(quotation?.grandTotal ?? 0)}</Text>
          <Button
            mode="contained"
            buttonColor={colors.primary}
            style={{ marginTop: 10 }}
            loading={placeOrderMutation.isPending}
            onPress={() => placeOrderMutation.mutate()}
          >
            Place Order
          </Button>
        </Card.Content>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 14, gap: 12 },
  card: { backgroundColor: '#fff', borderRadius: 14 },
  msg: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  total: { fontSize: 18, fontWeight: '800', color: colors.primary, marginTop: 6 },
});

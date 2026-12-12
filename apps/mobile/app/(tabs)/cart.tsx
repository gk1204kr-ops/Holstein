import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, IconButton } from 'react-native-paper';
import { colors } from '@holstein/design-tokens';
import { formatCurrency } from '@holstein/shared-utils';
import { mobileApiClient } from '../../src/lib/api';

export default function MobileCartScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: cart, isLoading } = useQuery({
    queryKey: ['mobile-cart'],
    queryFn: async () => (await mobileApiClient.commerce.getCart()).data,
  });

  const updateQty = useMutation({
    mutationFn: ({ productId, quantity }: { productId: string; quantity: number }) =>
      mobileApiClient.commerce.upsertCartItem(productId, quantity),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['mobile-cart'] }),
  });

  const removeItem = useMutation({
    mutationFn: (productId: string) => mobileApiClient.commerce.removeCartItem(productId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['mobile-cart'] }),
  });

  return (
    <View style={styles.container}>
      {isLoading ? (
        <Text style={styles.empty}>Loading cart...</Text>
      ) : !cart || cart.items.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.empty}>Your cart is empty.</Text>
          <Button mode="contained" buttonColor={colors.primary} onPress={() => router.push('/(tabs)/catalog')}>
            Browse Dairy Feeds
          </Button>
        </View>
      ) : (
        <>
          <FlatList
            data={cart.items}
            keyExtractor={(i) => i.productId}
            contentContainerStyle={{ gap: 10 }}
            renderItem={({ item }) => (
              <Card style={styles.card}>
                <Card.Content style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name}>{item.name}</Text>
                    <Text style={styles.meta}>
                      {formatCurrency(item.unitPrice)} × {item.quantity} = {formatCurrency(item.lineTotal)}
                    </Text>
                  </View>
                  <View style={styles.qtyRow}>
                    <IconButton
                      icon="minus"
                      size={18}
                      onPress={() =>
                        item.quantity > 1
                          ? updateQty.mutate({ productId: item.productId, quantity: item.quantity - 1 })
                          : removeItem.mutate(item.productId)
                      }
                    />
                    <Text style={styles.qty}>{item.quantity}</Text>
                    <IconButton
                      icon="plus"
                      size={18}
                      onPress={() =>
                        updateQty.mutate({ productId: item.productId, quantity: item.quantity + 1 })
                      }
                    />
                  </View>
                </Card.Content>
              </Card>
            )}
          />

          <Card style={styles.summary}>
            <Card.Content>
              <View style={styles.sumRow}>
                <Text>Subtotal</Text>
                <Text>{formatCurrency(cart.subtotal)}</Text>
              </View>
              <View style={styles.sumRow}>
                <Text>GST & Shipping</Text>
                <Text>{formatCurrency(cart.taxAmount + cart.shippingFee)}</Text>
              </View>
              <View style={[styles.sumRow, { marginTop: 6 }]}>
                <Text style={styles.totalLabel}>Grand Total</Text>
                <Text style={styles.totalVal}>{formatCurrency(cart.grandTotal)}</Text>
              </View>
              <Button
                mode="contained"
                buttonColor={colors.primary}
                style={{ marginTop: 12, borderRadius: 10 }}
                onPress={() => router.push('/checkout')}
              >
                Proceed to Checkout
              </Button>
            </Card.Content>
          </Card>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: 14 },
  emptyBox: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  empty: { textAlign: 'center', color: colors.textMuted },
  card: { backgroundColor: '#fff', borderRadius: 14 },
  row: { flexDirection: 'row', alignItems: 'center' },
  name: { fontSize: 15, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  qtyRow: { flexDirection: 'row', alignItems: 'center' },
  qty: { fontWeight: '700', minWidth: 20, textAlign: 'center' },
  summary: { backgroundColor: '#fff', borderRadius: 16, marginTop: 10 },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  totalLabel: { fontSize: 16, fontWeight: '800' },
  totalVal: { fontSize: 16, fontWeight: '800', color: colors.primary },
});

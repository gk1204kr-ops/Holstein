import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Card, Chip } from 'react-native-paper';
import { colors } from '@holstein/design-tokens';
import { formatCurrency, formatDate } from '@holstein/shared-utils';
import { mobileApiClient } from '../../src/lib/api';

export default function MobileOrdersScreen() {
  const { data: ordersRes, isLoading, refetch } = useQuery({
    queryKey: ['mobile-orders'],
    queryFn: async () => mobileApiClient.commerce.getMyOrders({ limit: 30 }),
  });

  return (
    <View style={styles.container}>
      <FlatList
        data={ordersRes?.data || []}
        keyExtractor={(o) => o._id}
        refreshing={isLoading}
        onRefresh={refetch}
        ListEmptyComponent={<Text style={styles.empty}>No orders found.</Text>}
        contentContainerStyle={{ gap: 10 }}
        renderItem={({ item }) => (
          <Card style={styles.card}>
            <Card.Content>
              <View style={styles.topRow}>
                <Text style={styles.orderNo}>{item.orderNumber}</Text>
                <Text style={styles.total}>{formatCurrency(item.grandTotal)}</Text>
              </View>
              <Text style={styles.date}>{formatDate(item.createdAt, true)}</Text>
              <View style={styles.chips}>
                <Chip compact>{item.orderStatus}</Chip>
                <Chip compact>Pay: {item.paymentStatus}</Chip>
              </View>
            </Card.Content>
          </Card>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: 14 },
  empty: { textAlign: 'center', marginTop: 40, color: colors.textMuted },
  card: { backgroundColor: '#fff', borderRadius: 14 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between' },
  orderNo: { fontSize: 15, fontWeight: '700', color: colors.text },
  total: { fontSize: 15, fontWeight: '800', color: colors.primary },
  date: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  chips: { flexDirection: 'row', gap: 8, marginTop: 8 },
});

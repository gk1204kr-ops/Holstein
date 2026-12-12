import React, { useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Card, Searchbar } from 'react-native-paper';
import { ROLES } from '@holstein/constants';
import { colors } from '@holstein/design-tokens';
import { formatCurrency } from '@holstein/shared-utils';
import { mobileApiClient } from '../../src/lib/api';
import { useMobileAuthStore } from '../../src/store/mobileAuthStore';

export default function MobileCatalogScreen() {
  const router = useRouter();
  const user = useMobileAuthStore((s) => s.user);
  const [search, setSearch] = useState('');

  const { data: productsRes, isLoading, isError, refetch } = useQuery({
    queryKey: ['mobile-products', search],
    queryFn: async () => mobileApiClient.catalog.getProducts({ search: search || undefined, limit: 40 }),
  });

  return (
    <View style={styles.container}>
      <Searchbar
        placeholder="Search cattle feed, SKU..."
        value={search}
        onChangeText={setSearch}
        style={styles.search}
      />

      {isError ? (
        <Text style={styles.errorText}>Unable to reach backend catalog. Pull to refresh when online.</Text>
      ) : (
        <FlatList
          data={productsRes?.data || []}
          keyExtractor={(item) => item._id}
          refreshing={isLoading}
          onRefresh={refetch}
          contentContainerStyle={{ paddingBottom: 24, gap: 10 }}
          renderItem={({ item }) => {
            const effectivePrice =
              user?.roleCode === ROLES.DEALER && item.dealerPrice !== undefined
                ? item.dealerPrice
                : item.sellingPrice;
            return (
              <Card style={styles.card} onPress={() => router.push(`/product/${item._id}`)}>
                <Card.Content>
                  <View style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.sku}>{item.sku} • {item.packSize} {item.unit}</Text>
                      <Text style={styles.name}>{item.name}</Text>
                      <Text numberOfLines={2} style={styles.desc}>
                        {item.shortDescription || item.description}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.price}>{formatCurrency(effectivePrice)}</Text>
                      <Text style={styles.stock}>
                        {item.stockQuantity > 0 ? 'In Stock' : 'Out of Stock'}
                      </Text>
                    </View>
                  </View>
                </Card.Content>
              </Card>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: 14 },
  search: { backgroundColor: '#fff', borderRadius: 12, marginBottom: 12 },
  card: { backgroundColor: '#fff', borderRadius: 14 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  sku: { fontSize: 11, color: colors.secondary, fontWeight: '700' },
  name: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 2 },
  desc: { fontSize: 12, color: colors.textMuted, marginTop: 4 },
  price: { fontSize: 16, fontWeight: '800', color: colors.primary },
  stock: { fontSize: 11, color: colors.success, marginTop: 4 },
  errorText: { color: colors.error, textAlign: 'center', marginTop: 24 },
});

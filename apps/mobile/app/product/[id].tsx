import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, Chip } from 'react-native-paper';
import { ROLES } from '@holstein/constants';
import { colors } from '@holstein/design-tokens';
import { formatCurrency } from '@holstein/shared-utils';
import { mobileApiClient } from '../../src/lib/api';
import { useMobileAuthStore } from '../../src/store/mobileAuthStore';

export default function MobileProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useMobileAuthStore((s) => s.user);
  const [message, setMessage] = useState('');

  const { data: product, isLoading } = useQuery({
    queryKey: ['mobile-product', id],
    queryFn: async () => (await mobileApiClient.catalog.getProductByIdOrSlug(id)).data,
  });

  const addToCart = useMutation({
    mutationFn: () => mobileApiClient.commerce.upsertCartItem(product!._id, 1),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-cart'] });
      setMessage('Added to cart!');
    },
  });

  const toggleWishlist = useMutation({
    mutationFn: () => mobileApiClient.commerce.toggleWishlist(product!._id),
    onSuccess: (res) => setMessage(res.data.wishlisted ? 'Saved to wishlist' : 'Removed from wishlist'),
  });

  if (isLoading || !product) {
    return (
      <View style={styles.center}>
        <Text>Loading product...</Text>
      </View>
    );
  }

  const price =
    user?.roleCode === ROLES.DEALER && product.dealerPrice !== undefined
      ? product.dealerPrice
      : product.sellingPrice;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Card style={styles.card}>
        <Card.Content style={{ gap: 8 }}>
          <View style={styles.chips}>
            <Chip compact>SKU: {product.sku}</Chip>
            <Chip compact>{product.packSize} {product.unit}</Chip>
          </View>
          <Text style={styles.title}>{product.name}</Text>
          <Text style={styles.price}>{formatCurrency(price)}</Text>
          <Text style={styles.desc}>{product.description}</Text>
          {message ? <Text style={styles.msg}>{message}</Text> : null}

          <View style={styles.actions}>
            <Button
              mode="contained"
              buttonColor={colors.primary}
              style={{ flex: 1 }}
              onPress={() => addToCart.mutate()}
              loading={addToCart.isPending}
            >
              Add to Cart
            </Button>
            <Button mode="outlined" onPress={() => toggleWishlist.mutate()}>
              Wishlist
            </Button>
          </View>
          <Button mode="text" onPress={() => router.push('/(tabs)/cart')}>
            Go to Cart →
          </Button>
        </Card.Content>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: '#fff', borderRadius: 16 },
  chips: { flexDirection: 'row', gap: 8 },
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  price: { fontSize: 24, fontWeight: '800', color: colors.primary },
  desc: { fontSize: 14, color: colors.textSecondary, lineHeight: 20 },
  msg: { color: colors.success, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 10 },
});

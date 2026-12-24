import React, { useMemo, useState } from 'react';
import {
  Alert,
  Dimensions,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Heart, ShoppingCart, Tag, X } from 'lucide-react-native';
import { colors, radius, spacing } from '@holstein/design-tokens';
import { ROLES } from '@holstein/constants';
import { formatCurrency } from '@holstein/shared-utils';
import { mobileApiClient } from '../../src/lib/api';
import { toFriendlyError } from '../../src/lib/errors';
import { useMobileAuthStore } from '../../src/store/mobileAuthStore';
import {
  AppCard,
  brandTheme,
  ErrorBanner,
  LoadingState,
  OutlineButton,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
  StatusBadge,
} from '../../src/components/AppUI';

const IMG_WIDTH = Dimensions.get('window').width - spacing.md * 2;

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useMobileAuthStore((s) => s.user);

  const [quantity, setQuantity] = useState(1);
  const [imageIdx, setImageIdx] = useState(0);
  const [zoomVisible, setZoomVisible] = useState(false);

  const productQuery = useQuery({
    queryKey: ['mobile-product-detail', id],
    queryFn: () => mobileApiClient.catalog.getProductByIdOrSlug(String(id)).then((r) => r.data),
    enabled: Boolean(id),
  });

  const relatedQuery = useQuery({
    queryKey: ['mobile-related-products', productQuery.data?.categoryId],
    queryFn: () =>
      mobileApiClient.catalog
        .getProducts({ categoryId: productQuery.data?.categoryId, limit: 6 })
        .then((r) => r.data),
    enabled: Boolean(productQuery.data?.categoryId),
  });

  const promotionsQuery = useQuery({
    queryKey: ['mobile-product-promotions'],
    queryFn: () => mobileApiClient.catalog.getPromotions().then((r) => r.data),
  });

  const wishlistQuery = useQuery({
    queryKey: ['mobile-wishlist', user?._id],
    queryFn: () => mobileApiClient.commerce.getWishlist().then((r) => r.data),
    enabled: Boolean(user),
  });

  const addMutation = useMutation({
    mutationFn: () => mobileApiClient.commerce.upsertCartItem(String(productQuery.data?._id), quantity),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-cart'] });
      queryClient.invalidateQueries({ queryKey: ['mobile-cart-badge'] });
      Alert.alert('Added to Cart', `${quantity} item(s) added to your cart.`);
    },
    onError: (err) => Alert.alert('Cart Error', toFriendlyError(err)),
  });

  const buyNowMutation = useMutation({
    mutationFn: () => mobileApiClient.commerce.upsertCartItem(String(productQuery.data?._id), quantity),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-cart'] });
      queryClient.invalidateQueries({ queryKey: ['mobile-cart-badge'] });
      router.push('/checkout');
    },
    onError: (err) => Alert.alert('Error', toFriendlyError(err)),
  });

  const wishlistMutation = useMutation({
    mutationFn: () => mobileApiClient.commerce.toggleWishlist(String(productQuery.data?._id)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-wishlist'] });
    },
    onError: (err) => Alert.alert('Wishlist', toFriendlyError(err)),
  });

  const product = productQuery.data;
  const isWishlisted = useMemo(
    () => Boolean(wishlistQuery.data?.some((p) => p._id === product?._id)),
    [wishlistQuery.data, product?._id],
  );

  const applicablePromos = useMemo(() => {
    if (!product) return [];
    return (promotionsQuery.data || []).filter((p) => {
      if (!p.isActive) return false;
      const prodMatch =
        !p.applicableProductIds?.length || p.applicableProductIds.includes(product._id);
      const catMatch =
        !p.applicableCategoryIds?.length ||
        p.applicableCategoryIds.includes(product.categoryId);
      return prodMatch && catMatch;
    });
  }, [promotionsQuery.data, product]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    return (relatedQuery.data || []).filter((p) => p._id !== product._id).slice(0, 6);
  }, [relatedQuery.data, product]);

  if (productQuery.isLoading) {
    return (
      <ScreenContainer title="Product Details" onBack={() => router.back()}>
        <LoadingState message="Loading product details..." />
      </ScreenContainer>
    );
  }

  if (productQuery.isError || !product) {
    return (
      <ScreenContainer title="Product Details" onBack={() => router.back()}>
        <ErrorBanner
          message={toFriendlyError(productQuery.error, 'Product could not be loaded.')}
          onRetry={() => productQuery.refetch()}
        />
      </ScreenContainer>
    );
  }

  const unitPrice =
    user?.roleCode === ROLES.DEALER && product.dealerPrice
      ? product.dealerPrice
      : product.sellingPrice;
  const availableStock = Math.max(0, product.stockQuantity - (product.reservedQuantity || 0));
  const discountPercent =
    product.mrp > unitPrice
      ? Math.round(((product.mrp - unitPrice) / product.mrp) * 100)
      : 0;
  const images = product.images?.length ? product.images : [];

  return (
    <ScreenContainer
      title="Product Details"
      subtitle={product.sku}
      onBack={() => router.back()}
      headerRight={
        <Pressable onPress={() => wishlistMutation.mutate()} style={styles.heartBtn} hitSlop={8}>
          <Heart
            size={20}
            color={isWishlisted ? colors.error : colors.textSecondary}
            fill={isWishlisted ? colors.error : 'none'}
          />
        </Pressable>
      }
    >
      {/* Image Gallery */}
      {images.length > 0 ? (
        <View>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => {
              const idx = Math.round(e.nativeEvent.contentOffset.x / IMG_WIDTH);
              setImageIdx(idx);
            }}
          >
            {images.map((uri, idx) => (
              <Pressable key={`${uri}-${idx}`} onPress={() => setZoomVisible(true)}>
                <Image
                  source={{ uri }}
                  style={styles.heroImage}
                  resizeMode="contain"
                />
              </Pressable>
            ))}
          </ScrollView>
          {images.length > 1 ? (
            <View style={styles.dots}>
              {images.map((_, idx) => (
                <View key={idx} style={[styles.dot, idx === imageIdx && styles.dotActive]} />
              ))}
            </View>
          ) : null}
          <Text style={styles.zoomHint}>Tap image to zoom</Text>
        </View>
      ) : null}

      {/* Main Info */}
      <AppCard>
        <View style={styles.topTags}>
          <Text style={styles.skuTag}>
            SKU: {product.sku} • {product.packSize} {product.unit}
          </Text>
          <StatusBadge
            label={availableStock > 0 ? `${availableStock} IN_STOCK` : 'OUT_OF_STOCK'}
            tone={availableStock > 0 ? 'success' : 'danger'}
          />
        </View>

        <Text style={styles.title}>{product.name}</Text>

        {product.animalTypes?.length > 0 ? (
          <View style={styles.animalTags}>
            {product.animalTypes.map((a) => (
              <View key={a} style={styles.animalChip}>
                <Text style={styles.animalChipText}>{a}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.priceBox}>
          {unitPrice > 0 ? (
            <>
              <Text style={styles.price}>{formatCurrency(unitPrice)}</Text>
              {product.mrp > unitPrice ? (
                <>
                  <Text style={styles.mrp}>{formatCurrency(product.mrp)}</Text>
                  <StatusBadge label={`${discountPercent}% OFF`} tone="gold" />
                </>
              ) : null}
            </>
          ) : (
            <Text style={[styles.price, { color: '#4F46E5', fontSize: 18 }]}>
              Contact for Bulk Price
            </Text>
          )}
        </View>
        <Text style={styles.gstNote}>
          GST {product.gstPercent}% applicable • HSN: {product.hsnCode}
        </Text>

        {product.shortDescription ? (
          <Text style={styles.shortDesc}>{product.shortDescription}</Text>
        ) : null}
      </AppCard>

      {/* Quantity & Actions */}
      <AppCard>
        <View style={styles.qtyRow}>
          <Text style={styles.qtyLabel}>Order Quantity</Text>
          <View style={styles.qtyControls}>
            <Pressable
              disabled={quantity <= 1}
              onPress={() => setQuantity((q) => Math.max(1, q - 1))}
              style={[styles.qtyBtn, quantity <= 1 && { opacity: 0.4 }]}
            >
              <Text style={styles.qtyBtnText}>-</Text>
            </Pressable>
            <Text style={styles.qtyVal}>{quantity}</Text>
            <Pressable
              onPress={() =>
                setQuantity((q) => Math.min(Math.max(1, availableStock), q + 1))
              }
              style={styles.qtyBtn}
            >
              <Text style={styles.qtyBtnText}>+</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.actionRow}>
          <OutlineButton
            label={addMutation.isPending ? 'Adding...' : 'Add to Cart'}
            onPress={() => addMutation.mutate()}
            disabled={availableStock <= 0 || addMutation.isPending}
            style={{ flex: 1 }}
          />
          <PrimaryButton
            label="Buy Now"
            onPress={() => buyNowMutation.mutate()}
            disabled={availableStock <= 0}
            loading={buyNowMutation.isPending}
            style={{ flex: 1 }}
          />
        </View>
      </AppCard>

      {/* Applicable Offers */}
      {applicablePromos.length > 0 ? (
        <AppCard style={{ backgroundColor: brandTheme.goldSoft }}>
          <View style={styles.offerHeader}>
            <Tag size={16} color={colors.secondary} />
            <Text style={styles.subHeading}>Available Offers</Text>
          </View>
          {applicablePromos.map((p) => (
            <Text key={p._id} style={styles.offerItem}>
              • Use <Text style={{ fontWeight: '800' }}>{p.code}</Text> for{' '}
              {p.discountType === 'PERCENT'
                ? `${p.discountValue}% off`
                : `${formatCurrency(p.discountValue)} off`}{' '}
              (Min order {formatCurrency(p.minOrderAmount)})
            </Text>
          ))}
        </AppCard>
      ) : null}

      {/* Description */}
      <AppCard>
        <Text style={styles.subHeading}>Product Overview</Text>
        <Text style={styles.bodyText}>{product.description}</Text>
      </AppCard>

      {/* Benefits */}
      {product.benefits?.length > 0 ? (
        <AppCard>
          <Text style={styles.subHeading}>Key Benefits</Text>
          {product.benefits.map((b, idx) => (
            <View key={idx} style={styles.bulletRow}>
              <CheckCircle2 size={15} color={colors.primary} />
              <Text style={styles.bulletText}>{b}</Text>
            </View>
          ))}
        </AppCard>
      ) : null}

      {/* Feeding Instructions */}
      {product.feedingInstructions?.length > 0 ? (
        <AppCard>
          <Text style={styles.subHeading}>Feeding Recommendations</Text>
          {product.feedingInstructions.map((f, idx) => (
            <Text key={idx} style={styles.bulletText}>
              {idx + 1}. {f}
            </Text>
          ))}
        </AppCard>
      ) : null}

      {/* Nutrition Table */}
      {product.nutritionInfo?.length > 0 ? (
        <AppCard>
          <Text style={styles.subHeading}>Guaranteed Nutritional Analysis</Text>
          {product.nutritionInfo.map((n, idx) => (
            <View key={idx} style={styles.nutRow}>
              <Text style={styles.nutKey}>{n.nutrient}</Text>
              <Text style={styles.nutVal}>{n.value}</Text>
            </View>
          ))}
        </AppCard>
      ) : null}

      {/* Related Products */}
      {relatedProducts.length > 0 ? (
        <View>
          <SectionHeader title="Related Formulations" />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 10 }}
          >
            {relatedProducts.map((rp) => (
              <AppCard
                key={rp._id}
                onPress={() => router.replace(`/product/${rp._id}`)}
                style={styles.relatedCard}
              >
                {rp.images?.[0] ? (
                  <Image source={{ uri: rp.images[0] }} style={styles.relatedImg} />
                ) : (
                  <View style={styles.relatedPlaceholder}>
                    <ShoppingCart size={20} color={colors.primary} />
                  </View>
                )}
                <Text style={styles.relatedName} numberOfLines={2}>
                  {rp.name}
                </Text>
                <Text style={styles.relatedPrice}>
                  {formatCurrency(rp.sellingPrice)}
                </Text>
              </AppCard>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* Image Zoom Modal */}
      <Modal
        visible={zoomVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setZoomVisible(false)}
      >
        <View style={styles.zoomModal}>
          <Pressable
            onPress={() => setZoomVisible(false)}
            style={styles.zoomClose}
          >
            <X size={24} color="#FFFFFF" />
          </Pressable>
          {images[imageIdx] ? (
            <Image
              source={{ uri: images[imageIdx] }}
              style={styles.zoomImg}
              resizeMode="contain"
            />
          ) : null}
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  heartBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroImage: {
    width: IMG_WIDTH,
    height: 240,
    borderRadius: radius.md,
    backgroundColor: '#FFFFFF',
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 8,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.border,
  },
  dotActive: {
    width: 18,
    backgroundColor: colors.primary,
  },
  zoomHint: {
    fontSize: 11,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 4,
  },
  topTags: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  skuTag: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.secondary,
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    color: colors.text,
    marginTop: 6,
  },
  animalTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  animalChip: {
    backgroundColor: brandTheme.greenSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  animalChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  priceBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    flexWrap: 'wrap',
  },
  price: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.primary,
  },
  mrp: {
    fontSize: 15,
    color: colors.textMuted,
    textDecorationLine: 'line-through',
  },
  gstNote: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 4,
  },
  shortDesc: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 10,
    lineHeight: 20,
  },
  qtyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  qtyLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  qtyControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  qtyBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBtnText: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.primary,
  },
  qtyVal: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    minWidth: 24,
    textAlign: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  offerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  offerItem: {
    fontSize: 13,
    color: colors.text,
    lineHeight: 20,
  },
  subHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 8,
  },
  bodyText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 6,
  },
  bulletText: {
    flex: 1,
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  nutRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  nutKey: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  nutVal: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  relatedCard: {
    width: 148,
    padding: 10,
  },
  relatedImg: {
    width: '100%',
    height: 92,
    borderRadius: radius.sm,
    marginBottom: 8,
  },
  relatedPlaceholder: {
    width: '100%',
    height: 92,
    borderRadius: radius.sm,
    backgroundColor: brandTheme.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  relatedName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  relatedPrice: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
    marginTop: 4,
  },
  zoomModal: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomClose: {
    position: 'absolute',
    top: 44,
    right: 20,
    zIndex: 10,
    padding: 8,
  },
  zoomImg: {
    width: '94%',
    height: '75%',
  },
});

import React, { useRef } from 'react';
import {
  Animated,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { ArrowRight, Heart, ShoppingCart, Tag } from 'lucide-react-native';
import { colors, radius } from '@holstein/design-tokens';
import { ROLES } from '@holstein/constants';
import { formatCurrency } from '@holstein/shared-utils';
import type { ProductDTO } from '@holstein/shared-types';

const FALLBACK_PRODUCT_IMG =
  'https://res.cloudinary.com/dcqeyhiu8/image/upload/v1770377625/wxtq0qibfdxx4h3ytzkd.webp';

export function MobileProductCard({
  product,
  roleCode,
  isWishlisted,
  adding,
  onPress,
  onAddToCart,
  onToggleWishlist,
  style,
}: {
  product: ProductDTO;
  roleCode?: string;
  isWishlisted?: boolean;
  adding?: boolean;
  onPress: () => void;
  onAddToCart: () => void;
  onToggleWishlist?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const heartAnim = useRef(new Animated.Value(1)).current;

  const unitPrice =
    roleCode === ROLES.DEALER && product.dealerPrice
      ? product.dealerPrice
      : product.sellingPrice;
  const availableStock = Math.max(
    0,
    (product.stockQuantity || 0) - (product.reservedQuantity || 0),
  );
  const discountPct =
    product.mrp > unitPrice && product.mrp > 0
      ? Math.round(((product.mrp - unitPrice) / product.mrp) * 100)
      : 0;
  const savingsAmount =
    product.mrp > unitPrice && unitPrice > 0 ? product.mrp - unitPrice : 0;
  const stageBadge = product.animalTypes?.[0] || product.categoryName || 'FEED';

  const bounceCard = (to: number) => {
    Animated.spring(scaleAnim, {
      toValue: to,
      tension: 140,
      friction: 9,
      useNativeDriver: true,
    }).start();
  };

  const handleHeartPress = () => {
    Animated.sequence([
      Animated.spring(heartAnim, { toValue: 1.28, useNativeDriver: true }),
      Animated.spring(heartAnim, { toValue: 1, useNativeDriver: true }),
    ]).start();
    onToggleWishlist?.();
  };

  return (
    <Animated.View style={[styles.card, { transform: [{ scale: scaleAnim }] }, style]}>
      <Pressable
        onPress={onPress}
        onPressIn={() => bounceCard(0.97)}
        onPressOut={() => bounceCard(1)}
        style={styles.imageWrap}
      >
        {discountPct > 0 ? (
          <View style={styles.discountBadge}>
            <Tag size={10} color="#FFFFFF" />
            <Text style={styles.discountText}>{discountPct}% OFF</Text>
          </View>
        ) : null}

        {onToggleWishlist ? (
          <Pressable
            onPress={handleHeartPress}
            hitSlop={10}
            style={styles.wishlistBtn}
          >
            <Animated.View style={{ transform: [{ scale: heartAnim }] }}>
              <Heart
                size={16}
                color={isWishlisted ? '#EF4444' : '#6B7280'}
                fill={isWishlisted ? '#EF4444' : 'none'}
              />
            </Animated.View>
          </Pressable>
        ) : null}

        <Image
          source={{ uri: product.images?.[0] || FALLBACK_PRODUCT_IMG }}
          style={styles.image}
          resizeMode="contain"
        />
      </Pressable>

      <View style={styles.body}>
        <View style={styles.metaTopRow}>
          <View style={styles.stageBadge}>
            <Text style={styles.stageText} numberOfLines={1}>
              {stageBadge.replace(/_/g, ' ')}
            </Text>
          </View>
          <Text style={styles.packBadge}>
            {product.packSize} {product.unit === 'KG' ? 'Kg' : product.unit}
          </Text>
        </View>

        <Pressable onPress={onPress}>
          <Text style={styles.title} numberOfLines={2}>
            {product.name}
          </Text>
        </Pressable>

        <View style={styles.priceWrap}>
          {unitPrice > 0 ? (
            <>
              <View style={styles.priceRow}>
                <Text style={styles.price}>{formatCurrency(unitPrice)}</Text>
                {product.mrp > unitPrice ? (
                  <Text style={styles.mrp}>{formatCurrency(product.mrp)}</Text>
                ) : null}
              </View>
              {savingsAmount > 0 ? (
                <Text style={styles.savingsText}>
                  Save {formatCurrency(savingsAmount)}
                </Text>
              ) : null}
            </>
          ) : (
            <Text style={styles.bulkPrice}>Request Bulk Quote</Text>
          )}
          {availableStock <= 0 ? (
            <Text style={styles.outStockText}>Currently Out of Stock</Text>
          ) : null}
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={onAddToCart}
            disabled={adding || availableStock <= 0}
            style={({ pressed }) => [
              styles.addBtn,
              (adding || availableStock <= 0) && { backgroundColor: '#9CA3AF' },
              pressed && { opacity: 0.88 },
            ]}
          >
            <ShoppingCart size={13} color="#FFFFFF" />
            <Text style={styles.btnText}>
              {adding ? 'Adding...' : 'Add'}
            </Text>
          </Pressable>
          <Pressable
            onPress={onPress}
            style={({ pressed }) => [styles.detailsBtn, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.detailsBtnText}>View</Text>
            <ArrowRight size={13} color={colors.primary} />
          </Pressable>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#EAE1CE',
    overflow: 'hidden',
    shadowColor: '#0F291A',
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 5,
  },
  imageWrap: {
    position: 'relative',
    backgroundColor: '#FFFDF8',
    height: 152,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discountBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    zIndex: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DC2626',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: radius.full,
  },
  discountText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  wishlistBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 5,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EFE9D8',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  body: {
    borderTopWidth: 1,
    borderTopColor: '#F3EFE4',
    padding: 12,
    gap: 6,
  },
  metaTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  stageBadge: {
    backgroundColor: '#EAF4ED',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    maxWidth: '64%',
  },
  stageText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#1E5B32',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  packBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: '#8F6828',
  },
  title: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#111827',
    lineHeight: 18,
    minHeight: 36,
  },
  priceWrap: {
    marginTop: 2,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  price: {
    fontSize: 16,
    fontWeight: '900',
    color: '#111827',
  },
  mrp: {
    fontSize: 11.5,
    color: '#9CA3AF',
    textDecorationLine: 'line-through',
  },
  savingsText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#15803D',
    marginTop: 1,
  },
  bulkPrice: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  outStockText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#DC2626',
    marginTop: 2,
  },
  actions: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 6,
  },
  addBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#1E5B32',
    paddingVertical: 9,
    borderRadius: 10,
  },
  btnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  detailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    backgroundColor: '#FBF5E6',
    borderWidth: 1,
    borderColor: '#E6D8B8',
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 10,
  },
  detailsBtnText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '800',
  },
});

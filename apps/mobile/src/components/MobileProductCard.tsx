import React from 'react';
import { Image, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { ArrowRight, Heart, ShoppingCart, Tag } from 'lucide-react-native';
import { colors, radius } from '@holstein/design-tokens';
import { ROLES } from '@holstein/constants';
import { formatCurrency } from '@holstein/shared-utils';
import type { ProductDTO } from '@holstein/shared-types';
import { brandTheme } from './AppUI';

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
  const stageBadge = product.animalTypes?.[0] || product.categoryName || 'FEED';

  return (
    <View style={[styles.card, style]}>
      <Pressable onPress={onPress} style={styles.imageWrap}>
        {discountPct > 0 ? (
          <View style={styles.discountBadge}>
            <Tag size={10} color="#FFFFFF" />
            <Text style={styles.discountText}>{discountPct}% OFF</Text>
          </View>
        ) : null}

        {onToggleWishlist ? (
          <Pressable
            onPress={onToggleWishlist}
            hitSlop={10}
            style={styles.wishlistBtn}
          >
            <Heart
              size={16}
              color={isWishlisted ? colors.error : colors.textMuted}
              fill={isWishlisted ? colors.error : 'none'}
            />
          </Pressable>
        ) : null}

        <Image
          source={{ uri: product.images?.[0] || FALLBACK_PRODUCT_IMG }}
          style={styles.image}
          resizeMode="contain"
        />
      </Pressable>

      <View style={styles.body}>
        <Pressable onPress={onPress}>
          <Text style={styles.title} numberOfLines={2}>
            {product.name}
          </Text>
        </Pressable>

        <View style={styles.stageBadge}>
          <Text style={styles.stageText} numberOfLines={1}>
            {stageBadge.replace(/_/g, ' ')}
          </Text>
        </View>

        <View style={styles.priceWrap}>
          {unitPrice > 0 ? (
            <View style={styles.priceRow}>
              <Text style={styles.price}>{formatCurrency(unitPrice)}</Text>
              {product.mrp > unitPrice ? (
                <Text style={styles.mrp}>{formatCurrency(product.mrp)}</Text>
              ) : null}
            </View>
          ) : (
            <Text style={styles.bulkPrice}>Contact for Bulk Price</Text>
          )}
          <Text style={styles.packText}>
            {product.packSize} {product.unit === 'KG' ? 'Kg' : product.unit}
            {availableStock <= 0 ? ' • Out of Stock' : ''}
          </Text>
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={onAddToCart}
            disabled={adding || availableStock <= 0}
            style={[
              styles.addBtn,
              (adding || availableStock <= 0) && { backgroundColor: '#9CA3AF' },
            ]}
          >
            <ShoppingCart size={13} color="#FFFFFF" />
            <Text style={styles.btnText}>
              {adding ? 'Adding' : 'Add to Cart'}
            </Text>
          </Pressable>
          <Pressable onPress={onPress} style={styles.detailsBtn}>
            <Text style={styles.btnText}>Details</Text>
            <ArrowRight size={13} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#EFE9D8',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  imageWrap: {
    position: 'relative',
    backgroundColor: '#FFFFFF',
    height: 155,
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
    backgroundColor: '#EF4444',
    paddingHorizontal: 8,
    paddingVertical: 3,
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
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FAF6ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  body: {
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    padding: 12,
    gap: 6,
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
    color: '#111827',
    lineHeight: 19,
  },
  stageBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  stageText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#4F46E5',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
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
    fontWeight: '800',
    color: '#111827',
  },
  mrp: {
    fontSize: 12,
    color: '#9CA3AF',
    textDecorationLine: 'line-through',
  },
  bulkPrice: {
    fontSize: 13,
    fontWeight: '800',
    color: '#4F46E5',
  },
  packText: {
    fontSize: 11,
    color: '#6B7280',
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
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 8,
  },
  detailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: brandTheme.forest,
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  btnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
});

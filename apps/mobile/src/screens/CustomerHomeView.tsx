import React, { useEffect, useMemo, useState } from 'react';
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
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Heart,
  Search,
  ShoppingCart,
  Tag,
  X,
} from 'lucide-react-native';
import { colors, radius, spacing } from '@holstein/design-tokens';
import { ROLES } from '@holstein/constants';
import { formatCurrency } from '@holstein/shared-utils';
import type { BannerDTO, ProductDTO, PromotionDTO } from '@holstein/shared-types';
import { mobileApiClient } from '../lib/api';
import { toFriendlyError } from '../lib/errors';
import { useMobileAuthStore } from '../store/mobileAuthStore';
import { useMobileUiStore } from '../store/mobileUiStore';
import {
  AppCard,
  brandTheme,
  EmptyState,
  ErrorBanner,
  LoadingState,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
  StatusBadge,
} from '../components/AppUI';

const SCREEN_WIDTH = Dimensions.get('window').width;
const BANNER_WIDTH = SCREEN_WIDTH - spacing.md * 2;

export default function CustomerHomeView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useMobileAuthStore((s) => s.user);
  const { dismissPopup, isPopupDismissedRecently } = useMobileUiStore();

  const [bannerIndex, setBannerIndex] = useState(0);
  const [activePopup, setActivePopup] = useState<PromotionDTO | null>(null);

  const siteQuery = useQuery({
    queryKey: ['mobile-storefront-public'],
    queryFn: () => mobileApiClient.cms.getPublicSiteData().then((r) => r.data),
  });

  const productsQuery = useQuery({
    queryKey: ['mobile-home-products'],
    queryFn: () => mobileApiClient.catalog.getProducts({ limit: 12 }).then((r) => r.data),
  });

  const promotionsQuery = useQuery({
    queryKey: ['mobile-home-promotions'],
    queryFn: () => mobileApiClient.catalog.getPromotions().then((r) => r.data),
  });

  const popupsQuery = useQuery({
    queryKey: ['mobile-active-popups'],
    queryFn: () => mobileApiClient.catalog.getActivePopups().then((r) => r.data),
  });

  const wishlistQuery = useQuery({
    queryKey: ['mobile-wishlist', user?._id],
    queryFn: () => mobileApiClient.commerce.getWishlist().then((r) => r.data),
    enabled: Boolean(user),
  });

  const notificationsQuery = useQuery({
    queryKey: ['mobile-notifications-badge', user?._id],
    queryFn: () => mobileApiClient.erp.getNotifications().then((r) => r.data),
    enabled: Boolean(user),
  });

  const unreadNotifications =
    notificationsQuery.data?.filter((n) => !n.isRead).length ?? 0;

  const banners: BannerDTO[] = useMemo(() => {
    const all = (siteQuery.data?.banners || []).filter((b) => b.isActive);
    const mobileFirst = all.filter((b) => b.placement === 'MOBILE_HOME');
    const hero = all.filter((b) => b.placement !== 'MOBILE_HOME');
    return [...mobileFirst, ...hero].sort((a, b) => a.sortOrder - b.sortOrder);
  }, [siteQuery.data?.banners]);

  useEffect(() => {
    const popups = popupsQuery.data || [];
    const candidate = popups.find(
      (p) => p.isActive && !isPopupDismissedRecently(p._id, 12),
    );
    if (candidate) setActivePopup(candidate);
  }, [popupsQuery.data, isPopupDismissedRecently]);

  const wishlistIds = useMemo(
    () => new Set((wishlistQuery.data || []).map((p) => p._id)),
    [wishlistQuery.data],
  );

  const addToCartMut = useMutation({
    mutationFn: (productId: string) =>
      mobileApiClient.commerce.upsertCartItem(productId, 1),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-cart'] });
      queryClient.invalidateQueries({ queryKey: ['mobile-cart-badge'] });
      Alert.alert('Added to Cart', 'Product added to your cart.');
    },
    onError: (err) => Alert.alert('Cart Error', toFriendlyError(err)),
  });

  const toggleWishlistMut = useMutation({
    mutationFn: (productId: string) =>
      mobileApiClient.commerce.toggleWishlist(productId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-wishlist'] });
    },
    onError: (err) => Alert.alert('Wishlist', toFriendlyError(err)),
  });

  const applyCouponMut = useMutation({
    mutationFn: (code: string) => mobileApiClient.commerce.applyCoupon(code),
    onSuccess: (_res, code) => {
      queryClient.invalidateQueries({ queryKey: ['mobile-cart'] });
      Alert.alert('Offer Applied', `Coupon ${code} applied to your cart.`);
      setActivePopup(null);
    },
    onError: (err) => Alert.alert('Coupon Notice', toFriendlyError(err)),
  });

  const categories = siteQuery.data?.categories || [];
  const featuredProducts = useMemo(() => {
    const feat = siteQuery.data?.featuredProducts || [];
    if (feat.length > 0) return feat;
    return (productsQuery.data || []).slice(0, 6);
  }, [siteQuery.data?.featuredProducts, productsQuery.data]);

  const recommendedProducts = useMemo(() => {
    const featIds = new Set(featuredProducts.map((p) => p._id));
    return (productsQuery.data || []).filter((p) => !featIds.has(p._id)).slice(0, 8);
  }, [featuredProducts, productsQuery.data]);

  const activeOffers = (promotionsQuery.data || []).filter((p) => p.isActive);

  const getDisplayPrice = (p: ProductDTO) =>
    user?.roleCode === ROLES.DEALER && p.dealerPrice
      ? p.dealerPrice
      : p.sellingPrice;

  const isLoading = siteQuery.isLoading && productsQuery.isLoading;

  const handleRefresh = () => {
    siteQuery.refetch();
    productsQuery.refetch();
    promotionsQuery.refetch();
    wishlistQuery.refetch();
    notificationsQuery.refetch();
  };

  return (
    <ScreenContainer
      refreshing={siteQuery.isRefetching || productsQuery.isRefetching}
      onRefresh={handleRefresh}
    >
      {/* Top Storefront Bar */}
      <View style={styles.topBar}>
        <View style={{ flex: 1 }}>
          <Text style={styles.greeting}>
            Hello, {user?.name || 'Customer'}
          </Text>
          <Text style={styles.subGreeting}>Holstein Nutrition Store</Text>
        </View>
        <Pressable
          onPress={() => router.push('/notifications')}
          style={styles.bellBtn}
          hitSlop={8}
        >
          <Bell size={20} color={colors.primary} />
          {unreadNotifications > 0 ? (
            <View style={styles.bellBadge}>
              <Text style={styles.bellBadgeText}>
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      {/* Search Shortcut */}
      <Pressable
        onPress={() => router.push('/(tabs)/catalog')}
        style={styles.searchPill}
      >
        <Search size={18} color={colors.textMuted} />
        <Text style={styles.searchPillText}>
          Search cattle feeds, minerals, SKU...
        </Text>
      </Pressable>

      {siteQuery.isError && productsQuery.isError ? (
        <ErrorBanner
          message={toFriendlyError(siteQuery.error || productsQuery.error)}
          onRetry={handleRefresh}
        />
      ) : null}

      {isLoading ? (
        <LoadingState message="Loading storefront..." />
      ) : (
        <>
          {/* Admin-Managed Banners Carousel */}
          {banners.length > 0 ? (
            <View>
              <ScrollView
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onMomentumScrollEnd={(e) => {
                  const idx = Math.round(e.nativeEvent.contentOffset.x / BANNER_WIDTH);
                  setBannerIndex(idx);
                }}
              >
                {banners.map((banner) => (
                  <Pressable
                    key={banner._id}
                    onPress={() => router.push('/(tabs)/catalog')}
                    style={styles.bannerSlide}
                  >
                    <Image
                      source={{ uri: banner.mobileImageUrl || banner.imageUrl }}
                      style={styles.bannerImg}
                      resizeMode={banner.imageFit === 'CONTAIN' ? 'contain' : 'cover'}
                    />
                    {banner.title || banner.subtitle ? (
                      <View style={styles.bannerOverlay}>
                        {banner.title ? (
                          <Text style={styles.bannerTitle} numberOfLines={1}>
                            {banner.title}
                          </Text>
                        ) : null}
                        {banner.subtitle ? (
                          <Text style={styles.bannerSubtitle} numberOfLines={2}>
                            {banner.subtitle}
                          </Text>
                        ) : null}
                      </View>
                    ) : null}
                  </Pressable>
                ))}
              </ScrollView>
              {banners.length > 1 ? (
                <View style={styles.dotsRow}>
                  {banners.map((b, idx) => (
                    <View
                      key={b._id}
                      style={[styles.dot, idx === bannerIndex && styles.dotActive]}
                    />
                  ))}
                </View>
              ) : null}
            </View>
          ) : (
            <AppCard style={styles.fallbackHero}>
              <Text style={styles.heroEyebrow}>HOLSTEIN NUTRITION</Text>
              <Text style={styles.heroHeading}>
                Science-Backed Dairy Cattle & Calf Rations
              </Text>
              <PrimaryButton
                label="Explore Store Catalog"
                onPress={() => router.push('/(tabs)/catalog')}
                style={{ marginTop: 12 }}
              />
            </AppCard>
          )}

          {/* Active Offers / Coupon Strip */}
          {activeOffers.length > 0 ? (
            <View>
              <SectionHeader
                title="Active Offers & Coupons"
                subtitle="Tap to apply directly to your cart"
              />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10, paddingVertical: 4 }}
              >
                {activeOffers.map((promo) => (
                  <AppCard key={promo._id} style={styles.offerCard}>
                    <View style={styles.offerTop}>
                      <Tag size={15} color={colors.secondary} />
                      <Text style={styles.offerCode}>{promo.code}</Text>
                    </View>
                    <Text style={styles.offerTitle} numberOfLines={1}>
                      {promo.title}
                    </Text>
                    <Text style={styles.offerDesc} numberOfLines={2}>
                      {promo.discountType === 'PERCENT'
                        ? `${promo.discountValue}% OFF`
                        : `${formatCurrency(promo.discountValue)} OFF`}{' '}
                      • Min {formatCurrency(promo.minOrderAmount)}
                    </Text>
                    <Pressable
                      onPress={() => applyCouponMut.mutate(promo.code)}
                      style={styles.applyOfferBtn}
                    >
                      <Text style={styles.applyOfferText}>Apply to Cart</Text>
                    </Pressable>
                  </AppCard>
                ))}
              </ScrollView>
            </View>
          ) : null}

          {/* Categories Strip */}
          {categories.length > 0 ? (
            <View>
              <SectionHeader
                title="Shop by Category"
                actionLabel="View All"
                onAction={() => router.push('/categories')}
              />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10, paddingVertical: 4 }}
              >
                {categories.map((cat) => (
                  <Pressable
                    key={cat._id}
                    onPress={() =>
                      router.push({
                        pathname: '/(tabs)/catalog',
                        params: { categoryId: cat._id, categoryName: cat.name },
                      })
                    }
                    style={styles.catCard}
                  >
                    {cat.imageUrl ? (
                      <Image source={{ uri: cat.imageUrl }} style={styles.catImg} />
                    ) : (
                      <View style={styles.catPlaceholder}>
                        <Text style={styles.catInitial}>{cat.name[0]}</Text>
                      </View>
                    )}
                    <Text style={styles.catName} numberOfLines={2}>
                      {cat.name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          {/* Featured Products */}
          <SectionHeader
            title="Featured Nutrition"
            actionLabel="All Products"
            onAction={() => router.push('/(tabs)/catalog')}
          />

          {featuredProducts.length === 0 ? (
            <EmptyState
              title="No products available"
              message="Check back soon for new cattle feed formulations."
            />
          ) : (
            featuredProducts.map((product) => {
              const price = getDisplayPrice(product);
              const availableStock = Math.max(
                0,
                product.stockQuantity - (product.reservedQuantity || 0),
              );
              const inWishlist = wishlistIds.has(product._id);

              return (
                <AppCard
                  key={product._id}
                  onPress={() => router.push(`/product/${product._id}`)}
                  style={styles.productCard}
                >
                  <View style={styles.productRow}>
                    {product.images?.[0] ? (
                      <Image
                        source={{ uri: product.images[0] }}
                        style={styles.productImg}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.productImgPlaceholder}>
                        <Text style={styles.catInitial}>H</Text>
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <View style={styles.productTopRow}>
                        <Text style={styles.skuText}>
                          {product.sku} • {product.packSize} {product.unit}
                        </Text>
                        <Pressable
                          onPress={() => toggleWishlistMut.mutate(product._id)}
                          hitSlop={10}
                        >
                          <Heart
                            size={18}
                            color={inWishlist ? colors.error : colors.textMuted}
                            fill={inWishlist ? colors.error : 'none'}
                          />
                        </Pressable>
                      </View>
                      <Text style={styles.productName} numberOfLines={2}>
                        {product.name}
                      </Text>
                      <View style={styles.priceRow}>
                        <Text style={styles.price}>{formatCurrency(price)}</Text>
                        {product.mrp > price ? (
                          <Text style={styles.mrp}>
                            {formatCurrency(product.mrp)}
                          </Text>
                        ) : null}
                        <StatusBadge
                          label={availableStock > 0 ? 'IN_STOCK' : 'OUT_OF_STOCK'}
                          tone={availableStock > 0 ? 'success' : 'danger'}
                        />
                      </View>
                      <View style={styles.productActions}>
                        <Pressable
                          disabled={availableStock <= 0 || addToCartMut.isPending}
                          onPress={() => addToCartMut.mutate(product._id)}
                          style={[
                            styles.cartMiniBtn,
                            availableStock <= 0 && { opacity: 0.45 },
                          ]}
                        >
                          <ShoppingCart size={14} color="#FFFFFF" />
                          <Text style={styles.cartMiniText}>
                            {availableStock > 0 ? 'Add to Cart' : 'Out of Stock'}
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => router.push(`/product/${product._id}`)}
                          style={styles.detailMiniBtn}
                        >
                          <Text style={styles.detailMiniText}>Details</Text>
                        </Pressable>
                      </View>
                    </View>
                  </View>
                </AppCard>
              );
            })
          )}

          {/* Recommended Products */}
          {recommendedProducts.length > 0 ? (
            <View>
              <SectionHeader title="More Feeds & Supplements" />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10 }}
              >
                {recommendedProducts.map((p) => {
                  const price = getDisplayPrice(p);
                  return (
                    <AppCard
                      key={p._id}
                      onPress={() => router.push(`/product/${p._id}`)}
                      style={styles.recCard}
                    >
                      {p.images?.[0] ? (
                        <Image source={{ uri: p.images[0] }} style={styles.recImg} />
                      ) : (
                        <View style={styles.recImgPlaceholder}>
                          <Text style={styles.catInitial}>H</Text>
                        </View>
                      )}
                      <Text style={styles.recTitle} numberOfLines={2}>
                        {p.name}
                      </Text>
                      <Text style={styles.recPack}>
                        {p.packSize} {p.unit}
                      </Text>
                      <Text style={styles.price}>{formatCurrency(price)}</Text>
                    </AppCard>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}
        </>
      )}

      {/* Promotional Popup Modal */}
      <Modal
        visible={Boolean(activePopup)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (activePopup) dismissPopup(activePopup._id);
          setActivePopup(null);
        }}
      >
        <View style={styles.popupBackdrop}>
          <View style={styles.popupCard}>
            <Pressable
              onPress={() => {
                if (activePopup) dismissPopup(activePopup._id);
                setActivePopup(null);
              }}
              style={styles.popupClose}
              hitSlop={10}
            >
              <X size={20} color={colors.text} />
            </Pressable>
            {activePopup?.popupImageUrl ? (
              <Image
                source={{ uri: activePopup.popupImageUrl }}
                style={styles.popupImg}
                resizeMode="cover"
              />
            ) : null}
            <View style={styles.popupBody}>
              <Text style={styles.popupTag}>LIMITED OFFER</Text>
              <Text style={styles.popupTitle}>
                {activePopup?.popupTitle || activePopup?.title}
              </Text>
              {activePopup?.popupSubtitle ? (
                <Text style={styles.popupSub}>{activePopup.popupSubtitle}</Text>
              ) : null}
              <Text style={styles.popupDesc}>
                {activePopup?.popupDescription || activePopup?.description}
              </Text>
              <View style={styles.couponBox}>
                <Text style={styles.couponBoxLabel}>COUPON CODE</Text>
                <Text style={styles.couponBoxCode}>{activePopup?.code}</Text>
              </View>
              <PrimaryButton
                label={activePopup?.popupCtaText || 'Apply Offer & Shop'}
                onPress={() => {
                  if (activePopup) {
                    dismissPopup(activePopup._id);
                    applyCouponMut.mutate(activePopup.code);
                  }
                }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  greeting: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.text,
  },
  subGreeting: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  bellBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.error,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  bellBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    height: 46,
  },
  searchPillText: {
    fontSize: 14,
    color: colors.textMuted,
  },
  bannerSlide: {
    width: BANNER_WIDTH,
    height: 175,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: brandTheme.forest,
  },
  bannerImg: {
    width: '100%',
    height: '100%',
  },
  bannerOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 41, 26, 0.72)',
    padding: 12,
  },
  bannerTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  bannerSubtitle: {
    color: '#E5E7EB',
    fontSize: 12,
    marginTop: 2,
  },
  dotsRow: {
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
  fallbackHero: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  heroEyebrow: {
    color: colors.differenceBand,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  heroHeading: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
    marginTop: 4,
  },
  offerCard: {
    width: 210,
    backgroundColor: brandTheme.goldSoft,
    padding: 12,
  },
  offerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  offerCode: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.secondary,
  },
  offerTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  offerDesc: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 3,
    marginBottom: 10,
  },
  applyOfferBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingVertical: 6,
    alignItems: 'center',
  },
  applyOfferText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  catCard: {
    width: 96,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 8,
    alignItems: 'center',
    gap: 6,
  },
  catImg: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  catPlaceholder: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: brandTheme.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catInitial: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.primary,
  },
  catName: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'center',
  },
  productCard: {
    padding: 12,
  },
  productRow: {
    flexDirection: 'row',
    gap: 12,
  },
  productImg: {
    width: 86,
    height: 86,
    borderRadius: radius.sm,
    backgroundColor: brandTheme.goldSoft,
  },
  productImgPlaceholder: {
    width: 86,
    height: 86,
    borderRadius: radius.sm,
    backgroundColor: brandTheme.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  skuText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.secondary,
  },
  productName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginTop: 2,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
    flexWrap: 'wrap',
  },
  price: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primary,
  },
  mrp: {
    fontSize: 12,
    color: colors.textMuted,
    textDecorationLine: 'line-through',
  },
  productActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  cartMiniBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingVertical: 8,
    borderRadius: radius.sm,
  },
  cartMiniText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  detailMiniBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  detailMiniText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
  },
  recCard: {
    width: 156,
    padding: 10,
  },
  recImg: {
    width: '100%',
    height: 100,
    borderRadius: radius.sm,
    marginBottom: 8,
  },
  recImgPlaceholder: {
    width: '100%',
    height: 100,
    borderRadius: radius.sm,
    backgroundColor: brandTheme.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  recTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  recPack: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
    marginBottom: 4,
  },
  popupBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 41, 26, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  popupCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  popupClose: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  popupImg: {
    width: '100%',
    height: 180,
  },
  popupBody: {
    padding: 18,
  },
  popupTag: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.secondary,
    letterSpacing: 0.8,
  },
  popupTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.text,
    marginTop: 4,
  },
  popupSub: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
    marginTop: 4,
  },
  popupDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 8,
    lineHeight: 19,
  },
  couponBox: {
    backgroundColor: brandTheme.goldSoft,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: 10,
    alignItems: 'center',
    marginVertical: 14,
  },
  couponBoxLabel: {
    fontSize: 10,
    color: colors.textMuted,
    fontWeight: '700',
  },
  couponBoxCode: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.primary,
    marginTop: 2,
  },
});

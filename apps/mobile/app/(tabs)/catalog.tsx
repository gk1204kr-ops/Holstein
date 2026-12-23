import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Heart, PackageSearch, ShoppingCart } from 'lucide-react-native';
import { colors, radius } from '@holstein/design-tokens';
import { ANIMAL_CATEGORIES, ROLES } from '@holstein/constants';
import { formatCurrency } from '@holstein/shared-utils';
import type { ProductDTO } from '@holstein/shared-types';
import { mobileApiClient } from '../../src/lib/api';
import { toFriendlyError } from '../../src/lib/errors';
import { canAccessModule, MODULE_CODES, resolveMobilePersona } from '../../src/lib/rbac';
import { useMobileAuthStore } from '../../src/store/mobileAuthStore';
import {
  AccessDeniedCard,
  AppCard,
  brandTheme,
  EmptyState,
  ErrorBanner,
  FilterChips,
  LoadingState,
  OutlineButton,
  PaginationBar,
  ScreenContainer,
  SearchBar,
  StatusBadge,
} from '../../src/components/AppUI';

const PAGE_SIZE = 10;

export default function MobileCatalogScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{
    categoryId?: string;
    categoryName?: string;
    wishlistOnly?: string;
  }>();
  const user = useMobileAuthStore((s) => s.user);
  const persona = resolveMobilePersona(user?.roleCode);
  const isCustomer = persona === 'CUSTOMER';

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState<string>(params.categoryId || 'ALL');
  const [animalType, setAnimalType] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'FEATURED' | 'PRICE_ASC' | 'PRICE_DESC'>('FEATURED');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [wishlistOnly, setWishlistOnly] = useState(params.wishlistOnly === '1');
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (params.categoryId) {
      setCategoryId(params.categoryId);
      setPage(1);
    }
    if (params.wishlistOnly === '1') {
      setWishlistOnly(true);
      setPage(1);
    }
  }, [params.categoryId, params.wishlistOnly]);

  const canViewProducts =
    isCustomer ||
    canAccessModule(user, MODULE_CODES.PRODUCTS) ||
    canAccessModule(user, MODULE_CODES.INVENTORY);

  const productsQuery = useQuery({
    queryKey: ['mobile-catalog-products'],
    queryFn: () => mobileApiClient.catalog.getProducts({ limit: 100 }).then((r) => r.data),
    enabled: canViewProducts,
  });

  const categoriesQuery = useQuery({
    queryKey: ['mobile-catalog-categories'],
    queryFn: () => mobileApiClient.catalog.getCategories().then((r) => r.data),
    enabled: canViewProducts,
  });

  const wishlistQuery = useQuery({
    queryKey: ['mobile-wishlist', user?._id],
    queryFn: () => mobileApiClient.commerce.getWishlist().then((r) => r.data),
    enabled: Boolean(user && isCustomer),
  });

  const wishlistSet = useMemo(
    () => new Set((wishlistQuery.data || []).map((p) => p._id)),
    [wishlistQuery.data],
  );

  const addToCartMut = useMutation({
    mutationFn: (productId: string) =>
      mobileApiClient.commerce.upsertCartItem(productId, 1),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-cart'] });
      queryClient.invalidateQueries({ queryKey: ['mobile-cart-badge'] });
      Alert.alert('Added to Cart', 'Item added to your shopping cart.');
    },
    onError: (err) => Alert.alert('Cart Error', toFriendlyError(err)),
  });

  const toggleWishlistMut = useMutation({
    mutationFn: (productId: string) =>
      mobileApiClient.commerce.toggleWishlist(productId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['mobile-wishlist'] }),
    onError: (err) => Alert.alert('Wishlist', toFriendlyError(err)),
  });

  const getPrice = (p: ProductDTO) =>
    user?.roleCode === ROLES.DEALER && p.dealerPrice
      ? p.dealerPrice
      : p.sellingPrice;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = (productsQuery.data || []).filter((p) => p.isActive);

    if (categoryId !== 'ALL') {
      list = list.filter((p) => p.categoryId === categoryId);
    }
    if (animalType !== 'ALL') {
      list = list.filter((p) => p.animalTypes?.includes(animalType));
    }
    if (inStockOnly) {
      list = list.filter((p) => p.stockQuantity - (p.reservedQuantity || 0) > 0);
    }
    if (lowStockOnly) {
      list = list.filter(
        (p) => p.stockQuantity - (p.reservedQuantity || 0) <= p.reorderLevel,
      );
    }
    if (wishlistOnly) {
      list = list.filter((p) => wishlistSet.has(p._id));
    }
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.shortDescription && p.shortDescription.toLowerCase().includes(q)),
      );
    }

    if (sortBy === 'PRICE_ASC') {
      list = [...list].sort((a, b) => getPrice(a) - getPrice(b));
    } else if (sortBy === 'PRICE_DESC') {
      list = [...list].sort((a, b) => getPrice(b) - getPrice(a));
    } else {
      list = [...list].sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
    }
    return list;
  }, [
    productsQuery.data,
    categoryId,
    animalType,
    inStockOnly,
    lowStockOnly,
    wishlistOnly,
    wishlistSet,
    search,
    sortBy,
    user?.roleCode,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  if (!canViewProducts) {
    return (
      <ScreenContainer title="Catalog">
        <AccessDeniedCard />
      </ScreenContainer>
    );
  }

  const categoryOptions = [
    { label: 'All Categories', value: 'ALL' },
    ...(categoriesQuery.data || [])
      .filter((c) => c.isActive)
      .map((c) => ({ label: c.name, value: c._id })),
  ];

  const animalOptions = [
    { label: 'All Cattle', value: 'ALL' },
    ...ANIMAL_CATEGORIES.map((a) => ({ label: a.replace(/_/g, ' '), value: a })),
  ];

  return (
    <ScreenContainer
      title={isCustomer ? 'Nutrition Shop' : 'Products & Stock'}
      subtitle={
        isCustomer
          ? `${filtered.length} product(s) available`
          : 'Live catalog & inventory levels'
      }
      refreshing={productsQuery.isRefetching}
      onRefresh={() => {
        productsQuery.refetch();
        categoriesQuery.refetch();
      }}
      headerRight={
        !isCustomer && canAccessModule(user, MODULE_CODES.INVENTORY) ? (
          <OutlineButton
            label="Inventory"
            onPress={() => router.push('/ops/inventory')}
            style={{ paddingVertical: 7, paddingHorizontal: 10 }}
          />
        ) : undefined
      }
    >
      <SearchBar
        value={search}
        onChangeText={(v) => {
          setSearch(v);
          setPage(1);
        }}
        placeholder="Search by product name or SKU..."
      />

      <FilterChips
        options={categoryOptions}
        selected={categoryId}
        onSelect={(v) => {
          setCategoryId(v);
          setPage(1);
        }}
      />

      <FilterChips
        options={animalOptions}
        selected={animalType}
        onSelect={(v) => {
          setAnimalType(v);
          setPage(1);
        }}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterToolbar}
      >
        <Pressable
          onPress={() =>
            setSortBy((prev) =>
              prev === 'FEATURED'
                ? 'PRICE_ASC'
                : prev === 'PRICE_ASC'
                  ? 'PRICE_DESC'
                  : 'FEATURED',
            )
          }
          style={styles.toolChip}
        >
          <Text style={styles.toolChipText}>
            Sort:{' '}
            {sortBy === 'FEATURED'
              ? 'Featured'
              : sortBy === 'PRICE_ASC'
                ? 'Price Low → High'
                : 'Price High → Low'}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            setInStockOnly((v) => !v);
            setPage(1);
          }}
          style={[styles.toolChip, inStockOnly && styles.toolChipActive]}
        >
          <Text style={[styles.toolChipText, inStockOnly && { color: '#FFFFFF' }]}>
            In Stock Only
          </Text>
        </Pressable>

        {isCustomer ? (
          <Pressable
            onPress={() => {
              setWishlistOnly((v) => !v);
              setPage(1);
            }}
            style={[styles.toolChip, wishlistOnly && styles.toolChipActive]}
          >
            <Text style={[styles.toolChipText, wishlistOnly && { color: '#FFFFFF' }]}>
              Wishlist ({wishlistSet.size})
            </Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => {
              setLowStockOnly((v) => !v);
              setPage(1);
            }}
            style={[styles.toolChip, lowStockOnly && styles.toolChipActive]}
          >
            <Text style={[styles.toolChipText, lowStockOnly && { color: '#FFFFFF' }]}>
              Low Stock Alerts
            </Text>
          </Pressable>
        )}
      </ScrollView>

      {productsQuery.isError ? (
        <ErrorBanner
          message={toFriendlyError(productsQuery.error)}
          onRetry={() => productsQuery.refetch()}
        />
      ) : null}

      {productsQuery.isLoading ? (
        <LoadingState message="Loading products..." />
      ) : paged.length === 0 ? (
        <EmptyState
          title="No products match your filters"
          message="Try clearing your search or category filter."
          icon={<PackageSearch size={34} color={colors.primary} />}
          actionLabel="Reset Filters"
          onAction={() => {
            setSearch('');
            setCategoryId('ALL');
            setAnimalType('ALL');
            setInStockOnly(false);
            setLowStockOnly(false);
            setWishlistOnly(false);
            setPage(1);
          }}
        />
      ) : (
        <>
          {paged.map((product) => {
            const available = Math.max(
              0,
              product.stockQuantity - (product.reservedQuantity || 0),
            );
            const price = getPrice(product);
            const inWish = wishlistSet.has(product._id);
            const isLow = available <= product.reorderLevel;

            return (
              <AppCard
                key={product._id}
                onPress={() => router.push(`/product/${product._id}`)}
                style={styles.card}
              >
                <View style={styles.row}>
                  {product.images?.[0] ? (
                    <Image source={{ uri: product.images[0] }} style={styles.img} />
                  ) : (
                    <View style={styles.placeholder}>
                      <Text style={styles.initial}>H</Text>
                    </View>
                  )}

                  <View style={{ flex: 1 }}>
                    <View style={styles.topRow}>
                      <Text style={styles.sku}>
                        {product.sku} • {product.packSize} {product.unit}
                      </Text>
                      {isCustomer ? (
                        <Pressable
                          onPress={() => toggleWishlistMut.mutate(product._id)}
                          hitSlop={10}
                        >
                          <Heart
                            size={18}
                            color={inWish ? colors.error : colors.textMuted}
                            fill={inWish ? colors.error : 'none'}
                          />
                        </Pressable>
                      ) : (
                        <StatusBadge
                          label={isLow ? `LOW (${available})` : `STOCK: ${available}`}
                          tone={available <= 0 ? 'danger' : isLow ? 'warning' : 'success'}
                        />
                      )}
                    </View>

                    <Text style={styles.title}>{product.name}</Text>
                    {product.shortDescription ? (
                      <Text style={styles.desc} numberOfLines={2}>
                        {product.shortDescription}
                      </Text>
                    ) : null}

                    <View style={styles.priceRow}>
                      <Text style={styles.price}>{formatCurrency(price)}</Text>
                      {product.mrp > price ? (
                        <Text style={styles.mrp}>{formatCurrency(product.mrp)}</Text>
                      ) : null}
                      {isCustomer ? (
                        <StatusBadge
                          label={available > 0 ? 'IN_STOCK' : 'OUT_OF_STOCK'}
                          tone={available > 0 ? 'success' : 'danger'}
                        />
                      ) : null}
                    </View>

                    {isCustomer ? (
                      <View style={styles.btnRow}>
                        <Pressable
                          disabled={available <= 0 || addToCartMut.isPending}
                          onPress={() => addToCartMut.mutate(product._id)}
                          style={[styles.addBtn, available <= 0 && { opacity: 0.45 }]}
                        >
                          <ShoppingCart size={14} color="#FFFFFF" />
                          <Text style={styles.addBtnText}>Add to Cart</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => router.push(`/product/${product._id}`)}
                          style={styles.viewBtn}
                        >
                          <Text style={styles.viewBtnText}>View Details</Text>
                        </Pressable>
                      </View>
                    ) : (
                      <Text style={styles.staffStockMeta}>
                        Total: {product.stockQuantity} • Reserved: {product.reservedQuantity || 0} • Reorder Level: {product.reorderLevel}
                      </Text>
                    )}
                  </View>
                </View>
              </AppCard>
            );
          })}

          <PaginationBar
            page={page}
            totalPages={totalPages}
            totalItems={filtered.length}
            onPageChange={setPage}
          />
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  filterToolbar: {
    gap: 8,
    paddingVertical: 2,
  },
  toolChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  toolChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  toolChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
  },
  card: {
    padding: 12,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  img: {
    width: 82,
    height: 82,
    borderRadius: radius.sm,
    backgroundColor: brandTheme.goldSoft,
  },
  placeholder: {
    width: 82,
    height: 82,
    borderRadius: radius.sm,
    backgroundColor: brandTheme.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.primary,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  sku: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.secondary,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginTop: 2,
  },
  desc: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 3,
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
  btnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  addBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingVertical: 8,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  viewBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  viewBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
  },
  staffStockMeta: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 6,
  },
});

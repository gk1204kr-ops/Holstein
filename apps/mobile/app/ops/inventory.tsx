import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Boxes } from 'lucide-react-native';
import { colors } from '@holstein/design-tokens';
import { formatCurrency, formatDate } from '@holstein/shared-utils';
import { mobileApiClient } from '../../src/lib/api';
import { toFriendlyError } from '../../src/lib/errors';
import { canAccessAnyModule, canAccessModule, MODULE_CODES } from '../../src/lib/rbac';
import { useMobileAuthStore } from '../../src/store/mobileAuthStore';
import {
  AccessDeniedCard,
  AppCard,
  EmptyState,
  ErrorBanner,
  FilterChips,
  KpiCard,
  LoadingState,
  PaginationBar,
  ScreenContainer,
  SearchBar,
  StatusBadge,
} from '../../src/components/AppUI';

const PAGE_SIZE = 12;

export default function InventoryScreen() {
  const router = useRouter();
  const user = useMobileAuthStore((s) => s.user);

  const canView = canAccessAnyModule(user, [
    MODULE_CODES.INVENTORY,
    MODULE_CODES.STOCK_MOVEMENTS,
    MODULE_CODES.PRODUCTS,
  ]);
  const canViewMovements = canAccessModule(user, MODULE_CODES.STOCK_MOVEMENTS);

  const [tab, setTab] = useState<'STOCK' | 'MOVEMENTS'>('STOCK');
  const [search, setSearch] = useState('');
  const [lowOnly, setLowOnly] = useState('ALL');
  const [page, setPage] = useState(1);

  const productsQuery = useQuery({
    queryKey: ['mobile-inventory-products'],
    queryFn: () => mobileApiClient.catalog.getProducts({ limit: 150 }).then((r) => r.data),
    enabled: canView,
  });

  const movementsQuery = useQuery({
    queryKey: ['mobile-stock-movements'],
    queryFn: () =>
      mobileApiClient.erp.getInventoryMovements({ limit: 150 }).then((r) => r.data),
    enabled: canView && canViewMovements,
  });

  const summary = useMemo(() => {
    const prods = productsQuery.data || [];
    const totalUnits = prods.reduce((acc, p) => acc + (p.stockQuantity || 0), 0);
    const lowStock = prods.filter(
      (p) => p.stockQuantity - (p.reservedQuantity || 0) <= p.reorderLevel,
    ).length;
    return {
      totalSkus: prods.length,
      totalUnits,
      lowStock,
      movementsCount: movementsQuery.data?.length || 0,
    };
  }, [productsQuery.data, movementsQuery.data]);

  const filteredStock = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (productsQuery.data || []).filter((p) => {
      const avail = p.stockQuantity - (p.reservedQuantity || 0);
      if (lowOnly === 'LOW' && avail > p.reorderLevel) return false;
      if (lowOnly === 'OUT' && avail > 0) return false;
      if (q) {
        if (!`${p.name} ${p.sku}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [productsQuery.data, lowOnly, search]);

  const filteredMovements = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (movementsQuery.data || []).filter((m) => {
      if (!q) return true;
      return `${m.productName || ''} ${m.sku || ''} ${m.movementType} ${m.note || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [movementsQuery.data, search]);

  if (!canView) {
    return (
      <ScreenContainer title="Inventory & Stock" onBack={() => router.back()}>
        <AccessDeniedCard onBack={() => router.back()} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      title="Inventory & Stock"
      subtitle="Live stock availability & movement ledger"
      onBack={() => router.back()}
      refreshing={productsQuery.isRefetching || movementsQuery.isRefetching}
      onRefresh={() => {
        productsQuery.refetch();
        if (canViewMovements) movementsQuery.refetch();
      }}
    >
      <View style={styles.kpiGrid}>
        <KpiCard label="Total SKUs" value={summary.totalSkus} tone="green" style={{ flex: 1 }} />
        <KpiCard label="Total Units" value={summary.totalUnits} tone="blue" style={{ flex: 1 }} />
      </View>
      <View style={styles.kpiGrid}>
        <KpiCard label="Low Stock" value={summary.lowStock} tone="red" style={{ flex: 1 }} />
        <KpiCard label="Movements" value={summary.movementsCount} tone="gold" style={{ flex: 1 }} />
      </View>

      <FilterChips
        selected={tab}
        onSelect={(v) => {
          setTab(v as 'STOCK' | 'MOVEMENTS');
          setPage(1);
        }}
        options={[
          { label: 'Stock Levels', value: 'STOCK' },
          { label: 'Stock Movements', value: 'MOVEMENTS' },
        ]}
      />

      <SearchBar
        value={search}
        onChangeText={(v) => {
          setSearch(v);
          setPage(1);
        }}
        placeholder={
          tab === 'STOCK' ? 'Search product or SKU...' : 'Search movement note or SKU...'
        }
      />

      {tab === 'STOCK' ? (
        <>
          <FilterChips
            selected={lowOnly}
            onSelect={(v) => {
              setLowOnly(v);
              setPage(1);
            }}
            options={[
              { label: 'All Stock', value: 'ALL' },
              { label: 'Low Stock', value: 'LOW' },
              { label: 'Out of Stock', value: 'OUT' },
            ]}
          />

          {productsQuery.isError ? (
            <ErrorBanner
              message={toFriendlyError(productsQuery.error)}
              onRetry={productsQuery.refetch}
            />
          ) : null}

          {productsQuery.isLoading ? (
            <LoadingState message="Loading stock levels..." />
          ) : filteredStock.length === 0 ? (
            <EmptyState
              title="No matching stock items"
              message="Try resetting your stock filter."
              icon={<Boxes size={32} color={colors.primary} />}
            />
          ) : (
            <>
              {filteredStock
                .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
                .map((p) => {
                  const available = Math.max(
                    0,
                    p.stockQuantity - (p.reservedQuantity || 0),
                  );
                  const isLow = available <= p.reorderLevel;
                  return (
                    <AppCard
                      key={p._id}
                      onPress={() => router.push(`/product/${p._id}`)}
                    >
                      <View style={styles.topRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.code}>
                            {p.sku} • {p.packSize} {p.unit}
                          </Text>
                          <Text style={styles.title}>{p.name}</Text>
                        </View>
                        <StatusBadge
                          label={
                            available <= 0
                              ? 'OUT_OF_STOCK'
                              : isLow
                                ? `LOW (${available})`
                                : `${available} AVAIL`
                          }
                          tone={available <= 0 ? 'danger' : isLow ? 'warning' : 'success'}
                        />
                      </View>
                      <Text style={styles.meta}>
                        Price: {formatCurrency(p.sellingPrice)} • On Hand: {p.stockQuantity} • Reserved: {p.reservedQuantity || 0} • Reorder: {p.reorderLevel}
                      </Text>
                    </AppCard>
                  );
                })}
              <PaginationBar
                page={page}
                totalPages={Math.max(1, Math.ceil(filteredStock.length / PAGE_SIZE))}
                totalItems={filteredStock.length}
                onPageChange={setPage}
              />
            </>
          )}
        </>
      ) : !canViewMovements ? (
        <AccessDeniedCard
          title="Stock Movements Restricted"
          message="You do not have permission to view stock movement audit logs."
        />
      ) : movementsQuery.isLoading ? (
        <LoadingState message="Loading stock movements..." />
      ) : filteredMovements.length === 0 ? (
        <EmptyState
          title="No stock movements"
          message="Stock movement logs appear as orders and adjustments occur."
        />
      ) : (
        <>
          {filteredMovements
            .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
            .map((m) => (
              <AppCard key={m._id}>
                <View style={styles.topRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.code}>{m.movementType}</Text>
                    <Text style={styles.title}>{m.productName || m.sku || 'Product'}</Text>
                  </View>
                  <Text
                    style={[
                      styles.delta,
                      { color: m.quantityDelta >= 0 ? colors.success : colors.error },
                    ]}
                  >
                    {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                  </Text>
                </View>
                <Text style={styles.meta}>
                  {m.previousStock} → {m.newStock} • {formatDate(m.createdAt, true)}
                </Text>
                {m.note ? <Text style={styles.note}>{m.note}</Text> : null}
              </AppCard>
            ))}
          <PaginationBar
            page={page}
            totalPages={Math.max(1, Math.ceil(filteredMovements.length / PAGE_SIZE))}
            totalItems={filteredMovements.length}
            onPageChange={setPage}
          />
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  kpiGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  code: {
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
  delta: {
    fontSize: 17,
    fontWeight: '800',
  },
  meta: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 6,
  },
  note: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 3,
  },
});

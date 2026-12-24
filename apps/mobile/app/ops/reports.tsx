import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { colors } from '@holstein/design-tokens';
import { formatCurrency, formatDate } from '@holstein/shared-utils';
import { mobileApiClient } from '../../src/lib/api';
import { toFriendlyError } from '../../src/lib/errors';
import {
  canAccessAnyModule,
  canAccessModule,
  MODULE_CODES,
  resolveMobilePersona,
} from '../../src/lib/rbac';
import { useMobileAuthStore } from '../../src/store/mobileAuthStore';
import {
  AccessDeniedCard,
  AppCard,
  EmptyState,
  ErrorBanner,
  FilterChips,
  KpiCard,
  LoadingState,
  OutlineButton,
  ScreenContainer,
} from '../../src/components/AppUI';
import { shareCsvExport } from '../../src/components/CsvToolsModal';

type ReportTab =
  | 'FARMERS'
  | 'FARMS_ANIMALS'
  | 'MILK'
  | 'SALES'
  | 'ORDERS'
  | 'INVENTORY'
  | 'TARGETS'
  | 'ANIMAL'
  | 'LIFECYCLE'
  | 'VETERINARY';

export default function ReportsScreen({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const user = useMobileAuthStore((s) => s.user);
  const persona = resolveMobilePersona(user?.roleCode);

  const isFarm = persona === 'FARM_MANAGER';
  const isVet = persona === 'VETERINARY_OFFICER';
  const isSales = persona === 'SALES_OFFICER' || persona === 'SALES_MANAGER';

  const canReports = canAccessAnyModule(user, [
    MODULE_CODES.REPORTS,
    MODULE_CODES.FARMS,
    MODULE_CODES.VETERINARY,
    MODULE_CODES.SALES_TARGETS,
  ]);

  const tabOptions: { label: string; value: ReportTab }[] = isVet
    ? [
        { label: 'Animal Report', value: 'ANIMAL' },
        { label: 'Lifecycle Report', value: 'LIFECYCLE' },
        { label: 'Veterinary Report', value: 'VETERINARY' },
      ]
    : isFarm
      ? [
          { label: 'Farmers Report', value: 'FARMERS' },
          { label: 'Farms & Animals', value: 'FARMS_ANIMALS' },
          { label: 'Milk Report', value: 'MILK' },
        ]
      : [
          { label: 'Sales Report', value: 'SALES' },
          { label: 'Orders Report', value: 'ORDERS' },
          { label: 'Inventory Report', value: 'INVENTORY' },
          { label: 'Target Report', value: 'TARGETS' },
          ...(canAccessModule(user, MODULE_CODES.REPORTS)
            ? [{ label: 'Farmers Report', value: 'FARMERS' as ReportTab }]
            : []),
        ];

  const [activeTab, setActiveTab] = useState<ReportTab>(tabOptions[0].value);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [range, setRange] = useState('30d');

  const dairyQuery = useQuery({
    queryKey: ['mobile-dairy-reports', statusFilter],
    queryFn: () =>
      mobileApiClient.erp
        .getDairyReports(statusFilter !== 'ALL' ? { status: statusFilter } : {})
        .then((r) => r.data),
    enabled:
      canReports &&
      canAccessModule(user, MODULE_CODES.REPORTS) &&
      (isFarm || isVet || activeTab === 'FARMERS'),
  });

  const crmQuery = useQuery({
    queryKey: ['mobile-crm-reports', range],
    queryFn: () => mobileApiClient.crm.getDashboard({ range }).then((r) => r.data),
    enabled: canReports && isSales && canAccessModule(user, MODULE_CODES.SALES_CRM),
  });

  const ordersQuery = useQuery({
    queryKey: ['mobile-orders-reports'],
    queryFn: () => mobileApiClient.commerce.getOrders({ limit: 150 }).then((r) => r.data),
    enabled: canReports && isSales && canAccessModule(user, MODULE_CODES.ORDERS),
  });

  const productsQuery = useQuery({
    queryKey: ['mobile-inventory-reports'],
    queryFn: () => mobileApiClient.catalog.getProducts({ limit: 150 }).then((r) => r.data),
    enabled: canReports && isSales && canAccessModule(user, MODULE_CODES.PRODUCTS),
  });

  const targetsQuery = useQuery({
    queryKey: ['mobile-target-reports'],
    queryFn: () => mobileApiClient.crm.getTargets().then((r) => r.data),
    enabled: canReports && isSales && canAccessModule(user, MODULE_CODES.SALES_TARGETS),
  });

  const filteredOrders = useMemo(() => {
    return (ordersQuery.data || []).filter((o) =>
      statusFilter === 'ALL' ? true : o.orderStatus === statusFilter,
    );
  }, [ordersQuery.data, statusFilter]);

  if (!canReports) {
    return (
      <ScreenContainer title="Reports" onBack={embedded ? undefined : () => router.back()}>
        <AccessDeniedCard />
      </ScreenContainer>
    );
  }

  const exportCurrentReport = () => {
    if (activeTab === 'FARMERS') {
      shareCsvExport(
        'Farmers Report',
        [
          { key: 'farmerCode', label: 'Code' },
          { key: 'name', label: 'Farmer Name' },
          { key: 'phone', label: 'Phone' },
          { key: 'city', label: 'City' },
          { key: 'district', label: 'District' },
          { key: 'status', label: 'Status' },
        ],
        (dairyQuery.data?.farmers || []).map((f) => ({ ...f })),
      );
    } else if (activeTab === 'MILK') {
      shareCsvExport(
        'Milk Collection Report',
        [
          { key: 'farmName', label: 'Farm' },
          { key: 'shift', label: 'Shift' },
          { key: 'quantityLitres', label: 'Litres' },
          { key: 'collectionDate', label: 'Date' },
        ],
        (dairyQuery.data?.milkCollections || []).map((m) => ({
          farmName: m.farmName || m.collectionCenterName || '',
          shift: m.shift,
          quantityLitres: m.quantityLitres,
          collectionDate: m.collectionDate,
        })),
      );
    } else if (activeTab === 'ORDERS') {
      shareCsvExport(
        'Orders Report',
        [
          { key: 'orderNumber', label: 'Order No' },
          { key: 'customerName', label: 'Customer' },
          { key: 'orderStatus', label: 'Status' },
          { key: 'grandTotal', label: 'Total' },
        ],
        filteredOrders.map((o) => ({
          orderNumber: o.orderNumber,
          customerName: o.customerName || '',
          orderStatus: o.orderStatus,
          grandTotal: o.grandTotal,
        })),
      );
    } else if (activeTab === 'INVENTORY') {
      shareCsvExport(
        'Inventory Report',
        [
          { key: 'sku', label: 'SKU' },
          { key: 'name', label: 'Product' },
          { key: 'stockQuantity', label: 'On Hand' },
          { key: 'reservedQuantity', label: 'Reserved' },
        ],
        (productsQuery.data || []).map((p) => ({
          sku: p.sku,
          name: p.name,
          stockQuantity: p.stockQuantity,
          reservedQuantity: p.reservedQuantity || 0,
        })),
      );
    } else if (activeTab === 'VETERINARY') {
      shareCsvExport(
        'Veterinary Report',
        [
          { key: 'animalName', label: 'Animal' },
          { key: 'caseType', label: 'Case Type' },
          { key: 'issue', label: 'Issue' },
          { key: 'status', label: 'Status' },
          { key: 'visitDate', label: 'Visit Date' },
        ],
        (dairyQuery.data?.vetRecords || []).map((v) => ({
          animalName: v.animalName || '',
          caseType: v.caseType,
          issue: v.issue,
          status: v.status,
          visitDate: v.visitDate,
        })),
      );
    } else {
      shareCsvExport(
        'Animals Report',
        [
          { key: 'animalCode', label: 'Code' },
          { key: 'name', label: 'Name' },
          { key: 'breed', label: 'Breed' },
          { key: 'category', label: 'Category' },
          { key: 'healthStatus', label: 'Health' },
        ],
        (dairyQuery.data?.animals || []).map((a) => ({ ...a })),
      );
    }
  };

  return (
    <ScreenContainer
      title="Analytics & Reports"
      subtitle="Role-scoped live data summaries"
      onBack={embedded ? undefined : () => router.back()}
      headerRight={
        <OutlineButton
          label="Export CSV"
          onPress={exportCurrentReport}
          style={{ paddingVertical: 7, paddingHorizontal: 10 }}
        />
      }
    >
      <FilterChips
        selected={activeTab}
        onSelect={(v) => {
          setActiveTab(v as ReportTab);
          setStatusFilter('ALL');
        }}
        options={tabOptions}
      />

      {activeTab === 'ORDERS' || activeTab === 'FARMERS' ? (
        <FilterChips
          selected={statusFilter}
          onSelect={setStatusFilter}
          options={
            activeTab === 'ORDERS'
              ? [
                  { label: 'All Statuses', value: 'ALL' },
                  { label: 'Pending Review', value: 'PENDING_REVIEW' },
                  { label: 'Confirmed', value: 'CONFIRMED' },
                  { label: 'Delivered', value: 'DELIVERED' },
                ]
              : [
                  { label: 'All', value: 'ALL' },
                  { label: 'Active', value: 'ACTIVE' },
                  { label: 'Inactive', value: 'INACTIVE' },
                ]
          }
        />
      ) : null}

      {isSales ? (
        <FilterChips
          selected={range}
          onSelect={setRange}
          options={[
            { label: '7 Days', value: '7d' },
            { label: '30 Days', value: '30d' },
            { label: '90 Days', value: '90d' },
          ]}
        />
      ) : null}

      {dairyQuery.isError ? (
        <ErrorBanner
          message={toFriendlyError(dairyQuery.error)}
          onRetry={dairyQuery.refetch}
        />
      ) : null}

      {/* FARMERS REPORT */}
      {activeTab === 'FARMERS' ? (
        dairyQuery.isLoading ? (
          <LoadingState />
        ) : (
          <>
            <View style={styles.kpiRow}>
              <KpiCard
                label="Total Farmers"
                value={dairyQuery.data?.summary.totalFarmers ?? 0}
                tone="green"
                style={{ flex: 1 }}
              />
              <KpiCard
                label="Active Farmers"
                value={dairyQuery.data?.summary.activeFarmers ?? 0}
                tone="blue"
                style={{ flex: 1 }}
              />
            </View>
            {(dairyQuery.data?.farmers || []).slice(0, 20).map((f) => (
              <AppCard key={f._id}>
                <Text style={styles.title}>{f.name} ({f.farmerCode})</Text>
                <Text style={styles.meta}>
                  {f.phone} • {f.city}, {f.district} • {f.status}
                </Text>
              </AppCard>
            ))}
          </>
        )
      ) : null}

      {/* FARMS & ANIMALS SUMMARY */}
      {activeTab === 'FARMS_ANIMALS' ? (
        dairyQuery.isLoading ? (
          <LoadingState />
        ) : (
          <>
            <View style={styles.kpiRow}>
              <KpiCard
                label="Total Farms"
                value={dairyQuery.data?.summary.totalFarms ?? 0}
                tone="green"
                style={{ flex: 1 }}
              />
              <KpiCard
                label="Total Animals"
                value={dairyQuery.data?.summary.totalAnimals ?? 0}
                tone="gold"
                style={{ flex: 1 }}
              />
            </View>
            {(dairyQuery.data?.farms || []).map((f) => (
              <AppCard key={f._id}>
                <Text style={styles.title}>{f.name} ({f.code})</Text>
                <Text style={styles.meta}>
                  Owner: {f.ownerName} • {f.village}, {f.district} • Cap: {f.capacity}
                </Text>
              </AppCard>
            ))}
          </>
        )
      ) : null}

      {/* MILK REPORT */}
      {activeTab === 'MILK' ? (
        dairyQuery.isLoading ? (
          <LoadingState />
        ) : (
          <>
            <KpiCard
              label="Total Collected Volume"
              value={`${(dairyQuery.data?.summary.totalMilkLitres ?? 0).toFixed(1)} Litres`}
              tone="blue"
            />
            {(dairyQuery.data?.milkCollections || []).slice(0, 25).map((m) => (
              <AppCard key={m._id}>
                <Text style={styles.title}>
                  {m.farmName || m.collectionCenterName || 'Dairy Intake'} — {m.quantityLitres} L
                </Text>
                <Text style={styles.meta}>
                  {m.shift} Shift • {formatDate(m.collectionDate)}
                </Text>
              </AppCard>
            ))}
          </>
        )
      ) : null}

      {/* SALES REPORT */}
      {activeTab === 'SALES' ? (
        crmQuery.isLoading ? (
          <LoadingState />
        ) : crmQuery.data ? (
          <>
            <View style={styles.kpiRow}>
              <KpiCard
                label="Sales Achievement"
                value={formatCurrency(crmQuery.data.summary.salesAchievement)}
                tone="green"
                style={{ flex: 1 }}
              />
              <KpiCard
                label="Converted Leads"
                value={crmQuery.data.summary.convertedLeads}
                tone="blue"
                style={{ flex: 1 }}
              />
            </View>
            {(crmQuery.data.salesmanPerformance || []).map((s) => (
              <AppCard key={s.userId}>
                <Text style={styles.title}>{s.name}</Text>
                <Text style={styles.meta}>
                  Leads: {s.totalLeads} • Converted: {s.convertedLeads} ({s.conversionRate}%)
                </Text>
                <Text style={styles.meta}>
                  Revenue: {formatCurrency(s.achievedRevenue)} / {formatCurrency(s.targetRevenue)}
                </Text>
              </AppCard>
            ))}
          </>
        ) : (
          <EmptyState title="No sales data" message="Sales analytics unavailable." />
        )
      ) : null}

      {/* ORDERS REPORT */}
      {activeTab === 'ORDERS' ? (
        ordersQuery.isLoading ? (
          <LoadingState />
        ) : (
          <>
            <KpiCard
              label="Total Order Value"
              value={formatCurrency(
                filteredOrders.reduce((acc, o) => acc + o.grandTotal, 0),
              )}
              hint={`${filteredOrders.length} orders`}
              tone="green"
            />
            {filteredOrders.slice(0, 20).map((o) => (
              <AppCard key={o._id} onPress={() => router.push(`/order/${o._id}`)}>
                <Text style={styles.title}>
                  {o.orderNumber} — {formatCurrency(o.grandTotal)}
                </Text>
                <Text style={styles.meta}>
                  {o.customerName || 'Customer'} • {o.orderStatus} • {formatDate(o.createdAt)}
                </Text>
              </AppCard>
            ))}
          </>
        )
      ) : null}

      {/* INVENTORY REPORT */}
      {activeTab === 'INVENTORY' ? (
        productsQuery.isLoading ? (
          <LoadingState />
        ) : (
          <>
            <View style={styles.kpiRow}>
              <KpiCard
                label="Total SKUs"
                value={productsQuery.data?.length ?? 0}
                tone="green"
                style={{ flex: 1 }}
              />
              <KpiCard
                label="Low Stock SKUs"
                value={
                  (productsQuery.data || []).filter(
                    (p) => p.stockQuantity - (p.reservedQuantity || 0) <= p.reorderLevel,
                  ).length
                }
                tone="red"
                style={{ flex: 1 }}
              />
            </View>
            {(productsQuery.data || []).slice(0, 25).map((p) => (
              <AppCard key={p._id}>
                <Text style={styles.title}>{p.name} ({p.sku})</Text>
                <Text style={styles.meta}>
                  Stock: {p.stockQuantity - (p.reservedQuantity || 0)} • Reorder: {p.reorderLevel}
                </Text>
              </AppCard>
            ))}
          </>
        )
      ) : null}

      {/* TARGET REPORT */}
      {activeTab === 'TARGETS' ? (
        targetsQuery.isLoading ? (
          <LoadingState />
        ) : (
          (targetsQuery.data || []).map((t) => (
            <AppCard key={t._id}>
              <Text style={styles.title}>
                {t.salesOfficerName || 'Target'} — {t.periodLabel}
              </Text>
              <Text style={styles.meta}>
                Target: {formatCurrency(t.targetRevenue)} • Achieved:{' '}
                {formatCurrency(t.achievedRevenue)}
              </Text>
            </AppCard>
          ))
        )
      ) : null}

      {/* ANIMAL & LIFECYCLE & VETERINARY REPORTS */}
      {activeTab === 'ANIMAL' ? (
        dairyQuery.isLoading ? (
          <LoadingState />
        ) : (
          <>
            <View style={styles.kpiRow}>
              <KpiCard
                label="Total Animals"
                value={dairyQuery.data?.summary.totalAnimals ?? 0}
                tone="green"
                style={{ flex: 1 }}
              />
              <KpiCard
                label="Healthy"
                value={dairyQuery.data?.summary.healthyAnimals ?? 0}
                tone="blue"
                style={{ flex: 1 }}
              />
            </View>
            {(dairyQuery.data?.animals || []).slice(0, 25).map((a) => (
              <AppCard key={a._id} onPress={() => router.push(`/ops/animal/${a._id}`)}>
                <Text style={styles.title}>{a.name} ({a.animalCode})</Text>
                <Text style={styles.meta}>
                  {a.breed} • {a.category.replace(/_/g, ' ')} • {a.healthStatus}
                </Text>
              </AppCard>
            ))}
          </>
        )
      ) : null}

      {activeTab === 'LIFECYCLE' ? (
        dairyQuery.isLoading ? (
          <LoadingState />
        ) : (
          <>
            <KpiCard
              label="Breeding & Pedigree Events"
              value={
                (dairyQuery.data?.breedingRecords?.length ?? 0) +
                (dairyQuery.data?.pedigreeRecords?.length ?? 0)
              }
              tone="gold"
            />
            {(dairyQuery.data?.breedingRecords || []).slice(0, 25).map((b, idx) => (
              <AppCard key={idx}>
                <Text style={styles.title}>
                  {String(b.eventType || 'Breeding')} — {String(b.status || 'Active')}
                </Text>
                <Text style={styles.meta}>
                  {b.eventDate ? formatDate(String(b.eventDate)) : 'Recorded'}
                </Text>
              </AppCard>
            ))}
          </>
        )
      ) : null}

      {activeTab === 'VETERINARY' ? (
        dairyQuery.isLoading ? (
          <LoadingState />
        ) : (
          <>
            <View style={styles.kpiRow}>
              <KpiCard
                label="Total Visits"
                value={dairyQuery.data?.summary.totalVetVisits ?? 0}
                tone="green"
                style={{ flex: 1 }}
              />
              <KpiCard
                label="Active Cases"
                value={dairyQuery.data?.summary.pendingVetVisits ?? 0}
                tone="amber"
                style={{ flex: 1 }}
              />
            </View>
            {(dairyQuery.data?.vetRecords || []).slice(0, 25).map((v) => (
              <AppCard key={v._id}>
                <Text style={styles.title}>{v.caseType}: {v.issue}</Text>
                <Text style={styles.meta}>
                  {v.animalName || 'Animal'} • {v.status} • {formatDate(v.visitDate)}
                </Text>
              </AppCard>
            ))}
          </>
        )
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  meta: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
  },
});

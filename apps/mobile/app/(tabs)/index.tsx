import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, Chip } from 'react-native-paper';
import { MODULES, ROLES } from '@holstein/constants';
import { colors } from '@holstein/design-tokens';
import { formatCurrency, hasPermission } from '@holstein/shared-utils';
import { mobileApiClient } from '../../src/lib/api';
import { useMobileAuthStore } from '../../src/store/mobileAuthStore';

export default function RoleDashboardScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useMobileAuthStore((s) => s.user);
  const role = user?.roleCode;

  const isCommerce = role === ROLES.CUSTOMER || role === ROLES.DEALER;
  const canUseHrm = !isCommerce && (user ? hasPermission(user, MODULES.ATTENDANCE, 'VIEW') : false);
  const canUseCrm = !isCommerce && (user ? hasPermission(user, MODULES.LEADS, 'VIEW') : false);

  const { data: cmsData, refetch: refetchCms, isFetching } = useQuery({
    queryKey: ['mobile-cms-public'],
    queryFn: async () => (await mobileApiClient.cms.getPublicSiteData()).data,
    enabled: Boolean(user),
  });

  const { data: metrics, refetch: refetchMetrics } = useQuery({
    queryKey: ['mobile-erp-metrics', role],
    queryFn: async () => (await mobileApiClient.erp.getDashboardMetrics()).data,
    enabled: Boolean(user && !isCommerce),
  });

  const { data: hrmDash, refetch: refetchHrm } = useQuery({
    queryKey: ['mobile-hrm-dash', user?._id],
    queryFn: async () => (await mobileApiClient.hrm.getDashboard()).data,
    enabled: Boolean(user && canUseHrm),
  });

  const { data: crmDash, refetch: refetchCrm } = useQuery({
    queryKey: ['mobile-crm-dash', user?._id],
    queryFn: async () => (await mobileApiClient.crm.getDashboard({ range: 'MONTH' })).data,
    enabled: Boolean(user && canUseCrm),
  });

  const { data: myOrders } = useQuery({
    queryKey: ['mobile-my-orders', user?._id],
    queryFn: async () => (await mobileApiClient.commerce.getMyOrders({ limit: 5 })).data,
    enabled: Boolean(user && isCommerce),
  });

  const punchMutation = useMutation({
    mutationFn: (isPunchedIn: boolean) =>
      isPunchedIn
        ? mobileApiClient.hrm.checkOut({ source: 'Mobile App' })
        : mobileApiClient.hrm.checkIn({ source: 'Mobile App' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-hrm-dash'] });
      queryClient.invalidateQueries({ queryKey: ['mobile-hrm-att'] });
    },
  });

  const onRefresh = () => {
    refetchCms();
    if (!isCommerce) refetchMetrics();
    if (canUseHrm) refetchHrm();
    if (canUseCrm) refetchCrm();
  };

  const myAtt = hrmDash?.myTodayAttendance;
  const isPunchedIn = Boolean(myAtt?.checkInTime && !myAtt?.checkOutTime);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={isFetching} onRefresh={onRefresh} />}
    >
      <View style={styles.heroCard}>
        <Chip style={styles.roleChip} textStyle={styles.roleChipText}>
          {role?.replace(/_/g, ' ') || 'USER'}
        </Chip>
        <Text style={styles.welcome}>Welcome, {user?.name}</Text>
        <Text style={styles.subtitle}>
          Connected directly to Holstein Centralized Backend API
        </Text>
      </View>

      {isCommerce ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            {role === ROLES.DEALER ? 'Dealer Quick Actions' : 'Holstein Nutrition Store'}
          </Text>
          <View style={styles.row}>
            <Button
              mode="contained"
              buttonColor={colors.primary}
              style={styles.flexBtn}
              onPress={() => router.push('/(tabs)/catalog')}
            >
              Browse Feeds
            </Button>
            <Button
              mode="outlined"
              textColor={colors.primary}
              style={styles.flexBtn}
              onPress={() => router.push('/(tabs)/orders')}
            >
              Track Orders ({myOrders?.length || 0})
            </Button>
          </View>

          <Text style={[styles.sectionTitle, { marginTop: 18 }]}>Featured Products</Text>
          {(cmsData?.featuredProducts || []).slice(0, 4).map((p) => (
            <Card
              key={p._id}
              style={styles.card}
              onPress={() => router.push(`/product/${p._id}`)}
            >
              <Card.Content style={styles.productRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{p.name}</Text>
                  <Text style={styles.cardMeta}>
                    {p.packSize} {p.unit} • SKU: {p.sku}
                  </Text>
                </View>
                <Text style={styles.price}>
                  {formatCurrency(role === ROLES.DEALER && p.dealerPrice ? p.dealerPrice : p.sellingPrice)}
                </Text>
              </Card.Content>
            </Card>
          ))}
        </View>
      ) : (
        <View style={styles.section}>
          {canUseHrm && (
            <Card style={styles.card}>
              <Card.Title
                title="Today's Attendance"
                subtitle={
                  isPunchedIn
                    ? `Checked in at ${myAtt?.inFormatted || 'Today'} (${myAtt?.inSource})`
                    : myAtt?.outFormatted
                      ? `Checked out • Worked ${myAtt.durationFormatted}`
                      : 'You have not punched in today'
                }
              />
              <Card.Content style={{ gap: 10 }}>
                <View style={styles.row}>
                  <Button
                    mode="contained"
                    buttonColor={isPunchedIn ? colors.error : colors.primary}
                    style={styles.flexBtn}
                    loading={punchMutation.isPending}
                    onPress={() => punchMutation.mutate(isPunchedIn)}
                  >
                    {isPunchedIn ? 'Check Out' : 'Check In'}
                  </Button>
                  <Button
                    mode="outlined"
                    textColor={colors.secondary}
                    style={styles.flexBtn}
                    onPress={() => router.push('/hrm')}
                  >
                    HRM &amp; Leaves
                  </Button>
                </View>
                {hrmDash?.myLeaveSummary && (
                  <Text style={styles.cardMeta}>
                    Leave Balance: {hrmDash.myLeaveSummary.available} / {hrmDash.myLeaveSummary.totalLeaves} available • Pending: {hrmDash.myLeaveSummary.pending}
                  </Text>
                )}
              </Card.Content>
            </Card>
          )}

          {canUseCrm && crmDash && (
            <>
              <Text style={styles.sectionTitle}>Sales CRM Snapshot</Text>
              <View style={styles.kpiGrid}>
                <Card style={styles.kpiCard}>
                  <Card.Content>
                    <Text style={styles.kpiLabel}>Active Leads</Text>
                    <Text style={styles.kpiValue}>{crmDash.summary.activeLeads}</Text>
                  </Card.Content>
                </Card>
                <Card style={styles.kpiCard}>
                  <Card.Content>
                    <Text style={styles.kpiLabel}>Won / Converted</Text>
                    <Text style={styles.kpiValue}>{crmDash.summary.convertedLeads}</Text>
                  </Card.Content>
                </Card>
                <Card style={styles.kpiCard}>
                  <Card.Content>
                    <Text style={styles.kpiLabel}>Pending Tasks</Text>
                    <Text style={styles.kpiValue}>{crmDash.summary.pendingTasks}</Text>
                  </Card.Content>
                </Card>
                <Card style={styles.kpiCard}>
                  <Card.Content>
                    <Text style={styles.kpiLabel}>Overdue Tasks</Text>
                    <Text style={[styles.kpiValue, { color: colors.error }]}>
                      {crmDash.summary.overdueTasks}
                    </Text>
                  </Card.Content>
                </Card>
              </View>
            </>
          )}

          <Text style={styles.sectionTitle}>Live Dairy &amp; Field Operations</Text>
          <View style={styles.kpiGrid}>
            <Card style={styles.kpiCard}>
              <Card.Content>
                <Text style={styles.kpiLabel}>Active Farms</Text>
                <Text style={styles.kpiValue}>{metrics?.kpis.totalFarms ?? '—'}</Text>
              </Card.Content>
            </Card>
            <Card style={styles.kpiCard}>
              <Card.Content>
                <Text style={styles.kpiLabel}>Total Animals</Text>
                <Text style={styles.kpiValue}>{metrics?.kpis.totalAnimals ?? '—'}</Text>
              </Card.Content>
            </Card>
            <Card style={styles.kpiCard}>
              <Card.Content>
                <Text style={styles.kpiLabel}>Today Milk</Text>
                <Text style={styles.kpiValue}>{metrics?.kpis.todayMilkLitres ?? 0} L</Text>
              </Card.Content>
            </Card>
            <Card style={styles.kpiCard}>
              <Card.Content>
                <Text style={styles.kpiLabel}>Vet Follow-ups</Text>
                <Text style={styles.kpiValue}>{metrics?.kpis.pendingVetFollowUps ?? 0}</Text>
              </Card.Content>
            </Card>
          </View>

          <Button
            mode="contained"
            buttonColor={colors.secondary}
            style={{ marginTop: 10, borderRadius: 12 }}
            onPress={() => router.push('/(tabs)/field')}
          >
            Open {role === ROLES.MILK_COLLECTOR ? 'Milk Collection Entry' : canUseCrm ? 'Sales CRM & Visits' : 'Field Operations'}
          </Button>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingBottom: 32 },
  heroCard: {
    backgroundColor: colors.primary,
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
  },
  roleChip: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.2)', marginBottom: 8 },
  roleChipText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  welcome: { fontSize: 22, fontWeight: '800', color: '#fff' },
  subtitle: { fontSize: 12, color: '#E8F3EC', marginTop: 4 },
  section: { gap: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 6 },
  row: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1, borderRadius: 10 },
  card: { backgroundColor: '#fff', borderRadius: 14, marginBottom: 6 },
  productRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  cardMeta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  price: { fontSize: 16, fontWeight: '800', color: colors.primary },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: { width: '48%', backgroundColor: '#fff', borderRadius: 14 },
  kpiLabel: { fontSize: 12, color: colors.textMuted },
  kpiValue: { fontSize: 22, fontWeight: '800', color: colors.secondary, marginTop: 4 },
});

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  Bell,
  Boxes,
  Briefcase,
  CheckSquare,
  Clock,
  Droplets,
  MapPin,
  Package,
  PawPrint,
  Stethoscope,
  Target,
  Tractor,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react-native';
import { colors, radius } from '@holstein/design-tokens';
import { formatCurrency, formatDate } from '@holstein/shared-utils';
import { mobileApiClient } from '../lib/api';
import { toFriendlyError } from '../lib/errors';
import {
  canAccessAnyModule,
  canAccessModule,
  getPersonaLabel,
  MODULE_CODES,
  resolveMobilePersona,
} from '../lib/rbac';
import { useMobileAuthStore } from '../store/mobileAuthStore';
import {
  AppCard,
  brandTheme,
  ErrorBanner,
  KpiCard,
  LoadingState,
  ScreenContainer,
  SectionHeader,
  StatusBadge,
} from '../components/AppUI';

export default function StaffDashboardView() {
  const router = useRouter();
  const user = useMobileAuthStore((s) => s.user);
  const persona = resolveMobilePersona(user?.roleCode);

  const isSales = persona === 'SALES_OFFICER' || persona === 'SALES_MANAGER';
  const isFarm = persona === 'FARM_MANAGER';
  const isMilk = persona === 'MILK_COLLECTOR';
  const isVet = persona === 'VETERINARY_OFFICER';

  const notificationsQuery = useQuery({
    queryKey: ['mobile-notifications-badge', user?._id],
    queryFn: () => mobileApiClient.erp.getNotifications().then((r) => r.data),
    enabled: Boolean(user),
  });

  const unreadCount =
    notificationsQuery.data?.filter((n) => !n.isRead).length ?? 0;

  const dairyQuery = useQuery({
    queryKey: ['mobile-staff-dairy-dash', user?._id],
    queryFn: () => mobileApiClient.erp.getDairyReports().then((r) => r.data),
    enabled: isFarm || isVet,
  });

  const milkQuery = useQuery({
    queryKey: ['mobile-milk-collections'],
    queryFn: () => mobileApiClient.erp.getMilkCollections({ limit: 40 }).then((r) => r.data),
    enabled: isMilk && canAccessModule(user, MODULE_CODES.MILK_COLLECTION),
  });

  const qualityQuery = useQuery({
    queryKey: ['mobile-milk-quality'],
    queryFn: () => mobileApiClient.erp.getMilkQualityRecords({ limit: 40 }).then((r) => r.data),
    enabled: isMilk && canAccessModule(user, MODULE_CODES.MILK_QUALITY),
  });

  const centersQuery = useQuery({
    queryKey: ['mobile-collection-centers'],
    queryFn: () => mobileApiClient.erp.getCollectionCenters().then((r) => r.data),
    enabled: isMilk && canAccessModule(user, MODULE_CODES.MILK_COLLECTION),
  });

  const crmQuery = useQuery({
    queryKey: ['mobile-crm-dash', user?._id],
    queryFn: () => mobileApiClient.crm.getDashboard({ range: '30d' }).then((r) => r.data),
    enabled: isSales && canAccessAnyModule(user, [MODULE_CODES.SALES_CRM, MODULE_CODES.LEADS]),
  });

  const hrmQuery = useQuery({
    queryKey: ['mobile-hrm-dash', user?._id],
    queryFn: () => mobileApiClient.hrm.getDashboard().then((r) => r.data),
    enabled: persona === 'HR_STAFF' && canAccessModule(user, MODULE_CODES.HRMS),
  });

  const handleRefresh = () => {
    notificationsQuery.refetch();
    if (isFarm || isVet) dairyQuery.refetch();
    if (isMilk) {
      milkQuery.refetch();
      qualityQuery.refetch();
      centersQuery.refetch();
    }
    if (isSales) crmQuery.refetch();
    if (persona === 'HR_STAFF') hrmQuery.refetch();
  };

  return (
    <ScreenContainer
      refreshing={
        dairyQuery.isRefetching ||
        milkQuery.isRefetching ||
        crmQuery.isRefetching ||
        hrmQuery.isRefetching
      }
      onRefresh={handleRefresh}
    >
      {/* Hero Banner */}
      <View style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={styles.rolePill}>
            <Text style={styles.roleText}>{getPersonaLabel(user).toUpperCase()}</Text>
          </View>
          <Pressable
            onPress={() => router.push('/notifications')}
            style={styles.bellBtn}
          >
            <Bell size={18} color="#FFFFFF" />
            {unreadCount > 0 ? (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>{unreadCount}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>
        <Text style={styles.heroTitle}>Welcome, {user?.name}</Text>
        <Text style={styles.heroSub}>
          Holstein Operations Console • Live Role-Based Access
        </Text>
      </View>

      {/* FARM MANAGER DASHBOARD */}
      {isFarm ? (
        <>
          {dairyQuery.isError ? (
            <ErrorBanner message={toFriendlyError(dairyQuery.error)} onRetry={dairyQuery.refetch} />
          ) : null}
          {dairyQuery.isLoading ? (
            <LoadingState message="Loading farm overview..." />
          ) : (
            <>
              <View style={styles.kpiGrid}>
                <KpiCard
                  label="Farmers"
                  value={dairyQuery.data?.summary.totalFarmers ?? 0}
                  icon={<Users size={16} color={colors.primary} />}
                  tone="green"
                  onPress={() => router.push('/ops/farmers')}
                  style={{ flex: 1 }}
                />
                <KpiCard
                  label="Dairy Farms"
                  value={dairyQuery.data?.summary.totalFarms ?? 0}
                  icon={<Tractor size={16} color={colors.secondary} />}
                  tone="gold"
                  onPress={() => router.push('/ops/farms')}
                  style={{ flex: 1 }}
                />
              </View>
              <View style={styles.kpiGrid}>
                <KpiCard
                  label="Total Animals"
                  value={dairyQuery.data?.summary.totalAnimals ?? 0}
                  icon={<PawPrint size={16} color={colors.info} />}
                  tone="blue"
                  onPress={() => router.push('/ops/animals')}
                  style={{ flex: 1 }}
                />
                <KpiCard
                  label="Milk Recorded"
                  value={`${(dairyQuery.data?.summary.totalMilkLitres ?? 0).toFixed(0)} L`}
                  icon={<Droplets size={16} color={colors.primary} />}
                  tone="green"
                  onPress={() => router.push('/ops/reports')}
                  style={{ flex: 1 }}
                />
              </View>

              <SectionHeader title="Quick Operations" />
              <View style={styles.actionsGrid}>
                <QuickTile
                  icon={<Users size={20} color={colors.primary} />}
                  label="Farmers"
                  onPress={() => router.push('/ops/farmers')}
                />
                <QuickTile
                  icon={<Tractor size={20} color={colors.secondary} />}
                  label="Dairy Farms"
                  onPress={() => router.push('/ops/farms')}
                />
                <QuickTile
                  icon={<PawPrint size={20} color={colors.info} />}
                  label="Animals"
                  onPress={() => router.push('/ops/animals')}
                />
                <QuickTile
                  icon={<BarChart3 size={20} color={colors.primary} />}
                  label="Dairy Reports"
                  onPress={() => router.push('/ops/reports')}
                />
                {canAccessModule(user, MODULE_CODES.ATTENDANCE) ? (
                  <QuickTile
                    icon={<Clock size={20} color={colors.warning} />}
                    label="HRM & Leave"
                    onPress={() => router.push('/hrm')}
                  />
                ) : null}
              </View>
            </>
          )}
        </>
      ) : null}

      {/* MILK COLLECTOR DASHBOARD */}
      {isMilk ? (
        <>
          <View style={styles.kpiGrid}>
            <KpiCard
              label="Collections"
              value={milkQuery.data?.length ?? 0}
              icon={<Droplets size={16} color={colors.primary} />}
              tone="green"
              onPress={() => router.push('/ops/milk')}
              style={{ flex: 1 }}
            />
            <KpiCard
              label="Litres Logged"
              value={(milkQuery.data || [])
                .reduce((acc, m) => acc + m.quantityLitres, 0)
                .toFixed(1)}
              icon={<TrendingUp size={16} color={colors.info} />}
              tone="blue"
              onPress={() => router.push('/ops/milk')}
              style={{ flex: 1 }}
            />
          </View>
          <View style={styles.kpiGrid}>
            <KpiCard
              label="Quality Tests"
              value={qualityQuery.data?.length ?? 0}
              icon={<CheckSquare size={16} color={colors.secondary} />}
              tone="gold"
              onPress={() =>
                router.push({ pathname: '/ops/milk', params: { tab: 'QUALITY' } })
              }
              style={{ flex: 1 }}
            />
            <KpiCard
              label="Centers"
              value={centersQuery.data?.length ?? 0}
              icon={<MapPin size={16} color={colors.primary} />}
              tone="green"
              onPress={() =>
                router.push({ pathname: '/ops/milk', params: { tab: 'CENTERS' } })
              }
              style={{ flex: 1 }}
            />
          </View>

          <SectionHeader title="Collector Workspace" />
          <View style={styles.actionsGrid}>
            <QuickTile
              icon={<Droplets size={20} color={colors.primary} />}
              label="Milk Collection"
              onPress={() => router.push('/ops/milk')}
            />
            <QuickTile
              icon={<CheckSquare size={20} color={colors.secondary} />}
              label="Quality Tests"
              onPress={() =>
                router.push({ pathname: '/ops/milk', params: { tab: 'QUALITY' } })
              }
            />
            <QuickTile
              icon={<MapPin size={20} color={colors.info} />}
              label="Centers"
              onPress={() =>
                router.push({ pathname: '/ops/milk', params: { tab: 'CENTERS' } })
              }
            />
            <QuickTile
              icon={<Users size={20} color={colors.primary} />}
              label="Farmers"
              onPress={() => router.push('/ops/farmers')}
            />
            <QuickTile
              icon={<Tractor size={20} color={colors.secondary} />}
              label="Dairy Farms"
              onPress={() => router.push('/ops/farms')}
            />
            {canAccessModule(user, MODULE_CODES.ATTENDANCE) ? (
              <QuickTile
                icon={<Clock size={20} color={colors.warning} />}
                label="Attendance"
                onPress={() => router.push('/hrm')}
              />
            ) : null}
          </View>
        </>
      ) : null}

      {/* SALES OFFICER & SALES MANAGER DASHBOARD */}
      {isSales ? (
        <>
          {crmQuery.isError ? (
            <ErrorBanner message={toFriendlyError(crmQuery.error)} onRetry={crmQuery.refetch} />
          ) : null}
          {crmQuery.isLoading ? (
            <LoadingState message="Loading CRM metrics..." />
          ) : (
            <>
              <View style={styles.kpiGrid}>
                <KpiCard
                  label="Total Leads"
                  value={crmQuery.data?.summary.totalLeads ?? 0}
                  hint={`${crmQuery.data?.summary.convertedLeads ?? 0} converted`}
                  icon={<Briefcase size={16} color={colors.primary} />}
                  tone="green"
                  onPress={() =>
                    router.push({ pathname: '/ops/crm', params: { section: 'LEADS' } })
                  }
                  style={{ flex: 1 }}
                />
                <KpiCard
                  label="Pending Tasks"
                  value={crmQuery.data?.summary.pendingTasks ?? 0}
                  hint={`${crmQuery.data?.summary.overdueTasks ?? 0} overdue`}
                  icon={<CheckSquare size={16} color={colors.warning} />}
                  tone="amber"
                  onPress={() =>
                    router.push({ pathname: '/ops/crm', params: { section: 'TASKS' } })
                  }
                  style={{ flex: 1 }}
                />
              </View>
              <View style={styles.kpiGrid}>
                <KpiCard
                  label="Sales Target"
                  value={formatCurrency(crmQuery.data?.summary.salesTarget ?? 0)}
                  icon={<Target size={16} color={colors.secondary} />}
                  tone="gold"
                  onPress={() =>
                    router.push({ pathname: '/ops/crm', params: { section: 'TARGETS' } })
                  }
                  style={{ flex: 1 }}
                />
                <KpiCard
                  label="Achieved"
                  value={formatCurrency(crmQuery.data?.summary.salesAchievement ?? 0)}
                  icon={<TrendingUp size={16} color={colors.info} />}
                  tone="blue"
                  onPress={() =>
                    router.push({ pathname: '/ops/crm', params: { section: 'TARGETS' } })
                  }
                  style={{ flex: 1 }}
                />
              </View>

              <SectionHeader title="Sales & CRM Workspace" />
              <View style={styles.actionsGrid}>
                <QuickTile
                  icon={<Briefcase size={20} color={colors.primary} />}
                  label="Leads"
                  onPress={() =>
                    router.push({ pathname: '/ops/crm', params: { section: 'LEADS' } })
                  }
                />
                <QuickTile
                  icon={<UserCheck size={20} color={colors.secondary} />}
                  label="Customers"
                  onPress={() =>
                    router.push({ pathname: '/ops/crm', params: { section: 'CUSTOMERS' } })
                  }
                />
                <QuickTile
                  icon={<MapPin size={20} color={colors.info} />}
                  label="Field Visits"
                  onPress={() =>
                    router.push({ pathname: '/ops/crm', params: { section: 'VISITS' } })
                  }
                />
                <QuickTile
                  icon={<CheckSquare size={20} color={colors.warning} />}
                  label="Follow-ups"
                  onPress={() =>
                    router.push({ pathname: '/ops/crm', params: { section: 'TASKS' } })
                  }
                />
                <QuickTile
                  icon={<Package size={20} color={colors.primary} />}
                  label="Orders"
                  onPress={() => router.push('/(tabs)/orders')}
                />
                <QuickTile
                  icon={<Boxes size={20} color={colors.secondary} />}
                  label="Stock & Inv."
                  onPress={() => router.push('/ops/inventory')}
                />
                <QuickTile
                  icon={<BarChart3 size={20} color={colors.info} />}
                  label="Reports"
                  onPress={() => router.push('/ops/reports')}
                />
                {canAccessModule(user, MODULE_CODES.ATTENDANCE) ? (
                  <QuickTile
                    icon={<Clock size={20} color={colors.primary} />}
                    label="HRM & Leave"
                    onPress={() => router.push('/hrm')}
                  />
                ) : null}
              </View>
            </>
          )}
        </>
      ) : null}

      {/* VETERINARY OFFICER DASHBOARD */}
      {isVet ? (
        <>
          {dairyQuery.isError ? (
            <ErrorBanner message={toFriendlyError(dairyQuery.error)} onRetry={dairyQuery.refetch} />
          ) : null}
          {dairyQuery.isLoading ? (
            <LoadingState message="Loading veterinary summary..." />
          ) : (
            <>
              <View style={styles.kpiGrid}>
                <KpiCard
                  label="Animals"
                  value={dairyQuery.data?.summary.totalAnimals ?? 0}
                  hint={`${dairyQuery.data?.summary.healthyAnimals ?? 0} healthy`}
                  icon={<PawPrint size={16} color={colors.primary} />}
                  tone="green"
                  onPress={() => router.push('/ops/animals')}
                  style={{ flex: 1 }}
                />
                <KpiCard
                  label="Vet Visits"
                  value={dairyQuery.data?.summary.totalVetVisits ?? 0}
                  hint={`${dairyQuery.data?.summary.pendingVetVisits ?? 0} active`}
                  icon={<Stethoscope size={16} color={colors.warning} />}
                  tone="amber"
                  onPress={() => router.push('/ops/veterinary')}
                  style={{ flex: 1 }}
                />
              </View>

              <SectionHeader title="Veterinary Modules" />
              <View style={styles.actionsGrid}>
                <QuickTile
                  icon={<Stethoscope size={20} color={colors.primary} />}
                  label="Vet Visits"
                  onPress={() => router.push('/ops/veterinary')}
                />
                <QuickTile
                  icon={<PawPrint size={20} color={colors.info} />}
                  label="Animals"
                  onPress={() => router.push('/ops/animals')}
                />
                <QuickTile
                  icon={<BarChart3 size={20} color={colors.secondary} />}
                  label="Vet Reports"
                  onPress={() => router.push('/ops/reports')}
                />
                {canAccessModule(user, MODULE_CODES.ATTENDANCE) ? (
                  <QuickTile
                    icon={<Clock size={20} color={colors.warning} />}
                    label="Attendance"
                    onPress={() => router.push('/hrm')}
                  />
                ) : null}
              </View>

              {(dairyQuery.data?.vetRecords?.length || 0) > 0 ? (
                <>
                  <SectionHeader title="Recent Cases" />
                  {dairyQuery.data!.vetRecords.slice(0, 4).map((v) => (
                    <AppCard
                      key={v._id}
                      onPress={() => router.push('/ops/veterinary')}
                    >
                      <View style={styles.rowBetween}>
                        <Text style={styles.itemTitle}>
                          {v.caseType} — {v.issue}
                        </Text>
                        <StatusBadge label={v.status} />
                      </View>
                      <Text style={styles.itemSub}>
                        {v.animalName || 'Animal'} • Visit {formatDate(v.visitDate)}
                      </Text>
                    </AppCard>
                  ))}
                </>
              ) : null}
            </>
          )}
        </>
      ) : null}

      {/* HR / ADMIN STAFF FALLBACK DASHBOARD */}
      {persona === 'HR_STAFF' ? (
        <>
          <View style={styles.kpiGrid}>
            <KpiCard
              label="Employees"
              value={hrmQuery.data?.summary.totalEmployees ?? 0}
              tone="green"
              onPress={() => router.push('/hrm')}
              style={{ flex: 1 }}
            />
            <KpiCard
              label="Present Today"
              value={hrmQuery.data?.summary.presentToday ?? 0}
              tone="blue"
              onPress={() => router.push('/hrm')}
              style={{ flex: 1 }}
            />
          </View>
          <View style={styles.actionsGrid}>
            <QuickTile
              icon={<Clock size={20} color={colors.primary} />}
              label="Attendance & Leave"
              onPress={() => router.push('/hrm')}
            />
            <QuickTile
              icon={<Briefcase size={20} color={colors.secondary} />}
              label="Sales CRM"
              onPress={() => router.push('/ops/crm')}
            />
          </View>
        </>
      ) : null}
    </ScreenContainer>
  );
}

function QuickTile({
  icon,
  label,
  onPress,
}: {
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.tile}>
      <View style={styles.tileIcon}>{icon}</View>
      <Text style={styles.tileLabel} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    backgroundColor: brandTheme.forest,
    borderRadius: radius.lg,
    padding: 18,
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rolePill: {
    backgroundColor: 'rgba(226, 184, 107, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  roleText: {
    color: colors.differenceBand,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  bellBtn: {
    position: 'relative',
    padding: 6,
  },
  bellBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.error,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bellBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  heroTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 10,
  },
  heroSub: {
    fontSize: 12,
    color: '#D1D5DB',
    marginTop: 3,
  },
  kpiGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  tile: {
    width: '31%',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 8,
  },
  tileIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: brandTheme.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  itemTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  itemSub: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 4,
  },
});

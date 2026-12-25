import React from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  BarChart3,
  Bell,
  Boxes,
  Briefcase,
  CheckSquare,
  Clock,
  Droplets,
  Fingerprint,
  MapPin,
  Package,
  PawPrint,
  Phone,
  Stethoscope,
  Target,
  Tractor,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react-native';
import { colors, radius } from '@holstein/design-tokens';
import { formatCurrency, formatDate } from '@holstein/shared-utils';
import type { LeadDTO } from '@holstein/shared-types';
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
  AnimatedEntrance,
  AppCard,
  brandTheme,
  ErrorBanner,
  KpiCard,
  LoadingState,
  ProgressBar,
  ScreenContainer,
  SectionHeader,
  StatusBadge,
} from '../components/AppUI';

export default function StaffDashboardView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useMobileAuthStore((s) => s.user);
  const refreshUser = useMobileAuthStore((s) => s.refreshUser);
  const persona = resolveMobilePersona(user?.roleCode);

  const canFarms = canAccessModule(user, MODULE_CODES.FARMS);
  const canAnimals = canAccessModule(user, MODULE_CODES.ANIMALS);
  const canMilk = canAccessModule(user, MODULE_CODES.MILK_COLLECTION);
  const canQuality = canAccessModule(user, MODULE_CODES.MILK_QUALITY);
  const canVet = canAccessModule(user, MODULE_CODES.VETERINARY);
  const canCrm = canAccessAnyModule(user, [
    MODULE_CODES.SALES_CRM,
    MODULE_CODES.LEADS,
    MODULE_CODES.CUSTOMERS,
    MODULE_CODES.SALES_VISITS,
    MODULE_CODES.CRM_TASKS,
  ]);
  const canLeads = canAccessModule(user, MODULE_CODES.LEADS);
  const canAttendance = canAccessModule(user, MODULE_CODES.ATTENDANCE);
  const canHrm = canAccessModule(user, MODULE_CODES.HRMS) || canAttendance;
  const canReports = canAccessModule(user, MODULE_CODES.REPORTS);
  const canOrders = canAccessModule(user, MODULE_CODES.ORDERS);
  const canInventory = canAccessModule(user, MODULE_CODES.INVENTORY);

  const isTelecaller = persona === 'TELECALLER';
  const showDairySummary =
    (persona === 'FARM_MANAGER' || persona === 'VETERINARY_OFFICER' || canFarms || canVet) &&
    (canFarms || canAnimals || canVet);
  const showMilkSummary = (persona === 'MILK_COLLECTOR' || canMilk || canQuality) && (canMilk || canQuality);
  const showCrmSummary = canCrm;
  const showHrmSummary = canHrm;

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
    enabled: showDairySummary,
  });

  const milkQuery = useQuery({
    queryKey: ['mobile-milk-collections'],
    queryFn: () => mobileApiClient.erp.getMilkCollections({ limit: 40 }).then((r) => r.data),
    enabled: canMilk,
  });

  const qualityQuery = useQuery({
    queryKey: ['mobile-milk-quality'],
    queryFn: () => mobileApiClient.erp.getMilkQualityRecords({ limit: 40 }).then((r) => r.data),
    enabled: canQuality,
  });

  const centersQuery = useQuery({
    queryKey: ['mobile-collection-centers'],
    queryFn: () => mobileApiClient.erp.getCollectionCenters().then((r) => r.data),
    enabled: canMilk,
  });

  const crmQuery = useQuery({
    queryKey: ['mobile-crm-dash', user?._id],
    queryFn: () => mobileApiClient.crm.getDashboard({ range: '30d' }).then((r) => r.data),
    enabled: showCrmSummary,
  });

  const leadsPreviewQuery = useQuery({
    queryKey: ['mobile-staff-leads-preview', user?._id],
    queryFn: () => mobileApiClient.crm.getLeads({ limit: 12 }).then((r) => r.data),
    enabled: canLeads,
  });

  const hrmQuery = useQuery({
    queryKey: ['mobile-hrm-dash', user?._id],
    queryFn: () => mobileApiClient.hrm.getDashboard().then((r) => r.data),
    enabled: showHrmSummary,
  });

  const quickPunchMutation = useMutation({
    mutationFn: (isPunchedIn: boolean) =>
      isPunchedIn
        ? mobileApiClient.hrm.checkOut({ source: 'Mobile App' })
        : mobileApiClient.hrm.checkIn({ source: 'Mobile App' }),
    onSuccess: (_res, wasPunchedIn) => {
      queryClient.invalidateQueries({ queryKey: ['mobile-hrm-dash'] });
      Alert.alert(
        wasPunchedIn ? 'Checked Out' : 'Checked In',
        wasPunchedIn
          ? 'Your shift checkout has been recorded.'
          : 'You are checked in for today!',
      );
    },
    onError: (err) => Alert.alert('Attendance Error', toFriendlyError(err)),
  });

  const claimLeadMutation = useMutation({
    mutationFn: (leadId: string) =>
      mobileApiClient.crm.assignLead(leadId, {
        assignedToId: user?._id || '',
        reason: 'Self-claimed from Staff Mobile Dashboard',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-staff-leads-preview'] });
      queryClient.invalidateQueries({ queryKey: ['mobile-crm-dash'] });
      Alert.alert('Lead Assigned', 'This lead is now assigned to you.');
    },
    onError: (err) => Alert.alert('Could Not Claim Lead', toFriendlyError(err)),
  });

  const handleRefresh = () => {
    refreshUser();
    notificationsQuery.refetch();
    if (showDairySummary) dairyQuery.refetch();
    if (canMilk) {
      milkQuery.refetch();
      centersQuery.refetch();
    }
    if (canQuality) qualityQuery.refetch();
    if (showCrmSummary) crmQuery.refetch();
    if (canLeads) leadsPreviewQuery.refetch();
    if (showHrmSummary) hrmQuery.refetch();
  };

  const myAtt = hrmQuery.data?.myTodayAttendance;
  const isPunchedIn = Boolean(myAtt?.checkInTime && !myAtt?.checkOutTime);

  const salesTarget = crmQuery.data?.summary.salesTarget ?? 0;
  const salesAchieved = crmQuery.data?.summary.salesAchievement ?? 0;
  const targetRatio = salesTarget > 0 ? salesAchieved / salesTarget : 0;

  const totalAnimals = dairyQuery.data?.summary.totalAnimals ?? 0;
  const healthyAnimals = dairyQuery.data?.summary.healthyAnimals ?? 0;
  const healthRatio = totalAnimals > 0 ? healthyAnimals / totalAnimals : 0;

  const totalEmployees = hrmQuery.data?.summary.totalEmployees ?? 0;
  const presentToday = hrmQuery.data?.summary.presentToday ?? 0;
  const attendanceRatio = totalEmployees > 0 ? presentToday / totalEmployees : 0;

  const dynamicWorkspaceTiles: Array<{
    key: string;
    label: string;
    sub: string;
    icon: React.ReactNode;
    tone: string;
    visible: boolean;
    onPress: () => void;
  }> = [
    {
      key: 'leads',
      label: isTelecaller ? 'My Call Queue' : 'Leads & Calls',
      sub: `${crmQuery.data?.summary.totalLeads ?? 0} total`,
      icon: <Briefcase size={20} color={colors.primary} />,
      tone: brandTheme.greenSoft,
      visible: canLeads,
      onPress: () => router.push({ pathname: '/ops/crm', params: { section: 'LEADS' } }),
    },
    {
      key: 'customers',
      label: 'Customers',
      sub: 'Profiles & notes',
      icon: <UserCheck size={20} color={colors.secondary} />,
      tone: brandTheme.goldSoft,
      visible: canAccessModule(user, MODULE_CODES.CUSTOMERS),
      onPress: () => router.push({ pathname: '/ops/crm', params: { section: 'CUSTOMERS' } }),
    },
    {
      key: 'visits',
      label: 'Field Visits',
      sub: `${crmQuery.data?.summary.todaysVisits ?? 0} today`,
      icon: <MapPin size={20} color={colors.info} />,
      tone: brandTheme.blueSoft,
      visible: !isTelecaller && canAccessModule(user, MODULE_CODES.SALES_VISITS),
      onPress: () => router.push({ pathname: '/ops/crm', params: { section: 'VISITS' } }),
    },
    {
      key: 'tasks',
      label: 'Follow-Ups',
      sub: `${crmQuery.data?.summary.pendingTasks ?? 0} pending`,
      icon: <CheckSquare size={20} color={colors.warning} />,
      tone: brandTheme.amberSoft,
      visible: canAccessModule(user, MODULE_CODES.CRM_TASKS),
      onPress: () => router.push({ pathname: '/ops/crm', params: { section: 'TASKS' } }),
    },
    {
      key: 'farmers',
      label: 'Farmers',
      sub: `${dairyQuery.data?.summary.totalFarmers ?? 0} active`,
      icon: <Users size={20} color={colors.primary} />,
      tone: brandTheme.greenSoft,
      visible: canFarms,
      onPress: () => router.push('/ops/farmers'),
    },
    {
      key: 'farms',
      label: 'Dairy Farms',
      sub: `${dairyQuery.data?.summary.totalFarms ?? 0} registered`,
      icon: <Tractor size={20} color={colors.secondary} />,
      tone: brandTheme.goldSoft,
      visible: canFarms,
      onPress: () => router.push('/ops/farms'),
    },
    {
      key: 'animals',
      label: 'Animals',
      sub: `${totalAnimals} cattle`,
      icon: <PawPrint size={20} color={colors.info} />,
      tone: brandTheme.blueSoft,
      visible: canAnimals,
      onPress: () => router.push('/ops/animals'),
    },
    {
      key: 'milk',
      label: 'Milk Log',
      sub: `${milkQuery.data?.length ?? 0} entries`,
      icon: <Droplets size={20} color={colors.primary} />,
      tone: brandTheme.greenSoft,
      visible: canMilk || canQuality,
      onPress: () => router.push('/ops/milk'),
    },
    {
      key: 'vet',
      label: 'Vet Cases',
      sub: `${dairyQuery.data?.summary.pendingVetVisits ?? 0} open`,
      icon: <Stethoscope size={20} color={colors.error} />,
      tone: brandTheme.redSoft,
      visible: canVet,
      onPress: () => router.push('/ops/veterinary'),
    },
    {
      key: 'orders',
      label: 'Orders',
      sub: 'Track dispatch',
      icon: <Package size={20} color={colors.primary} />,
      tone: brandTheme.greenSoft,
      visible: canOrders,
      onPress: () => router.push('/(tabs)/orders'),
    },
    {
      key: 'inventory',
      label: 'Stock',
      sub: 'Live inventory',
      icon: <Boxes size={20} color={colors.secondary} />,
      tone: brandTheme.goldSoft,
      visible: canInventory,
      onPress: () => router.push('/ops/inventory'),
    },
    {
      key: 'reports',
      label: 'Reports',
      sub: 'Export CSV',
      icon: <BarChart3 size={20} color={colors.info} />,
      tone: brandTheme.blueSoft,
      visible: canReports,
      onPress: () => router.push('/ops/reports'),
    },
    {
      key: 'hrm',
      label: 'Attendance',
      sub: 'Leave & shifts',
      icon: <Clock size={20} color={colors.warning} />,
      tone: brandTheme.amberSoft,
      visible: canHrm,
      onPress: () => router.push('/hrm'),
    },
  ].filter((t) => t.visible);

  return (
    <ScreenContainer
      refreshing={
        dairyQuery.isRefetching ||
        milkQuery.isRefetching ||
        crmQuery.isRefetching ||
        leadsPreviewQuery.isRefetching ||
        hrmQuery.isRefetching
      }
      onRefresh={handleRefresh}
    >
      {/* 1. Interactive Executive Hero Header */}
      <AnimatedEntrance>
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View style={styles.rolePill}>
              <Text style={styles.roleText}>{getPersonaLabel(user).toUpperCase()}</Text>
            </View>
            <Pressable
              onPress={() => router.push('/notifications')}
              style={styles.bellBtn}
              hitSlop={8}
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
            Synced with Admin Role Permissions • Pull down to refresh live data
          </Text>

          {/* Interactive Live Attendance Bar inside Hero */}
          {canAttendance ? (
            <View style={styles.attendanceStrip}>
              <View style={styles.attendanceLeft}>
                <Fingerprint size={18} color={isPunchedIn ? '#6EE7B7' : '#FDE68A'} />
                <View>
                  <Text style={styles.attLabel}>
                    {isPunchedIn
                      ? `Checked In • ${myAtt?.inFormatted || 'Today'}`
                      : myAtt?.outFormatted
                        ? `Checked Out • ${myAtt.durationFormatted}`
                        : 'Not Checked In Today'}
                  </Text>
                  <Text style={styles.attHint}>
                    {isPunchedIn
                      ? `Active duration ${myAtt?.durationFormatted || '00:00:00'}`
                      : 'Tap to log your shift attendance'}
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => quickPunchMutation.mutate(isPunchedIn)}
                disabled={quickPunchMutation.isPending}
                style={[
                  styles.punchBtn,
                  isPunchedIn ? styles.punchBtnOut : styles.punchBtnIn,
                ]}
              >
                <Text style={styles.punchBtnText}>
                  {quickPunchMutation.isPending
                    ? '...'
                    : isPunchedIn
                      ? 'Check Out'
                      : 'Check In'}
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </AnimatedEntrance>

      {/* 2. CRM / SALES / TELECALLER INTERACTIVE SECTION */}
      {showCrmSummary ? (
        <AnimatedEntrance delay={60}>
          {crmQuery.isError ? (
            <ErrorBanner message={toFriendlyError(crmQuery.error)} onRetry={crmQuery.refetch} />
          ) : crmQuery.isLoading ? (
            <LoadingState message="Loading CRM workspace..." />
          ) : (
            <>
              <View style={styles.kpiGrid}>
                <KpiCard
                  label="Leads Queue"
                  value={crmQuery.data?.summary.totalLeads ?? 0}
                  hint={`${crmQuery.data?.summary.newLeads ?? 0} new • ${crmQuery.data?.summary.convertedLeads ?? 0} won`}
                  icon={<Briefcase size={16} color={colors.primary} />}
                  tone="green"
                  onPress={() =>
                    router.push({ pathname: '/ops/crm', params: { section: 'LEADS' } })
                  }
                  style={{ flex: 1 }}
                />
                <KpiCard
                  label="Follow-Up Tasks"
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

              {!isTelecaller && salesTarget > 0 ? (
                <AppCard
                  onPress={() =>
                    router.push({ pathname: '/ops/crm', params: { section: 'TARGETS' } })
                  }
                  style={styles.progressCard}
                >
                  <View style={styles.rowBetween}>
                    <View style={styles.rowGap}>
                      <Target size={16} color={colors.secondary} />
                      <Text style={styles.cardHeading}>Monthly Sales Target Progress</Text>
                    </View>
                    <Text style={styles.pctText}>
                      {Math.min(100, Math.round(targetRatio * 100))}%
                    </Text>
                  </View>
                  <ProgressBar progress={targetRatio} color={colors.secondary} />
                  <View style={styles.rowBetween}>
                    <Text style={styles.subMuted}>
                      Achieved: {formatCurrency(salesAchieved)}
                    </Text>
                    <Text style={styles.subMuted}>Goal: {formatCurrency(salesTarget)}</Text>
                  </View>
                </AppCard>
              ) : null}

              {/* Interactive Horizontal Live Leads Slider */}
              {canLeads && (leadsPreviewQuery.data?.length || 0) > 0 ? (
                <>
                  <SectionHeader
                    title={isTelecaller ? 'Leads Ready to Claim & Call' : 'Active Pipeline Leads'}
                    actionLabel="Open All →"
                    onAction={() =>
                      router.push({ pathname: '/ops/crm', params: { section: 'LEADS' } })
                    }
                  />
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.horizontalPad}
                  >
                    {(leadsPreviewQuery.data || []).slice(0, 8).map((lead: LeadDTO) => {
                      const isUnassigned = !lead.telecallerId && !lead.assignedToId;
                      return (
                        <AppCard
                          key={lead._id}
                          onPress={() =>
                            router.push({ pathname: '/ops/crm', params: { section: 'LEADS' } })
                          }
                          style={styles.sliderCard}
                        >
                          <View style={styles.rowBetween}>
                            <Text style={styles.leadCode}>
                              {lead.leadNumber || lead._id.slice(-6).toUpperCase()}
                            </Text>
                            <StatusBadge label={lead.stage} />
                          </View>
                          <Text style={styles.sliderTitle} numberOfLines={1}>
                            {lead.name}
                          </Text>
                          <View style={styles.rowGap}>
                            <Phone size={12} color={colors.textMuted} />
                            <Text style={styles.subMuted}>{lead.phone}</Text>
                          </View>
                          <Text style={styles.subMuted} numberOfLines={1}>
                            {lead.productInterest || 'Dairy Feed'} •{' '}
                            {lead.city || lead.state || 'India'}
                          </Text>
                          {isTelecaller && isUnassigned ? (
                            <Pressable
                              onPress={() => claimLeadMutation.mutate(lead._id)}
                              disabled={claimLeadMutation.isPending}
                              style={styles.claimBtn}
                            >
                              <UserPlus size={12} color="#FFFFFF" />
                              <Text style={styles.claimBtnText}>Assign to Me</Text>
                            </Pressable>
                          ) : (
                            <View style={styles.sliderFooterLink}>
                              <Text style={styles.linkText}>Open Lead &amp; Task</Text>
                              <ArrowRight size={13} color={colors.primary} />
                            </View>
                          )}
                        </AppCard>
                      );
                    })}
                  </ScrollView>
                </>
              ) : null}
            </>
          )}
        </AnimatedEntrance>
      ) : null}

      {/* 3. DAIRY, FARM & VETERINARY INTERACTIVE SECTION */}
      {showDairySummary ? (
        <AnimatedEntrance delay={100}>
          {dairyQuery.isError ? (
            <ErrorBanner message={toFriendlyError(dairyQuery.error)} onRetry={dairyQuery.refetch} />
          ) : dairyQuery.isLoading ? (
            <LoadingState message="Loading farm & veterinary overview..." />
          ) : (
            <>
              <View style={styles.kpiGrid}>
                {canFarms ? (
                  <KpiCard
                    label="Partner Farms"
                    value={dairyQuery.data?.summary.totalFarms ?? 0}
                    hint={`${dairyQuery.data?.summary.totalFarmers ?? 0} farmers`}
                    icon={<Tractor size={16} color={colors.secondary} />}
                    tone="gold"
                    onPress={() => router.push('/ops/farms')}
                    style={{ flex: 1 }}
                  />
                ) : null}
                {canAnimals ? (
                  <KpiCard
                    label="Total Animals"
                    value={totalAnimals}
                    hint={`${healthyAnimals} healthy`}
                    icon={<PawPrint size={16} color={colors.info} />}
                    tone="blue"
                    onPress={() => router.push('/ops/animals')}
                    style={{ flex: 1 }}
                  />
                ) : null}
                {canVet ? (
                  <KpiCard
                    label="Vet Cases"
                    value={dairyQuery.data?.summary.totalVetVisits ?? 0}
                    hint={`${dairyQuery.data?.summary.pendingVetVisits ?? 0} active`}
                    icon={<Stethoscope size={16} color={colors.warning} />}
                    tone="amber"
                    onPress={() => router.push('/ops/veterinary')}
                    style={{ flex: 1 }}
                  />
                ) : null}
              </View>

              {canAnimals && totalAnimals > 0 ? (
                <AppCard
                  onPress={() => router.push('/ops/animals')}
                  style={styles.progressCard}
                >
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardHeading}>Herd Health Index</Text>
                    <Text style={[styles.pctText, { color: colors.primary }]}>
                      {Math.round(healthRatio * 100)}% Healthy
                    </Text>
                  </View>
                  <ProgressBar progress={healthRatio} color={colors.primary} />
                </AppCard>
              ) : null}

              {canFarms && (dairyQuery.data?.farms?.length || 0) > 0 ? (
                <>
                  <SectionHeader
                    title="Managed Partner Farms"
                    actionLabel="All Farms →"
                    onAction={() => router.push('/ops/farms')}
                  />
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.horizontalPad}
                  >
                    {dairyQuery.data!.farms.slice(0, 6).map((f) => (
                      <AppCard
                        key={f._id}
                        onPress={() => router.push(`/ops/farm/${f._id}`)}
                        style={styles.sliderCard}
                      >
                        <Text style={styles.leadCode}>{f.code}</Text>
                        <Text style={styles.sliderTitle} numberOfLines={1}>
                          {f.name}
                        </Text>
                        <Text style={styles.subMuted} numberOfLines={1}>
                          {f.ownerName} • {f.district}
                        </Text>
                        <Text style={styles.metricHighlight}>
                          {f.totalAnimals} / {f.capacity} Animals
                        </Text>
                      </AppCard>
                    ))}
                  </ScrollView>
                </>
              ) : null}

              {canVet && (dairyQuery.data?.vetRecords?.length || 0) > 0 ? (
                <>
                  <SectionHeader
                    title="Recent Veterinary Cases"
                    actionLabel="All Cases →"
                    onAction={() => router.push('/ops/veterinary')}
                  />
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.horizontalPad}
                  >
                    {dairyQuery.data!.vetRecords.slice(0, 6).map((v) => (
                      <AppCard
                        key={v._id}
                        onPress={() => router.push('/ops/veterinary')}
                        style={styles.sliderCard}
                      >
                        <View style={styles.rowBetween}>
                          <Text style={styles.leadCode}>{v.caseType}</Text>
                          <StatusBadge label={v.status} />
                        </View>
                        <Text style={styles.sliderTitle} numberOfLines={1}>
                          {v.issue}
                        </Text>
                        <Text style={styles.subMuted} numberOfLines={1}>
                          {v.animalName || 'Animal'} • {formatDate(v.visitDate)}
                        </Text>
                      </AppCard>
                    ))}
                  </ScrollView>
                </>
              ) : null}
            </>
          )}
        </AnimatedEntrance>
      ) : null}

      {/* 4. MILK COLLECTION & QUALITY SECTION */}
      {showMilkSummary ? (
        <AnimatedEntrance delay={120}>
          <View style={styles.kpiGrid}>
            {canMilk ? (
              <KpiCard
                label="Collections"
                value={milkQuery.data?.length ?? 0}
                hint={`${(milkQuery.data || [])
                  .reduce((acc, m) => acc + m.quantityLitres, 0)
                  .toFixed(1)} Litres logged`}
                icon={<Droplets size={16} color={colors.primary} />}
                tone="green"
                onPress={() => router.push('/ops/milk')}
                style={{ flex: 1 }}
              />
            ) : null}
            {canQuality ? (
              <KpiCard
                label="Quality Lab Tests"
                value={qualityQuery.data?.length ?? 0}
                hint={`${centersQuery.data?.length ?? 0} centers`}
                icon={<CheckSquare size={16} color={colors.secondary} />}
                tone="gold"
                onPress={() =>
                  router.push({ pathname: '/ops/milk', params: { tab: 'QUALITY' } })
                }
                style={{ flex: 1 }}
              />
            ) : null}
          </View>
        </AnimatedEntrance>
      ) : null}

      {/* 5. HR & WORKFORCE SUMMARY SECTION */}
      {showHrmSummary && persona === 'HR_STAFF' && hrmQuery.data ? (
        <AnimatedEntrance delay={120}>
          <View style={styles.kpiGrid}>
            <KpiCard
              label="Total Staff"
              value={totalEmployees}
              hint={`${presentToday} present today`}
              icon={<Users size={16} color={colors.primary} />}
              tone="green"
              onPress={() => router.push('/hrm')}
              style={{ flex: 1 }}
            />
            <KpiCard
              label="Pending Leaves"
              value={hrmQuery.data.summary.pendingLeaveRequests ?? 0}
              icon={<Clock size={16} color={colors.warning} />}
              tone="amber"
              onPress={() => router.push('/hrm')}
              style={{ flex: 1 }}
            />
          </View>
          <AppCard onPress={() => router.push('/hrm')} style={styles.progressCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardHeading}>Today&apos;s Workforce Attendance</Text>
              <Text style={[styles.pctText, { color: colors.primary }]}>
                {Math.round(attendanceRatio * 100)}%
              </Text>
            </View>
            <ProgressBar progress={attendanceRatio} color={colors.primary} />
          </AppCard>
        </AnimatedEntrance>
      ) : null}

      {/* 6. DYNAMIC ROLE-AUTHORIZED QUICK MODULES GRID */}
      <AnimatedEntrance delay={150}>
        <SectionHeader
          title="My Authorized Modules"
          subtitle="Controlled by your Admin Panel permissions"
        />
        <View style={styles.actionsGrid}>
          {dynamicWorkspaceTiles.map((tile) => (
            <Pressable
              key={tile.key}
              onPress={tile.onPress}
              style={({ pressed }) => [styles.tile, pressed && { opacity: 0.85 }]}
            >
              <View style={[styles.tileIcon, { backgroundColor: tile.tone }]}>
                {tile.icon}
              </View>
              <Text style={styles.tileLabel} numberOfLines={1}>
                {tile.label}
              </Text>
              <Text style={styles.tileSub} numberOfLines={1}>
                {tile.sub}
              </Text>
            </Pressable>
          ))}
        </View>
      </AnimatedEntrance>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    backgroundColor: '#123922',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: '#2B5B3E',
    shadowColor: '#0F291A',
    shadowOpacity: 0.16,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rolePill: {
    backgroundColor: 'rgba(246, 213, 142, 0.2)',
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  roleText: {
    color: '#FDE68A',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  bellBtn: {
    position: 'relative',
    padding: 6,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 18,
  },
  bellBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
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
    fontWeight: '900',
    color: '#FFFFFF',
    marginTop: 10,
  },
  heroSub: {
    fontSize: 11.5,
    color: '#CBE1D3',
    marginTop: 3,
  },
  attendanceStrip: {
    marginTop: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderRadius: 14,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  attendanceLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  attLabel: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  attHint: {
    color: '#CBE1D3',
    fontSize: 10.5,
    marginTop: 1,
  },
  punchBtn: {
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  punchBtnIn: {
    backgroundColor: '#C89F4E',
  },
  punchBtnOut: {
    backgroundColor: '#DC2626',
  },
  punchBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  kpiGrid: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  progressCard: {
    marginTop: 10,
    gap: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  rowGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardHeading: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.text,
  },
  pctText: {
    fontSize: 13,
    fontWeight: '900',
    color: colors.secondary,
  },
  subMuted: {
    fontSize: 11.5,
    color: colors.textMuted,
  },
  horizontalPad: {
    gap: 12,
    paddingVertical: 4,
  },
  sliderCard: {
    width: 220,
    padding: 13,
    gap: 6,
  },
  leadCode: {
    fontSize: 10.5,
    fontWeight: '800',
    color: colors.secondary,
  },
  sliderTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: colors.text,
  },
  metricHighlight: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
    marginTop: 2,
  },
  claimBtn: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 8,
  },
  claimBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  sliderFooterLink: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  linkText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.primary,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  tile: {
    width: '31.2%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EAE1CE',
    paddingVertical: 13,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 6,
    shadowColor: '#0F291A',
    shadowOpacity: 0.07,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  tileIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
  },
  tileSub: {
    fontSize: 10,
    color: colors.textMuted,
    textAlign: 'center',
  },
});

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  BarChart3,
  Boxes,
  Briefcase,
  CheckSquare,
  Clock,
  Droplets,
  MapPin,
  PawPrint,
  Stethoscope,
  Tractor,
  Users,
} from 'lucide-react-native';
import { colors } from '@holstein/design-tokens';
import {
  canAccessModule,
  getPersonaLabel,
  MODULE_CODES,
  resolveMobilePersona,
} from '../../src/lib/rbac';
import { useMobileAuthStore } from '../../src/store/mobileAuthStore';
import {
  AppCard,
  brandTheme,
  ScreenContainer,
  SectionHeader,
} from '../../src/components/AppUI';

export default function OperationsHubTabScreen() {
  const router = useRouter();
  const user = useMobileAuthStore((s) => s.user);
  const persona = resolveMobilePersona(user?.roleCode);

  const items: Array<{
    title: string;
    subtitle: string;
    route: string;
    params?: Record<string, string>;
    icon: React.ReactNode;
    visible: boolean;
  }> = [
    {
      title: 'Farmers Directory',
      subtitle: 'Search, view, add/edit farmers & linked farms',
      route: '/ops/farmers',
      icon: <Users size={20} color={colors.primary} />,
      visible: canAccessModule(user, MODULE_CODES.FARMS),
    },
    {
      title: 'Dairy Farms',
      subtitle: 'Farms list, assign staff & view herd details',
      route: '/ops/farms',
      icon: <Tractor size={20} color={colors.secondary} />,
      visible: canAccessModule(user, MODULE_CODES.FARMS),
    },
    {
      title: 'Animals & Pedigree',
      subtitle: 'Herd registry, health status & breeding lifecycle',
      route: '/ops/animals',
      icon: <PawPrint size={20} color={colors.info} />,
      visible: canAccessModule(user, MODULE_CODES.ANIMALS),
    },
    {
      title: 'Milk Collection, Quality & Centers',
      subtitle: 'Shift collections, lab fat/SNF tests & centers',
      route: '/ops/milk',
      icon: <Droplets size={20} color={colors.primary} />,
      visible:
        canAccessModule(user, MODULE_CODES.MILK_COLLECTION) ||
        canAccessModule(user, MODULE_CODES.MILK_QUALITY),
    },
    {
      title: 'Veterinary Care & Visits',
      subtitle: 'Clinical cases, medicines, dosage & follow-ups',
      route: '/ops/veterinary',
      icon: <Stethoscope size={20} color={colors.primary} />,
      visible: canAccessModule(user, MODULE_CODES.VETERINARY),
    },
    {
      title: 'Sales CRM & Leads',
      subtitle: 'Leads pipeline, CSV import/export, notes & calls',
      route: '/ops/crm',
      params: { section: 'LEADS' },
      icon: <Briefcase size={20} color={colors.primary} />,
      visible:
        (persona === 'SALES_OFFICER' || persona === 'SALES_MANAGER') &&
        canAccessModule(user, MODULE_CODES.LEADS),
    },
    {
      title: 'Field Visits & Follow-ups',
      subtitle: 'Schedule visits, log outcomes & complete tasks',
      route: '/ops/crm',
      params: { section: 'VISITS' },
      icon: <MapPin size={20} color={colors.info} />,
      visible:
        (persona === 'SALES_OFFICER' || persona === 'SALES_MANAGER') &&
        canAccessModule(user, MODULE_CODES.SALES_VISITS),
    },
    {
      title: 'CRM Tasks & Targets',
      subtitle: 'Customer/lead tasks & revenue targets',
      route: '/ops/crm',
      params: { section: 'TASKS' },
      icon: <CheckSquare size={20} color={colors.warning} />,
      visible:
        (persona === 'SALES_OFFICER' || persona === 'SALES_MANAGER') &&
        canAccessModule(user, MODULE_CODES.CRM_TASKS),
    },
    {
      title: 'Inventory & Stock Movements',
      subtitle: 'Live SKU stock availability & movement ledger',
      route: '/ops/inventory',
      icon: <Boxes size={20} color={colors.secondary} />,
      visible:
        (persona === 'SALES_OFFICER' || persona === 'SALES_MANAGER') &&
        canAccessModule(user, MODULE_CODES.INVENTORY),
    },
    {
      title: 'Analytics & Reports',
      subtitle: 'Filtered role reports & CSV export',
      route: '/ops/reports',
      icon: <BarChart3 size={20} color={colors.primary} />,
      visible: canAccessModule(user, MODULE_CODES.REPORTS),
    },
    {
      title: 'Attendance, Leave & Holidays',
      subtitle: 'Check-in/out, leave requests & holiday calendar',
      route: '/hrm',
      icon: <Clock size={20} color={colors.primary} />,
      visible: true,
    },
  ];

  const visibleItems = items.filter((it) => it.visible);

  return (
    <ScreenContainer
      title="Operations Hub"
      subtitle={`${getPersonaLabel(user)} Modules`}
    >
      <SectionHeader
        title="Authorized Modules"
        subtitle="Dynamically governed by your Admin role permissions"
      />
      {visibleItems.map((it) => (
        <AppCard
          key={it.title}
          onPress={() =>
            it.params
              ? router.push({ pathname: it.route as never, params: it.params })
              : router.push(it.route as never)
          }
          style={styles.card}
        >
          <View style={styles.row}>
            <View style={styles.iconBox}>{it.icon}</View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{it.title}</Text>
              <Text style={styles.sub}>{it.subtitle}</Text>
            </View>
          </View>
        </AppCard>
      ))}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: brandTheme.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  sub: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
});

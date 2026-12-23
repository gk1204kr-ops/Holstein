import React from 'react';
import { Tabs } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  Briefcase,
  Boxes,
  ClipboardList,
  Droplets,
  Home,
  LayoutDashboard,
  Package,
  ShoppingBag,
  ShoppingCart,
  Stethoscope,
  Tractor,
  User,
} from 'lucide-react-native';
import { colors } from '@holstein/design-tokens';
import { useMobileAuthStore } from '../../src/store/mobileAuthStore';
import { mobileApiClient } from '../../src/lib/api';
import {
  canAccessAnyModule,
  canAccessModule,
  MODULE_CODES,
  resolveMobilePersona,
} from '../../src/lib/rbac';

function CartTabIcon({ color, count }: { color: string; count: number }) {
  return (
    <View style={styles.cartWrap}>
      <ShoppingCart size={21} color={color} />
      {count > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{count > 99 ? '99+' : count}</Text>
        </View>
      ) : null}
    </View>
  );
}

export default function MobileTabsLayout() {
  const user = useMobileAuthStore((s) => s.user);
  const persona = resolveMobilePersona(user?.roleCode);
  const isCustomer = persona === 'CUSTOMER';

  const cartQuery = useQuery({
    queryKey: ['mobile-cart-badge', user?._id],
    queryFn: () => mobileApiClient.commerce.getCart().then((r) => r.data),
    enabled: Boolean(user && isCustomer),
  });

  const cartCount =
    cartQuery.data?.items?.reduce((acc, item) => acc + item.quantity, 0) ?? 0;

  const showCatalogTab =
    isCustomer ||
    ((persona === 'SALES_OFFICER' || persona === 'SALES_MANAGER') &&
      canAccessAnyModule(user, [MODULE_CODES.PRODUCTS, MODULE_CODES.INVENTORY]));

  const showOrdersTab =
    (isCustomer || persona === 'SALES_OFFICER' || persona === 'SALES_MANAGER') &&
    (isCustomer || canAccessModule(user, MODULE_CODES.ORDERS));

  const showOpsTab =
    !isCustomer &&
    ((persona === 'FARM_MANAGER' &&
      canAccessAnyModule(user, [MODULE_CODES.FARMS, MODULE_CODES.ANIMALS])) ||
      (persona === 'MILK_COLLECTOR' &&
        canAccessAnyModule(user, [
          MODULE_CODES.MILK_COLLECTION,
          MODULE_CODES.MILK_QUALITY,
          MODULE_CODES.FARMS,
        ])) ||
      ((persona === 'SALES_OFFICER' || persona === 'SALES_MANAGER') &&
        canAccessAnyModule(user, [
          MODULE_CODES.SALES_CRM,
          MODULE_CODES.LEADS,
          MODULE_CODES.CUSTOMERS,
        ])) ||
      (persona === 'VETERINARY_OFFICER' &&
        canAccessAnyModule(user, [
          MODULE_CODES.VETERINARY,
          MODULE_CODES.ANIMALS,
        ])) ||
      (persona === 'HR_STAFF' &&
        canAccessAnyModule(user, [
          MODULE_CODES.HRMS,
          MODULE_CODES.ATTENDANCE,
        ])));

  const showReportsTab =
    !isCustomer &&
    persona !== 'MILK_COLLECTOR' &&
    canAccessAnyModule(user, [
      MODULE_CODES.REPORTS,
      MODULE_CODES.SALES_TARGETS,
      MODULE_CODES.VETERINARY,
      MODULE_CODES.FARMS,
    ]);

  const opsTitle =
    persona === 'FARM_MANAGER'
      ? 'Farm Ops'
      : persona === 'MILK_COLLECTOR'
        ? 'Milk Ops'
        : persona === 'VETERINARY_OFFICER'
          ? 'Vet Care'
          : persona === 'HR_STAFF'
            ? 'HRM Ops'
            : 'Sales CRM';

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.borderSubtle,
          height: 64,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: isCustomer ? 'Home' : 'Dashboard',
          tabBarIcon: ({ color }) =>
            isCustomer ? (
              <Home size={21} color={color} />
            ) : (
              <LayoutDashboard size={21} color={color} />
            ),
        }}
      />

      <Tabs.Screen
        name="catalog"
        options={{
          title: isCustomer ? 'Shop' : 'Stock',
          href: showCatalogTab ? undefined : null,
          tabBarIcon: ({ color }) =>
            isCustomer ? (
              <ShoppingBag size={21} color={color} />
            ) : (
              <Boxes size={21} color={color} />
            ),
        }}
      />

      <Tabs.Screen
        name="cart"
        options={{
          title: 'Cart',
          href: isCustomer ? undefined : null,
          tabBarIcon: ({ color }) => <CartTabIcon color={color} count={cartCount} />,
        }}
      />

      <Tabs.Screen
        name="orders"
        options={{
          title: 'Orders',
          href: showOrdersTab ? undefined : null,
          tabBarIcon: ({ color }) => <Package size={21} color={color} />,
        }}
      />

      <Tabs.Screen
        name="field"
        options={{
          title: opsTitle,
          href: showOpsTab ? undefined : null,
          tabBarIcon: ({ color }) => {
            if (persona === 'FARM_MANAGER') return <Tractor size={21} color={color} />;
            if (persona === 'MILK_COLLECTOR') return <Droplets size={21} color={color} />;
            if (persona === 'VETERINARY_OFFICER')
              return <Stethoscope size={21} color={color} />;
            if (persona === 'HR_STAFF') return <ClipboardList size={21} color={color} />;
            return <Briefcase size={21} color={color} />;
          },
        }}
      />

      <Tabs.Screen
        name="reports"
        options={{
          title: 'Reports',
          href: showReportsTab ? undefined : null,
          tabBarIcon: ({ color }) => <BarChart3 size={21} color={color} />,
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color }) => <User size={21} color={color} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  cartWrap: {
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -6,
    right: -10,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
});

import React from 'react';
import { Tabs } from 'expo-router';
import {
  ClipboardList,
  Home,
  Package,
  ShoppingBag,
  ShoppingCart,
  User,
} from 'lucide-react-native';
import { ROLES } from '@holstein/constants';
import { colors } from '@holstein/design-tokens';
import { useMobileAuthStore } from '../../src/store/mobileAuthStore';

const SALES_ROLES = new Set<string>([
  ROLES.SALESMAN,
  ROLES.SALES_OFFICER,
  ROLES.SALES_MANAGER,
  ROLES.CRM_MANAGER,
  ROLES.AREA_MANAGER,
  ROLES.TERRITORY_MANAGER,
  ROLES.NATIONAL_SALES_MANAGER,
  ROLES.REGIONAL_MANAGER,
]);

export default function RoleAdaptiveTabsLayout() {
  const user = useMobileAuthStore((s) => s.user);
  const role = user?.roleCode || '';

  const isCommerceUser = role === ROLES.CUSTOMER || role === ROLES.DEALER;
  const isSalesUser = SALES_ROLES.has(role);
  const isFieldOperationsUser = !isCommerceUser;

  const fieldLabel =
    role === ROLES.MILK_COLLECTOR
      ? 'Milk Entry'
      : role === ROLES.VETERINARY_OFFICER
        ? 'Vet Care'
        : isSalesUser
          ? 'Sales CRM'
          : role === ROLES.HR_MANAGER || role === ROLES.HR_EXECUTIVE || role === ROLES.EMPLOYEE
            ? 'Workforce'
            : 'Herd & Ops';

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        headerStyle: { backgroundColor: colors.surface },
        headerTitleStyle: { fontWeight: '700', color: colors.text },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, size }) => <Home color={color} size={size} />,
        }}
      />

      <Tabs.Screen
        name="catalog"
        options={{
          title: 'Feeds',
          href: isCommerceUser || isSalesUser ? '/(tabs)/catalog' : null,
          tabBarIcon: ({ color, size }) => <ShoppingBag color={color} size={size} />,
        }}
      />

      <Tabs.Screen
        name="cart"
        options={{
          title: 'Cart',
          href: isCommerceUser ? '/(tabs)/cart' : null,
          tabBarIcon: ({ color, size }) => <ShoppingCart color={color} size={size} />,
        }}
      />

      <Tabs.Screen
        name="orders"
        options={{
          title: 'Orders',
          href: isCommerceUser ? '/(tabs)/orders' : null,
          tabBarIcon: ({ color, size }) => <Package color={color} size={size} />,
        }}
      />

      <Tabs.Screen
        name="field"
        options={{
          title: fieldLabel,
          href: isFieldOperationsUser ? '/(tabs)/field' : null,
          tabBarIcon: ({ color, size }) => <ClipboardList color={color} size={size} />,
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => <User color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}

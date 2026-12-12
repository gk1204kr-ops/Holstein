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

export default function RoleAdaptiveTabsLayout() {
  const user = useMobileAuthStore((s) => s.user);
  const role = user?.roleCode;

  const isCommerceUser = role === ROLES.CUSTOMER || role === ROLES.DEALER;
  const isFieldOperationsUser =
    role === ROLES.FARM_OWNER ||
    role === ROLES.FARM_MANAGER ||
    role === ROLES.VETERINARY_OFFICER ||
    role === ROLES.MILK_COLLECTOR ||
    role === ROLES.SALES_OFFICER ||
    role === ROLES.ADMIN ||
    role === ROLES.SUPER_ADMIN;

  const fieldLabel =
    role === ROLES.MILK_COLLECTOR
      ? 'Milk Entry'
      : role === ROLES.VETERINARY_OFFICER
        ? 'Vet Care'
        : role === ROLES.SALES_OFFICER
          ? 'Sales CRM'
          : 'Herd & Farm';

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
          href: isCommerceUser || role === ROLES.SALES_OFFICER ? '/(tabs)/catalog' : null,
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

import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import NetInfo from '@react-native-community/netinfo';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MD3LightTheme, PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from '@holstein/design-tokens';
import { useMobileAuthStore } from '../src/store/mobileAuthStore';
import { syncOfflineQueue } from '../src/lib/offlineQueue';

const holsteinTheme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: colors.primary,
    secondary: colors.secondary,
    background: colors.background,
    surface: colors.surface,
  },
};

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30 * 1000, retry: 1 },
  },
});

function AuthAndConnectivityGate({ children }: { children: React.ReactNode }) {
  const { user, isHydrated, hydrate } = useMobileAuthStore();
  const segments = useSegments();
  const router = useRouter();
  const [isConnected, setIsConnected] = useState(true);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    const unsub = NetInfo.addEventListener((state) => {
      const online = Boolean(state.isConnected);
      setIsConnected(online);
      if (online && user) {
        syncOfflineQueue().catch(() => undefined);
      }
    });
    return () => unsub();
  }, [user]);

  useEffect(() => {
    if (!isHydrated) return;
    const inAuthGroup = segments[0] === 'login' || segments[0] === 'register';
    if (!user && !inAuthGroup) {
      router.replace('/login');
    } else if (user && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [user, isHydrated, segments, router]);

  return (
    <View style={styles.container}>
      {!isConnected && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>
            Offline mode — field milk collections will queue securely and sync automatically.
          </Text>
        </View>
      )}
      {children}
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <PaperProvider theme={holsteinTheme}>
        <QueryClientProvider client={queryClient}>
          <AuthAndConnectivityGate>
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="login" />
              <Stack.Screen name="register" />
              <Stack.Screen name="product/[id]" options={{ headerShown: true, title: 'Product Details' }} />
              <Stack.Screen name="checkout" options={{ headerShown: true, title: 'Checkout' }} />
              <Stack.Screen name="hrm" options={{ headerShown: true, title: 'Attendance, Leave & Holidays' }} />
            </Stack>
          </AuthAndConnectivityGate>
        </QueryClientProvider>
      </PaperProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  offlineBanner: { backgroundColor: '#B45309', paddingVertical: 6, paddingHorizontal: 12 },
  offlineText: { color: '#FFFFFF', fontSize: 12, textAlign: 'center', fontWeight: '600' },
});

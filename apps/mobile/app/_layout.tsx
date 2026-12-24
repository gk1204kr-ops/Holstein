import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Stack, useRootNavigationState, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import NetInfo from '@react-native-community/netinfo';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MD3LightTheme, PaperProvider } from 'react-native-paper';
import { colors } from '@holstein/design-tokens';
import { useMobileAuthStore } from '../src/store/mobileAuthStore';
import { useMobileUiStore } from '../src/store/mobileUiStore';
import { registerForPushNotificationsAsync } from '../src/lib/notifications';
import { syncOfflineQueue } from '../src/lib/offlineQueue';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 25 * 1000,
    },
  },
});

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

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected application error.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.fallbackBox}>
          <Text style={styles.fallbackTitle}>Holstein Nutrition</Text>
          <Text style={styles.fallbackMsg}>
            Something went wrong while rendering this screen. Please retry.
          </Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => this.setState({ hasError: false, message: '' })}
          >
            <Text style={styles.retryText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

function AuthAndConnectivityGate({ children }: { children: React.ReactNode }) {
  const { user, isHydrated, hydrate } = useMobileAuthStore();
  const { loadForUser } = useMobileUiStore();
  const segments = useSegments();
  const router = useRouter();
  const rootNavState = useRootNavigationState();
  const [isConnected, setIsConnected] = useState(true);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    loadForUser(user?._id);
    if (!user) {
      queryClient.clear();
    }
  }, [user, loadForUser]);

  useEffect(() => {
    const unsub = NetInfo.addEventListener((state) => {
      const online = Boolean(state.isConnected ?? true);
      setIsConnected(online);
      if (online) {
        syncOfflineQueue().catch(() => undefined);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!isHydrated || !rootNavState?.key) return;
    const first = segments[0];
    if (!first || first === 'index') return;
    const inAuthGroup =
      first === 'login' || first === 'register' || first === 'forgot-password';
    if (!user && !inAuthGroup) {
      router.replace('/login');
    } else if (user && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [user, isHydrated, rootNavState?.key, segments, router]);

  useEffect(() => {
    if (user) {
      registerForPushNotificationsAsync().catch(() => undefined);
    }
  }, [user]);

  if (!isHydrated) {
    return (
      <View style={styles.loadingGate}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Starting Holstein Nutrition...</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {!isConnected && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>
            Offline mode — queued milk logs will sync automatically when online.
          </Text>
        </View>
      )}
      {children}
    </View>
  );
}

export default function RootLayout() {
  return (
    <RootErrorBoundary>
      <PaperProvider theme={holsteinTheme}>
        <QueryClientProvider client={queryClient}>
          <StatusBar style="dark" backgroundColor={colors.background} />
          <AuthAndConnectivityGate>
            <Stack
              initialRouteName="index"
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.background },
              }}
            >
              <Stack.Screen name="index" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="login" />
              <Stack.Screen name="register" />
              <Stack.Screen name="forgot-password" />
              <Stack.Screen name="about" />
              <Stack.Screen name="nutritious-feed" />
              <Stack.Screen name="breed" />
              <Stack.Screen name="enquiry" />
              <Stack.Screen name="categories" />
              <Stack.Screen name="product/[id]" />
              <Stack.Screen name="checkout" />
              <Stack.Screen name="order/[id]" />
              <Stack.Screen name="addresses" />
              <Stack.Screen name="notifications" />
              <Stack.Screen
                name="hrm"
                options={{
                  headerShown: true,
                  title: 'Attendance, Leave & Holidays',
                  headerTintColor: colors.primary,
                  headerStyle: { backgroundColor: colors.surface },
                }}
              />
              <Stack.Screen name="ops/farmers" />
              <Stack.Screen name="ops/farmer/[id]" />
              <Stack.Screen name="ops/farms" />
              <Stack.Screen name="ops/farm/[id]" />
              <Stack.Screen name="ops/animals" />
              <Stack.Screen name="ops/animal/[id]" />
              <Stack.Screen name="ops/milk" />
              <Stack.Screen name="ops/veterinary" />
              <Stack.Screen name="ops/inventory" />
              <Stack.Screen name="ops/crm" />
              <Stack.Screen name="ops/reports" />
            </Stack>
          </AuthAndConnectivityGate>
        </QueryClientProvider>
      </PaperProvider>
    </RootErrorBoundary>
  );
}

const styles = StyleSheet.create({
  offlineBanner: {
    backgroundColor: '#B45309',
    paddingVertical: 6,
    paddingHorizontal: 12,
    paddingTop: 32,
  },
  offlineText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  loadingGate: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  fallbackBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: colors.background,
  },
  fallbackTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.primary,
    marginBottom: 8,
  },
  fallbackMsg: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
  },
  retryBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
  },
  retryText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
});

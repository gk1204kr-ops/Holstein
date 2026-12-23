import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack, useRootNavigationState, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import NetInfo from '@react-native-community/netinfo';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MD3LightTheme, PaperProvider } from 'react-native-paper';
import { colors } from '@holstein/design-tokens';
import { useMobileAuthStore } from '../src/store/mobileAuthStore';
import { syncOfflineQueue } from '../src/lib/offlineQueue';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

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

class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    SplashScreen.hideAsync().catch(() => undefined);
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>Holstein App Recovery</Text>
          <Text style={styles.errorMessage}>{this.state.error.message}</Text>
          <Pressable
            style={styles.retryButton}
            onPress={() => this.setState({ error: null })}
          >
            <Text style={styles.retryText}>Tap to Reload</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}

function AuthAndConnectivityGate({ children }: { children: React.ReactNode }) {
  const { user, isHydrated, hydrate } = useMobileAuthStore();
  const segments = useSegments();
  const router = useRouter();
  const rootNavState = useRootNavigationState();
  const [isConnected, setIsConnected] = useState(true);

  useEffect(() => {
    hydrate();
    const fallbackTimer = setTimeout(() => {
      SplashScreen.hideAsync().catch(() => undefined);
    }, 1200);
    return () => clearTimeout(fallbackTimer);
  }, [hydrate]);

  useEffect(() => {
    if (isHydrated) {
      SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [isHydrated]);

  useEffect(() => {
    const unsub = NetInfo.addEventListener((state) => {
      const online = state.isConnected !== false;
      setIsConnected(online);
      if (online && user) {
        syncOfflineQueue().catch(() => undefined);
      }
    });
    return () => unsub();
  }, [user]);

  useEffect(() => {
    if (!isHydrated || !rootNavState?.key) return;
    const first = segments[0];
    if (!first) return;
    const inAuthGroup = first === 'login' || first === 'register';
    if (!user && !inAuthGroup) {
      router.replace('/login');
    } else if (user && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [user, isHydrated, rootNavState?.key, segments, router]);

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
    <RootErrorBoundary>
      <PaperProvider theme={holsteinTheme}>
        <QueryClientProvider client={queryClient}>
          <StatusBar style="dark" backgroundColor={colors.background} />
          <AuthAndConnectivityGate>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.background },
                animation: 'fade',
              }}
            >
              <Stack.Screen name="index" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="login" />
              <Stack.Screen name="register" />
              <Stack.Screen
                name="product/[id]"
                options={{ headerShown: true, title: 'Product Details' }}
              />
              <Stack.Screen
                name="checkout"
                options={{ headerShown: true, title: 'Checkout' }}
              />
              <Stack.Screen
                name="hrm"
                options={{ headerShown: true, title: 'Attendance, Leave & Holidays' }}
              />
            </Stack>
          </AuthAndConnectivityGate>
        </QueryClientProvider>
      </PaperProvider>
    </RootErrorBoundary>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  offlineBanner: { backgroundColor: '#B45309', paddingVertical: 6, paddingHorizontal: 12 },
  offlineText: { color: '#FFFFFF', fontSize: 12, textAlign: 'center', fontWeight: '600' },
  errorContainer: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  errorTitle: { fontSize: 20, fontWeight: '800', color: colors.text, marginBottom: 8 },
  errorMessage: { fontSize: 13, color: colors.error, textAlign: 'center', marginBottom: 16 },
  retryButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  retryText: { color: '#FFFFFF', fontWeight: '700' },
});

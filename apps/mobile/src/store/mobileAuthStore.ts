import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import type { AuthSessionResponse, AuthUserDTO } from '@holstein/shared-types';
import {
  mobileApiClient,
  registerSessionExpiredHandler,
  secureTokenStorage,
} from '../lib/api';

const CACHED_USER_KEY = 'holstein_mobile_cached_user_v1';

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

interface MobileAuthState {
  user: AuthUserDTO | null;
  isHydrated: boolean;
  setSession: (session: AuthSessionResponse) => Promise<void>;
  hydrate: () => Promise<void>;
  logout: () => Promise<void>;
}

export const useMobileAuthStore = create<MobileAuthState>((set) => {
  registerSessionExpiredHandler(() => {
    AsyncStorage.removeItem(CACHED_USER_KEY).catch(() => undefined);
    set({ user: null, isHydrated: true });
  });

  return {
    user: null,
    isHydrated: false,
    setSession: async (session) => {
      await secureTokenStorage.setTokens(session.tokens);
      await AsyncStorage.setItem(CACHED_USER_KEY, JSON.stringify(session.user)).catch(() => undefined);
      set({ user: session.user, isHydrated: true });
    },
    hydrate: async () => {
      try {
        const [token, cachedRaw] = await Promise.all([
          withTimeout(Promise.resolve(secureTokenStorage.getAccessToken()), 1500, null),
          withTimeout(AsyncStorage.getItem(CACHED_USER_KEY), 1000, null),
        ]);

        if (!token) {
          if (cachedRaw) AsyncStorage.removeItem(CACHED_USER_KEY).catch(() => undefined);
          set({ user: null, isHydrated: true });
          return;
        }

        let cachedUser: AuthUserDTO | null = null;
        if (cachedRaw) {
          try {
            cachedUser = JSON.parse(cachedRaw) as AuthUserDTO;
          } catch {
            cachedUser = null;
          }
        }

        // Unblock initial app render immediately using cached session if available
        if (cachedUser) {
          set({ user: cachedUser, isHydrated: true });
          // Refresh profile silently in background
          mobileApiClient.auth
            .me()
            .then((res) => {
              AsyncStorage.setItem(CACHED_USER_KEY, JSON.stringify(res.data)).catch(() => undefined);
              set({ user: res.data, isHydrated: true });
            })
            .catch(() => undefined);
          return;
        }

        // No cached user yet: resolve quickly with a short timeout so splash never hangs
        const meRes = await withTimeout(
          mobileApiClient.auth
            .me()
            .then((r) => r.data)
            .catch(() => null),
          5000,
          null,
        );
        if (meRes) {
          await AsyncStorage.setItem(CACHED_USER_KEY, JSON.stringify(meRes)).catch(() => undefined);
        }
        set({ user: meRes, isHydrated: true });
      } catch {
        set({ user: null, isHydrated: true });
      }
    },
    logout: async () => {
      try {
        const refresh = await secureTokenStorage.getRefreshToken();
        if (refresh) await mobileApiClient.auth.logout(refresh);
      } catch {
        // ignore network error on logout
      } finally {
        await AsyncStorage.removeItem(CACHED_USER_KEY).catch(() => undefined);
        await Promise.resolve(secureTokenStorage.clearTokens()).catch(() => undefined);
        set({ user: null, isHydrated: true });
      }
    },
  };
});

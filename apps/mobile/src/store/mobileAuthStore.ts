import { create } from 'zustand';
import type { AuthSessionResponse, AuthUserDTO } from '@holstein/shared-types';
import {
  mobileApiClient,
  registerSessionExpiredHandler,
  secureTokenStorage,
} from '../lib/api';

interface MobileAuthState {
  user: AuthUserDTO | null;
  isHydrated: boolean;
  setSession: (session: AuthSessionResponse) => Promise<void>;
  hydrate: () => Promise<void>;
  logout: () => Promise<void>;
}

export const useMobileAuthStore = create<MobileAuthState>((set) => {
  registerSessionExpiredHandler(() => {
    set({ user: null, isHydrated: true });
  });

  return {
    user: null,
    isHydrated: false,
    setSession: async (session) => {
      await secureTokenStorage.setTokens(session.tokens);
      set({ user: session.user, isHydrated: true });
    },
    hydrate: async () => {
      try {
        const token = await secureTokenStorage.getAccessToken();
        if (!token) {
          set({ user: null, isHydrated: true });
          return;
        }
        const res = await mobileApiClient.auth.me();
        set({ user: res.data, isHydrated: true });
      } catch {
        await secureTokenStorage.clearTokens();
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
        await secureTokenStorage.clearTokens();
        set({ user: null });
      }
    },
  };
});

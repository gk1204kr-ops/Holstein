'use client';

import { create } from 'zustand';
import type { AuthSessionResponse, AuthUserDTO } from '@holstein/shared-types';
import { browserTokenStorage, webApiClient } from '@/lib/api';

interface AuthState {
  user: AuthUserDTO | null;
  isHydrated: boolean;
  setSession: (session: AuthSessionResponse) => void;
  hydrate: () => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isHydrated: false,
  setSession: (session) => {
    browserTokenStorage.setTokens(session.tokens);
    set({ user: session.user, isHydrated: true });
  },
  hydrate: async () => {
    try {
      const token = await browserTokenStorage.getAccessToken();
      if (!token) {
        set({ user: null, isHydrated: true });
        return;
      }
      const res = await webApiClient.auth.me();
      set({ user: res.data, isHydrated: true });
    } catch {
      await browserTokenStorage.clearTokens();
      set({ user: null, isHydrated: true });
    }
  },
  logout: async () => {
    try {
      const refresh = await browserTokenStorage.getRefreshToken();
      if (refresh) await webApiClient.auth.logout(refresh);
    } catch {
      // ignore network error on logout
    } finally {
      await browserTokenStorage.clearTokens();
      set({ user: null });
    }
  },
}));

'use client';

import { create } from 'zustand';
import type { AuthSessionResponse, AuthUserDTO } from '@holstein/shared-types';
import { adminApiClient, adminTokenStorage } from '@/lib/api';

interface AdminAuthState {
  user: AuthUserDTO | null;
  isHydrated: boolean;
  setSession: (session: AuthSessionResponse) => void;
  hydrate: () => Promise<void>;
  logout: () => Promise<void>;
}

export const useAdminAuthStore = create<AdminAuthState>((set) => ({
  user: null,
  isHydrated: false,
  setSession: (session) => {
    adminTokenStorage.setTokens(session.tokens);
    set({ user: session.user, isHydrated: true });
  },
  hydrate: async () => {
    try {
      const token = await adminTokenStorage.getAccessToken();
      if (!token) {
        set({ user: null, isHydrated: true });
        return;
      }
      const res = await adminApiClient.auth.me();
      set({ user: res.data, isHydrated: true });
    } catch {
      await adminTokenStorage.clearTokens();
      set({ user: null, isHydrated: true });
    }
  },
  logout: async () => {
    try {
      const refresh = await adminTokenStorage.getRefreshToken();
      if (refresh) await adminApiClient.auth.logout(refresh);
    } catch {
      // ignore
    } finally {
      await adminTokenStorage.clearTokens();
      set({ user: null });
    }
  },
}));

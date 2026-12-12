import * as SecureStore from 'expo-secure-store';
import { createHolsteinApiClient, TokenStorageAdapter } from '@holstein/api-client';
import type { AuthTokensDTO } from '@holstein/shared-types';

const ACCESS_KEY = 'holstein_mobile_access_token';
const REFRESH_KEY = 'holstein_mobile_refresh_token';

export const secureTokenStorage: TokenStorageAdapter = {
  getAccessToken: () => SecureStore.getItemAsync(ACCESS_KEY),
  getRefreshToken: () => SecureStore.getItemAsync(REFRESH_KEY),
  setTokens: async (tokens: AuthTokensDTO) => {
    await SecureStore.setItemAsync(ACCESS_KEY, tokens.accessToken);
    await SecureStore.setItemAsync(REFRESH_KEY, tokens.refreshToken);
  },
  clearTokens: async () => {
    await SecureStore.deleteItemAsync(ACCESS_KEY);
    await SecureStore.deleteItemAsync(REFRESH_KEY);
  },
};

let sessionExpiredHandler: (() => void) | undefined;
export function registerSessionExpiredHandler(fn: () => void) {
  sessionExpiredHandler = fn;
}

export const mobileApiBaseUrl =
  process.env.EXPO_PUBLIC_API_BASE_URL || 'http://10.0.2.2:5000/api/v1';

export const mobileApiClient = createHolsteinApiClient({
  baseUrl: mobileApiBaseUrl,
  tokenStorage: secureTokenStorage,
  onSessionExpired: () => sessionExpiredHandler?.(),
});

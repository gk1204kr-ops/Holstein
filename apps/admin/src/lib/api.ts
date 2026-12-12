import { createHolsteinApiClient, TokenStorageAdapter } from '@holstein/api-client';
import type { AuthTokensDTO } from '@holstein/shared-types';

const ACCESS_KEY = 'holstein_admin_access_token';
const REFRESH_KEY = 'holstein_admin_refresh_token';

export const adminTokenStorage: TokenStorageAdapter = {
  getAccessToken: () => (typeof window !== 'undefined' ? localStorage.getItem(ACCESS_KEY) : null),
  getRefreshToken: () => (typeof window !== 'undefined' ? localStorage.getItem(REFRESH_KEY) : null),
  setTokens: (tokens: AuthTokensDTO) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(ACCESS_KEY, tokens.accessToken);
      localStorage.setItem(REFRESH_KEY, tokens.refreshToken);
    }
  },
  clearTokens: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(ACCESS_KEY);
      localStorage.removeItem(REFRESH_KEY);
    }
  },
};

function resolveAdminApiBaseUrl(): string {
  if (typeof window === 'undefined') {
    const boundOrigin = process.env.API_SERVICE_URL?.replace(/\/+$/, '');
    if (boundOrigin) {
      return `${boundOrigin}/api/v1`;
    }
    return (
      process.env.API_SERVER_BASE_URL ||
      process.env.NEXT_PUBLIC_API_BASE_URL ||
      'http://localhost:5000/api/v1'
    );
  }
  return (
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    (process.env.NODE_ENV === 'production' ? '/api/v1' : 'http://localhost:5000/api/v1')
  );
}

export const adminApiClient = createHolsteinApiClient({
  baseUrl: resolveAdminApiBaseUrl(),
  tokenStorage: adminTokenStorage,
});

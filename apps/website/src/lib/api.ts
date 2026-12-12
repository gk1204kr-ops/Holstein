import { createHolsteinApiClient, TokenStorageAdapter } from '@holstein/api-client';
import type { AuthTokensDTO } from '@holstein/shared-types';

const ACCESS_KEY = 'holstein_web_access_token';
const REFRESH_KEY = 'holstein_web_refresh_token';

const browserTokenStorage: TokenStorageAdapter = {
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

function resolveServerApiBaseUrl(): string {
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

export function getWebsiteApiBaseUrl(): string {
  if (typeof window === 'undefined') {
    return resolveServerApiBaseUrl();
  }
  return (
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    (process.env.NODE_ENV === 'production' ? '/api/v1' : 'http://localhost:5000/api/v1')
  );
}

export const webApiClient = createHolsteinApiClient({
  baseUrl: getWebsiteApiBaseUrl(),
  tokenStorage: browserTokenStorage,
});

export function createServerApiClient() {
  return createHolsteinApiClient({
    baseUrl: resolveServerApiBaseUrl(),
  });
}

export { browserTokenStorage };
